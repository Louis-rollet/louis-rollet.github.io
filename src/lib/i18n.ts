/**
 * Lightweight i18n for the site. UI strings live in src/i18n/ui.<locale>.json
 * (the ".lang" files); page/content strings come from the portfolio data JSON.
 *
 * The site is served under locale-prefixed routes (/en/…, /fr/…). The current
 * locale is read from the URL, so it works whether a page was built for that
 * locale directly or served via Astro's fallback.
 */
import en from '../i18n/ui.en.json';
import fr from '../i18n/ui.fr.json';

export const LOCALES = ['en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Short label for the language switcher chip. */
export const LOCALE_LABEL: Record<Locale, string> = { en: 'EN', fr: 'FR' };
/** Full language name (in that language). */
export const LOCALE_NAME: Record<Locale, string> = { en: 'English', fr: 'Français' };

const DICTS: Record<Locale, Record<string, string>> = {
  en: en as Record<string, string>,
  fr: fr as Record<string, string>,
};

const isLocale = (value: string | undefined): value is Locale =>
  !!value && (LOCALES as readonly string[]).includes(value);

/**
 * getStaticPaths helper: emit one route per locale for the [lang] segment.
 * Pages with no other params do `export const getStaticPaths = localePaths`.
 */
export const localePaths = () => LOCALES.map((lang) => ({ params: { lang } }));

/** Current locale from a URL pathname (first path segment), default otherwise. */
export function localeFromUrl(url: URL | { pathname: string }): Locale {
  const seg = url.pathname.split('/').filter(Boolean)[0];
  return isLocale(seg) ? seg : DEFAULT_LOCALE;
}

/**
 * Translate a key for a locale. Empty/missing values fall back to English,
 * then to the key itself (so a missing translation is visible, never blank).
 */
export function t(key: string, locale: Locale = DEFAULT_LOCALE): string {
  return DICTS[locale]?.[key] || DICTS[DEFAULT_LOCALE]?.[key] || key;
}

/** Bind `t` to a locale once, for convenient use inside a page/component. */
export const useT =
  (locale: Locale) =>
  (key: string): string =>
    t(key, locale);

/**
 * Prefix an app-absolute path with the locale: "/projects/" → "/fr/projects/".
 * Idempotent — an already-localized path is re-localized to the given locale,
 * which is what the language switcher needs. External/relative/hash-only links
 * pass through unchanged.
 */
export function localizePath(path: string, locale: Locale = DEFAULT_LOCALE): string {
  if (!path.startsWith('/')) return path;
  const parts = path.split('/'); // ['', maybeLocale, ...rest]
  if (isLocale(parts[1])) parts.splice(1, 1);
  const rest = parts.join('/'); // begins with '/'
  return `/${locale}${rest === '/' ? '/' : rest}`;
}
