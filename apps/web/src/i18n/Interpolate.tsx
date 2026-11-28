import { Fragment, type ReactNode } from 'react';

/**
 * Fills the `{name}` slots of a translated sentence with elements, so the words stay in the catalog while parts of
 * them are bold or linked: `<Interpolate text={t.home.sittingOut} values={{ game: <strong>{name}</strong> }} />`.
 */
export function Interpolate({ text, values }: { text: string; values: Record<string, ReactNode> }) {
  return (
    <>
      {text.split(/\{(\w+)\}/).map((part, i) => (
        <Fragment key={i}>{i % 2 === 1 ? (values[part] ?? `{${part}}`) : part}</Fragment>
      ))}
    </>
  );
}
