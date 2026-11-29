import {
  GAME_TRANSLATED_FIELDS,
  GameTranslations,
  SETTINGS_TRANSLATED_FIELDS,
  contentFingerprint,
  staleLanguages,
  type Language,
  type TranslationStatus,
} from '@playgiving/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { type Db, games, rooms } from '@playgiving/db';
import type { Realtime } from '../realtime/socket.ts';
import { readSettings, saveSettingsTranslations } from '../settings/store.ts';
import { translateFields, type Translate, type Translated } from './translator.ts';

type Deps = {
  db: Db;
  realtime: Realtime;
  /** The room's translator, from its owner's OpenAI key; null leaves its text untranslated, so phones show the host's. */
  translatorFor: (roomId: string) => Translate | null;
  /** How long after an edit the room is translated, so a burst of edits is one round of calls. */
  delayMs?: number;
};

const pick = <F extends string>(item: Record<F, string>, fields: readonly F[]) => Object.fromEntries(fields.map((f) => [f, item[f]])) as Record<F, string>;

/**
 * Keeps each room's translations of the host's text up to date. A translation is stale when it is missing or its
 * fingerprint no longer matches the text and language it came from, so every run works out what to do from the data
 * alone: edits, a new language to translate into, a changed room language, and a restart all converge the same way.
 */
export class TranslationService {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly running = new Map<string, Promise<void>>();
  private readonly again = new Set<string>();
  private readonly errors = new Map<string, string>();

  constructor(private readonly deps: Deps) {}

  available(roomId: string): boolean {
    return this.deps.translatorFor(roomId) !== null;
  }

  /** Translates the room soon: call after anything that can change what needs translating. */
  schedule(roomId: string): void {
    if (!this.available(roomId)) return;
    clearTimeout(this.timers.get(roomId));
    this.timers.set(
      roomId,
      setTimeout(() => {
        this.timers.delete(roomId);
        void this.run(roomId);
      }, this.deps.delayMs ?? 1500),
    );
  }

  /** Brings the room up to date now. One run at a time per room; a request during a run makes one more run after it. */
  run(roomId: string): Promise<void> {
    const current = this.running.get(roomId);
    if (current) {
      this.again.add(roomId);
      return current;
    }
    const run = (async () => {
      this.deps.realtime.changed(roomId, 'translations');
      try {
        do {
          this.again.delete(roomId);
          await this.sweep(roomId);
        } while (this.again.has(roomId));
      } finally {
        this.running.delete(roomId);
        this.deps.realtime.changed(roomId, 'translations');
      }
    })();
    this.running.set(roomId, run);
    return run;
  }

  status(roomId: string): TranslationStatus {
    const { pending, total } = this.count(roomId);
    return {
      available: this.available(roomId),
      pending,
      total,
      running: this.running.has(roomId) || this.timers.has(roomId),
      error: this.errors.get(roomId) ?? null,
    };
  }

  /** Picks up every room left with stale translations, after a restart. */
  resume(): void {
    for (const room of this.deps.db.select({ id: rooms.id }).from(rooms).where(isNull(rooms.deletedAt)).all()) {
      if (this.pending(room.id) > 0) this.schedule(room.id);
    }
  }

  stop(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  /** How many pieces of host text (a game or the party's text, in one language) are missing or out of date. */
  pending(roomId: string): number {
    return this.count(roomId).pending;
  }

  private count(roomId: string): { pending: number; total: number } {
    const { language, translationLanguages, translations, ...settings } = readSettings(this.deps.db, roomId);
    const targets = translationLanguages.filter((l) => l !== language);
    if (targets.length === 0) return { pending: 0, total: 0 };
    const gameRows = this.deps.db.select().from(games).where(eq(games.roomId, roomId)).all();
    const stale = gameRows.reduce(
      (sum, row) =>
        sum + staleLanguages({ ...row, translations: GameTranslations.catch({}).parse(row.translations) }, GAME_TRANSLATED_FIELDS, targets, language).length,
      0,
    );
    return {
      pending: stale + staleLanguages({ ...settings, translations }, SETTINGS_TRANSLATED_FIELDS, targets, language).length,
      total: (gameRows.length + 1) * targets.length,
    };
  }

  private async sweep(roomId: string): Promise<void> {
    const { db, realtime } = this.deps;
    const { language, translationLanguages, translations, ...settings } = readSettings(db, roomId);
    const targets = translationLanguages.filter((l) => l !== language);
    const translator = this.deps.translatorFor(roomId);
    if (targets.length === 0 || !translator) {
      this.errors.delete(roomId);
      return;
    }
    let failure: string | null = null;

    for (const row of db.select().from(games).where(eq(games.roomId, roomId)).all()) {
      const item = { ...row, translations: GameTranslations.catch({}).parse(row.translations) };
      const stale = staleLanguages(item, GAME_TRANSLATED_FIELDS, targets, language);
      if (stale.length === 0) continue;
      const fields = pick(item, GAME_TRANSLATED_FIELDS);
      const source = contentFingerprint(language, Object.values(fields));
      const translated = await this.translate(translator, language, stale, fields, [...row.words, ...row.decoys]).catch(
        (error: unknown) => ((failure = String(error instanceof Error ? error.message : error)), null),
      );
      if (!translated) continue;
      // The host may have edited the game while it was being translated: then this translation is already stale.
      const fresh = db
        .select()
        .from(games)
        .where(and(eq(games.id, row.id), eq(games.roomId, roomId)))
        .get();
      if (!fresh || contentFingerprint(language, Object.values(pick(fresh, GAME_TRANSLATED_FIELDS))) !== source) continue;
      const merged = { ...GameTranslations.catch({}).parse(fresh.translations) };
      for (const target of stale) merged[target] = { ...(translated[target] as typeof fields), source };
      db.update(games).set({ translations: merged }).where(eq(games.id, row.id)).run();
      realtime.changed(roomId, 'games');
      // Each finished game moves the host's progress bar along.
      realtime.changed(roomId, 'translations');
    }

    const staleSettings = staleLanguages({ ...settings, translations }, SETTINGS_TRANSLATED_FIELDS, targets, language);
    if (staleSettings.length > 0) {
      const fields = pick(settings, SETTINGS_TRANSLATED_FIELDS);
      const source = contentFingerprint(language, Object.values(fields));
      const translated = await this.translate(translator, language, staleSettings, fields).catch(
        (error: unknown) => ((failure = String(error instanceof Error ? error.message : error)), null),
      );
      const fresh = readSettings(db, roomId);
      if (translated && contentFingerprint(language, Object.values(pick(fresh, SETTINGS_TRANSLATED_FIELDS))) === source) {
        const merged = { ...fresh.translations };
        for (const target of staleSettings) merged[target] = { ...(translated[target] as typeof fields), source };
        saveSettingsTranslations(db, roomId, merged);
        realtime.changed(roomId, 'settings');
      }
    }

    if (failure) this.errors.set(roomId, failure);
    else this.errors.delete(roomId);
  }

  private translate<F extends string>(
    translator: Translate,
    from: Language,
    to: readonly Language[],
    fields: Record<F, string>,
    keep: readonly string[] = [],
  ): Promise<Translated> {
    return translateFields(translator, from, to, fields, keep) as Promise<Translated>;
  }
}
