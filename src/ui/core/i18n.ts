import strings from '../../data/ui_strings.json';
import type { Language, Localized } from '../../core/contracts';

export type StringKey = keyof typeof strings.en;
type Params = Readonly<Record<string, string | number>>;
export const LANGUAGES: readonly { id: Language; name: string }[] = [
  { id: 'en', name: 'English' }, { id: 'ur', name: 'اردو' }, { id: 'sd', name: 'سنڌي' },
];

export interface I18n {
  readonly lang: Language;
  readonly dir: 'ltr' | 'rtl';
  t(key: StringKey, params?: Params): string;
  /** Text for a key built at run time, or the fallback when the table has no such key. */
  dynamic(key: string, fallback: string): string;
  loc(text: Localized): string;
  money(n: number): string;
  distance(metres: number): string;
}

const fill = (text: string, params?: Params): string =>
  params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole)) : text;

const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function createI18n(language: () => Language): I18n {
  const table = (): Record<StringKey, string> => strings[language()];
  const t = (key: StringKey, params?: Params): string => fill(table()[key], params);
  return {
    get lang() { return language(); },
    get dir() { return language() === 'en' ? 'ltr' : 'rtl'; },
    t,
    dynamic: (key, fallback) => (key in strings.en ? table()[key as StringKey] : fallback),
    loc: (text) => text[language()] || text.en,
    // The left-to-right isolate keeps "Rs -500" and the digits in order inside Urdu and Sindhi lines.
    money: (n) => `\u2066${n < 0 ? '−' : ''}${fill(strings.en['fmt.money'], { n: grouped.format(Math.abs(Math.round(n))) })}\u2069`,
    distance: (m) => (m < 950 ? t('fmt.metres', { n: Math.round(m / 10) * 10 }) : t('fmt.km', { n: (m / 1000).toFixed(1) })),
  };
}
