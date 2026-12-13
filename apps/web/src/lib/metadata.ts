import type { Metadata } from "next";
import { localeInfo, locales, type Locale } from "@/i18n/locales";

export const siteUrl = (process.env.SITE_URL ?? "https://openshen.net").replace(/\/+$/, "");
export const socialImage = "/resources/social/openshen-social.png?v=2";
/** The logo's average color. */
export const brandColor = "#7F7FCB";

/**
 * Title, description, canonical address and `hreflang` alternates for one page (section 10).
 * `path` is the page's address without the language, such as "/" or "/downloads/".
 */
export function pageMetadata(
    locale: Locale,
    path: string,
    { title, description, siteName }: { title?: string; description: string; siteName: string },
): Metadata {
    const languages: Record<string, string> = {};
    for (const l of locales) languages[localeInfo[l].lang] = `/${l}${path}`;
    // Addresses without a language pick one from the reader's settings (NGINX).
    languages["x-default"] = path;
    const fullTitle = title ? `${title} · ${siteName}` : siteName;
    return {
        metadataBase: new URL(siteUrl),
        title: fullTitle,
        description,
        alternates: { canonical: `/${locale}${path}`, languages },
        openGraph: {
            type: "website",
            siteName,
            title: fullTitle,
            description,
            url: `/${locale}${path}`,
            locale: localeInfo[locale].og,
            images: [{ url: socialImage, width: 1200, height: 630, alt: siteName }],
        },
        twitter: { card: "summary_large_image", title: fullTitle, description, images: [socialImage] },
    };
}
