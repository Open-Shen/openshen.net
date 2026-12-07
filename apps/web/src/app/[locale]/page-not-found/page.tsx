import type { Metadata } from "next";
import Link from "next/link";
import { Band } from "@/components/ui";
import { getMessages } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string }> };

async function localeOf(params: Props["params"]): Promise<Locale> {
    const { locale } = await params;
    return isLocale(locale) ? locale : "en";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const m = getMessages(await localeOf(params));
    return { title: `${m.meta.notFoundTitle} · ${m.meta.siteName}`, robots: { index: false } };
}

/**
 * 7.3 Not found. NGINX serves this page with status 404 for any missing address, in the language
 * of the address's first segment.
 */
export default async function NotFoundPage({ params }: Props) {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    return (
        <main id="content" tabIndex={-1}>
            <Band variant="short" top labelledBy="page-h">
                <h1 id="page-h">{m.meta.notFoundTitle}</h1>
                <p className="lead">{m.notFound.text}</p>
                <p>
                    <Link className="btn btn--secondary" href={`/${locale}/`}>
                        {m.notFound.home}
                    </Link>
                </p>
            </Band>
        </main>
    );
}
