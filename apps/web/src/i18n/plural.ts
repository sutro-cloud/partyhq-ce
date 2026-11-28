/** Plural forms a language may use; every language has `other`. See Intl.PluralRules. */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/**
 * Picks the plural form of `count` by the language's own rules (Russian has one, few, many; Arabic six) and puts the
 * formatted number where `#` is: `plural(3, { one: '# player', other: '# players' })` is "3 players".
 */
export function pluralizer(locale: string): (count: number, forms: PluralForms) => string {
  const rules = new Intl.PluralRules(locale);
  const numbers = new Intl.NumberFormat(locale);
  return (count, forms) => (forms[rules.select(count)] ?? forms.other).replaceAll('#', numbers.format(count));
}
