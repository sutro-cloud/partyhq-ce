import { AI_MODEL_DEFAULTS, ApiKey, ModelName, type AiModelKey, type AiProvider, type AiSettings } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Interpolate, useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { Panel, SectionTitle } from '../../ui/Panel.tsx';
import { aiQuery, saveAi, serverQuery } from './api.ts';
import { Loading } from './brand.tsx';

/** Where each provider hands out keys. */
export const KEY_PAGES: Record<AiProvider, string> = {
  openai: 'https://platform.openai.com/api-keys',
  gemini: 'https://aistudio.google.com/apikey',
};

export const keyReady = (key: string) => key.trim() === '' || ApiKey.safeParse(key).success;

/** A key box: a password field, so a key pasted at a party isn't read over a shoulder. */
export function KeyField({ provider, value, onChange }: { provider: AiProvider; value: string; onChange: (key: string) => void }) {
  const t = useT();
  const titles = { openai: t.portal.aiKeys.openaiTitle, gemini: t.portal.aiKeys.geminiTitle };
  const bodies = { openai: t.portal.aiKeys.openaiBody, gemini: t.portal.aiKeys.geminiBody };
  const link = (
    <a href={KEY_PAGES[provider]} target="_blank" rel="noreferrer" className="font-bold underline">
      {new URL(KEY_PAGES[provider]).host}
    </a>
  );
  return (
    <Field
      label={titles[provider]}
      hint={
        <>
          {bodies[provider]} <Interpolate text={t.portal.aiKeys.getKey} values={{ link }} />
        </>
      }
    >
      <TextInput
        type="password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={t.portal.aiKeys.keyPlaceholder}
      />
    </Field>
  );
}

function KeyPanel({ provider, status }: { provider: AiProvider; status: AiSettings['openai'] }) {
  const t = useT();
  const [key, setKey] = useState('');
  const [editing, setEditing] = useState(!status.set);
  const [removing, setRemoving] = useState(false);
  const save = useMutation({
    mutationFn: (next: string | null) => saveAi({ [provider]: next }),
    onSuccess: () => {
      setKey('');
      setRemoving(false);
    },
  });
  const ready = key.trim() !== '' && keyReady(key);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !save.isPending) save.mutate(key.trim(), { onSuccess: () => setEditing(false) });
  };

  return (
    <Panel className="flex flex-col gap-3">
      {editing || !status.set ? (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <KeyField provider={provider} value={key} onChange={setKey} />
          {!status.set && <p className="font-semibold text-cranberry">{t.portal.aiKeys.notSet}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="go" disabled={!ready || save.isPending}>
              {save.isPending ? t.portal.aiKeys.saving : t.portal.common.save}
            </Button>
            {status.set && (
              <Button variant="plain" onClick={() => setEditing(false)}>
                {t.portal.aiKeys.cancel}
              </Button>
            )}
          </div>
        </form>
      ) : (
        <>
          <div>
            <h2 className="text-2xl">{provider === 'openai' ? t.portal.aiKeys.openaiTitle : t.portal.aiKeys.geminiTitle}</h2>
            <p className="text-ink-soft">{provider === 'openai' ? t.portal.aiKeys.openaiBody : t.portal.aiKeys.geminiBody}</p>
          </div>
          <p className="font-semibold text-leaf">✓ {t.portal.aiKeys.saved(status.last4 ?? '')}</p>
          {removing ? (
            <div className="flex flex-col gap-2 rounded-2xl border-[2.5px] border-ink bg-gold/30 p-3">
              <p className="font-semibold">{t.portal.aiKeys.confirmRemove}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" size="sm" disabled={save.isPending} onClick={() => save.mutate(null)}>
                  {t.portal.aiKeys.remove}
                </Button>
                <Button variant="plain" size="sm" onClick={() => setRemoving(false)}>
                  {t.portal.aiKeys.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant="gold" size="sm" onClick={() => setEditing(true)}>
                {t.portal.aiKeys.replace}
              </Button>
              <Button variant="plain" size="sm" onClick={() => setRemoving(true)}>
                {t.portal.aiKeys.remove}
              </Button>
            </div>
          )}
        </>
      )}
      <ErrorNote error={save.error} />
    </Panel>
  );
}

const MODEL_KEYS = Object.keys(AI_MODEL_DEFAULTS) as AiModelKey[];

/** Model names, typed as the provider spells them. An empty box goes back to the default. */
function ModelsPanel({ models }: { models: AiSettings['models'] }) {
  const t = useT();
  const shown = (feature: AiModelKey) => (models[feature] === AI_MODEL_DEFAULTS[feature] ? '' : models[feature]);
  const [draft, setDraft] = useState(() => Object.fromEntries(MODEL_KEYS.map((feature) => [feature, shown(feature)])) as Record<AiModelKey, string>);
  const save = useMutation({ mutationFn: () => saveAi({ models: Object.fromEntries(MODEL_KEYS.map((feature) => [feature, draft[feature].trim() || null])) }) });
  const ready = MODEL_KEYS.every((feature) => draft[feature].trim() === '' || ModelName.safeParse(draft[feature]).success);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !save.isPending) save.mutate();
  };
  return (
    <Panel>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div>
          <h2 className="text-2xl">{t.portal.aiKeys.modelsTitle}</h2>
          <p className="text-ink-soft">{t.portal.aiKeys.modelsBody}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {MODEL_KEYS.map((feature) => (
            <Field key={feature} label={t.portal.aiKeys.models[feature]} hint={t.portal.aiKeys.defaultModel(AI_MODEL_DEFAULTS[feature])}>
              <TextInput
                value={draft[feature]}
                onChange={(e) => {
                  setDraft({ ...draft, [feature]: e.target.value });
                  save.reset();
                }}
                placeholder={AI_MODEL_DEFAULTS[feature]}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={100}
              />
            </Field>
          ))}
        </div>
        <ErrorNote error={save.error} />
        <div className="flex items-center gap-3">
          <Button type="submit" variant="go" disabled={!ready || save.isPending}>
            {save.isPending ? t.portal.aiKeys.saving : t.portal.aiKeys.saveModels}
          </Button>
          {save.isSuccess && <span className="font-semibold text-leaf">✓ {t.portal.aiKeys.savedNote}</span>}
        </div>
      </form>
    </Panel>
  );
}

/** What the server's .env turns on, so an admin can see it without shell access. Changing it is the operator's job. */
function ServerPanel() {
  const t = useT();
  const server = useQuery(serverQuery);
  if (!server.data) return <ErrorNote error={server.error} />;
  const s = server.data;
  const { aiKeys } = t.portal;
  const rows: [string, string][] = [
    [aiKeys.server.customDomain, s.customDomain ?? aiKeys.notSetValue],
    [aiKeys.server.trustProxy, s.trustProxy.length ? s.trustProxy.join(', ') : aiKeys.none],
    [aiKeys.server.allowMultipleAdmins, s.allowMultipleAdmins ? aiKeys.on : aiKeys.off],
    [aiKeys.server.secureCookies, s.secureCookies ? aiKeys.on : aiKeys.off],
    [aiKeys.server.secretKey, s.secretKey === 'env' ? aiKeys.secretFromEnv : aiKeys.secretFromFile],
  ];
  return (
    <Panel className="flex flex-col gap-3">
      <div>
        <h2 className="text-2xl">{aiKeys.serverTitle}</h2>
        <p className="text-ink-soft">{aiKeys.serverBody}</p>
      </div>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-display text-lg">{label}</dt>
            <dd className="break-all font-semibold text-ink-soft">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function AiKeysPage() {
  const t = useT();
  const ai = useQuery(aiQuery);
  return (
    <>
      <div>
        <SectionTitle className="text-4xl">{t.portal.aiKeys.title}</SectionTitle>
        <p className="mt-1 font-semibold text-cream ink-outline">{t.portal.aiKeys.intro}</p>
      </div>
      {ai.isPending && <Loading />}
      <ErrorNote error={ai.error} />
      {ai.data && (
        <>
          <KeyPanel provider="openai" status={ai.data.openai} />
          <KeyPanel provider="gemini" status={ai.data.gemini} />
          <ModelsPanel models={ai.data.models} />
        </>
      )}
      <ServerPanel />
    </>
  );
}
