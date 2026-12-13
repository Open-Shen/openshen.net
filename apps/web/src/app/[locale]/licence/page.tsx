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
    return pageMetadata(locale, "/licence/", {
        title: m.meta.licenceTitle,
        description: m.meta.licenceDescription,
        siteName: m.meta.siteName,
    });
}

export default async function LicencePage({ params }: Props) {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    const l = m.licence;
    return (
        <TextPage title={m.meta.licenceTitle} lead={l.lead}>
            {l.paragraphs.map((p) => (
                <p key={p}>{p}</p>
            ))}
            <ul>
                <li>
                    <a href="https://www.gnu.org/licenses/agpl-3.0.html">{l.agplLicence}</a>
                </li>
                <li>
                    <a href="/resources/fonts/OFL-Inter.txt">{l.fontLicenceInter}</a>
                </li>
                <li>
                    <a href="/resources/fonts/OFL-Rubik.txt">{l.fontLicenceRubik}</a>
                </li>
                <li>
                    {/* A text file, not a page. */}
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/resources/icons/LICENSE">{l.iconLicence}</a>
                </li>
                <li>
                    <a href="https://joannetran.artstation.com">{l.artCredit}</a>
                </li>
            </ul>
        </TextPage>
    );
}
