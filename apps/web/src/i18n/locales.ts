/** URL segments of the shipped languages. English is the default and the fallback. */
export const locales = ["en", "zh-hans", "ru", "ar"] as const;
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
}

export const localeInfo: Record<Locale, LocaleInfo> = {
    en: { lang: "en", dir: "ltr", name: "English", intl: "en-GB" },
    "zh-hans": { lang: "zh-Hans", dir: "ltr", name: "中文", intl: "zh-Hans" },
    ru: { lang: "ru", dir: "ltr", name: "Русский", intl: "ru" },
    ar: { lang: "ar", dir: "rtl", name: "العربية", intl: "ar-u-nu-latn" },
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
