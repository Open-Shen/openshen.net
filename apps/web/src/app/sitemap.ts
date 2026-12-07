import type { MetadataRoute } from "next";
import { localeInfo, locales } from "@/i18n/locales";
import { siteUrl } from "@/lib/metadata";

export const dynamic = "force-static";

const pages = ["/", "/downloads/", "/licence/", "/disclaimer/"];

export default function sitemap(): MetadataRoute.Sitemap {
    return pages.flatMap((path) =>
        locales.map((locale) => ({
            url: `${siteUrl}/${locale}${path}`,
            alternates: {
                languages: Object.fromEntries(locales.map((l) => [localeInfo[l].lang, `${siteUrl}/${l}${path}`])),
            },
            changeFrequency: path === "/downloads/" ? "weekly" : "monthly",
            priority: path === "/" ? 1 : path === "/downloads/" ? 0.9 : 0.3,
        })),
    );
}
