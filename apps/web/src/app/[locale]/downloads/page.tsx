import type { Metadata } from "next";
import { DownloadsBody } from "@/components/Downloads";
import { Band } from "@/components/ui";
import { getMessages } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/locales";
import { pageMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ locale: string }> };

async function localeOf(params: Props["params"]): Promise<Locale> {
    const { locale } = await params;
    return isLocale(locale) ? locale : "en";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    return pageMetadata(locale, "/downloads/", {
        title: m.meta.downloadsTitle,
        description: m.meta.downloadsDescription,
        siteName: m.meta.siteName,
    });
}

/** 7.2 Downloads. */
export default async function DownloadsPage({ params }: Props) {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    return (
        <main id="content" tabIndex={-1}>
            <Band variant="short" top labelledBy="downloads-h">
                <h1 id="downloads-h">{m.meta.downloadsTitle}</h1>
                <p className="lead">{m.downloads.lead}</p>
            </Band>
            <DownloadsBody />
        </main>
    );
}
