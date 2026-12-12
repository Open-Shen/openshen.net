import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getMessages, type Messages } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/locales";
import { pageMetadata } from "@/lib/metadata";
import { TextPage } from "../TextPage";
import { ClientOnly } from "./Form";

type Props = { params: Promise<{ locale: string }> };
type Copy = Messages["account"]["meta"];

async function localeOf(params: Props["params"]): Promise<Locale> {
    const { locale } = await params;
    return isLocale(locale) ? locale : "en";
}

/** An account page: a title band, then the client form. None of them belong in a search index. */
export function accountPage(path: string, title: keyof Copy, lead: keyof Copy, body: ReactNode) {
    return {
        async generateMetadata({ params }: Props): Promise<Metadata> {
            const locale = await localeOf(params);
            const m = getMessages(locale);
            const copy = m.account.meta;
            return {
                ...pageMetadata(locale, path, { title: copy[title], description: copy[lead], siteName: m.meta.siteName }),
                robots: { index: false },
            };
        },
        async Page({ params }: Props) {
            const m = getMessages(await localeOf(params));
            return (
                <TextPage title={m.account.meta[title]} lead={m.account.meta[lead]} centered={path !== "/account/"}>
                    <ClientOnly>{body}</ClientOnly>
                </TextPage>
            );
        },
    };
}
