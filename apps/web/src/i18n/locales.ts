/** URL segments of the shipped languages. English is the default and the fallback. */
export const locales = [
    "en", "zh-hans", "zh-hant", "ja", "ko", "es", "fr", "ru", "th", "vi", "de", "id", "pt", "tr", "it",
] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export interface LocaleInfo {
    /** BCP 47 tag for `lang` and `hreflang`. */
    lang: string;
    dir: "ltr" | "rtl";
    /** The language's own name, shown in the language list (section 6.5). */
    name: string;
    /** Locale used for Intl date and number formatting. */
    intl: string;
    /** Open Graph wants language_TERRITORY, not a BCP 47 tag. */
    og: string;
}

export const localeInfo: Record<Locale, LocaleInfo> = {
    en: { lang: "en", dir: "ltr", name: "English", intl: "en-GB", og: "en_GB" },
    "zh-hans": { lang: "zh-Hans", dir: "ltr", name: "简体中文", intl: "zh-Hans", og: "zh_CN" },
    "zh-hant": { lang: "zh-Hant", dir: "ltr", name: "繁體中文", intl: "zh-Hant", og: "zh_TW" },
    ja: { lang: "ja", dir: "ltr", name: "日本語", intl: "ja", og: "ja_JP" },
    ko: { lang: "ko", dir: "ltr", name: "한국어", intl: "ko", og: "ko_KR" },
    es: { lang: "es", dir: "ltr", name: "Español", intl: "es", og: "es_LA" },
    fr: { lang: "fr", dir: "ltr", name: "Français", intl: "fr", og: "fr_FR" },
    ru: { lang: "ru", dir: "ltr", name: "Русский", intl: "ru", og: "ru_RU" },
    th: { lang: "th", dir: "ltr", name: "ไทย", intl: "th", og: "th_TH" },
    vi: { lang: "vi", dir: "ltr", name: "Tiếng Việt", intl: "vi", og: "vi_VN" },
    de: { lang: "de", dir: "ltr", name: "Deutsch", intl: "de", og: "de_DE" },
    id: { lang: "id", dir: "ltr", name: "Bahasa Indonesia", intl: "id", og: "id_ID" },
    pt: { lang: "pt-BR", dir: "ltr", name: "Português", intl: "pt-BR", og: "pt_BR" },
    tr: { lang: "tr", dir: "ltr", name: "Türkçe", intl: "tr", og: "tr_TR" },
    it: { lang: "it", dir: "ltr", name: "Italiano", intl: "it", og: "it_IT" },
};

export function isLocale(value: string): value is Locale {
    return (locales as readonly string[]).includes(value);
}

/** The same page in another language: swaps the first path segment. */
export function localizePath(pathname: string, locale: Locale): string {
    const parts = pathname.split("/");
    if (parts[1] && isLocale(parts[1])) parts[1] = locale;
    else parts.splice(1, 0, locale);
    const path = parts.join("/");
    return path.endsWith("/") ? path : `${path}/`;
}
