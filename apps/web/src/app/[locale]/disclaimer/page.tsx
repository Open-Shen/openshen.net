import type { Metadata } from "next";
import { TextPage } from "@/components/TextPage";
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
    return pageMetadata(locale, "/disclaimer/", {
        title: m.meta.disclaimerTitle,
        description: m.meta.disclaimerDescription,
        siteName: m.meta.siteName,
    });
}

export default async function DisclaimerPage({ params }: Props) {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    return (
        <TextPage title={m.meta.disclaimerTitle} lead={m.disclaimer.lead}>
            {m.disclaimer.paragraphs.map((p) => (
                <p key={p}>{p}</p>
            ))}
        </TextPage>
    );
}
