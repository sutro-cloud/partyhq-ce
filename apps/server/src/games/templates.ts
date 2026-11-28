import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { GameTemplateFile, GameTemplateId, type GameTemplate, type GameTemplateQuery } from '@playgiving/shared';
import { REPO_ROOT } from '../config.ts';

/** The game library: one JSON file per template, checked into the repository. */
export const TEMPLATES_DIR = path.join(REPO_ROOT, 'apps/server/game-templates');

/** Reads every template, by name. A bad file stops the server and names itself, so a typo never ships. */
export function loadGameTemplates(dir = TEMPLATES_DIR): GameTemplate[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const id = GameTemplateId.safeParse(path.basename(file, '.json'));
      if (!id.success) throw new Error(`Game template ${file}: ${id.error.issues[0]?.message}`);
      const parsed = GameTemplateFile.safeParse(JSON.parse(readFileSync(path.join(dir, file), 'utf8')));
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new Error(`Game template ${file}: ${issue?.path.join('.') || 'file'}: ${issue?.message}`);
      }
      return { id: id.data, ...parsed.data };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Lowercase with accents dropped, so "piñata" finds "pinata". */
const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Every filter must match, and every word of `q` must appear somewhere in the template, in any of its languages. */
export function searchGameTemplates(templates: readonly GameTemplate[], query: GameTemplateQuery): GameTemplate[] {
  const words = fold(query.q ?? '')
    .split(/\s+/)
    .filter(Boolean);
  return templates.filter((t) => {
    if (query.type && t.type !== query.type) return false;
    if (query.playMode && t.playMode !== query.playMode) return false;
    if (query.tag && !t.tags.includes(query.tag)) return false;
    const translated = Object.values(t.translations).flatMap((tr) => [tr.name, tr.instructions]);
    const text = fold([t.name, t.instructions, ...translated, ...t.tags, ...t.words].join(' '));
    return words.every((word) => text.includes(word));
  });
}
