import type { Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { IconSprite } from "@/components/Icon";
import { SiteProvider } from "@/components/SiteContext";
import { getMessages } from "@/i18n";
import { isLocale, localeInfo, locales } from "@/i18n/locales";
import { brandColor } from "@/lib/metadata";
import "../globals.css";

export const dynamicParams = false;

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
    colorScheme: "light dark",
    // Safari takes the first match, Discord the last tag. Hexes mirror --canvas in globals.css.
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#f6f6fc" },
        { media: "(prefers-color-scheme: dark)", color: "#16162b" },
        { color: brandColor },
    ],
};

const darkThemeFlag = `{
const q = matchMedia("(prefers-color-scheme: dark)");
const set = () => q.matches ? document.documentElement.dataset.theme = "dark" : delete document.documentElement.dataset.theme;
set();
q.addEventListener("change", set);
}`;

export default async function LocaleLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    const info = localeInfo[locale];
    const m = getMessages(locale);

    return (
        <html lang={info.lang} dir={info.dir} suppressHydrationWarning>
            <head>
                {/* Dark Reader treats data-theme="dark" as a declared theme and stays off. */}
                <script dangerouslySetInnerHTML={{ __html: darkThemeFlag }} />
                {/* Fonts are always fetched in CORS mode; without crossorigin the preload is fetched twice. */}
                <link rel="preload" href="/resources/fonts/Inter-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
                <link rel="preload" href="/resources/fonts/Rubik-700.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
                {/* Next only picks up icon files in ico, jpg, png and svg, so the webp one is linked here. */}
                <link rel="icon" href="/resources/brand/icon.webp" type="image/webp" sizes="256x256" />
                <link rel="icon" href="/favicon.ico" sizes="48x48" />
                <link rel="apple-touch-icon" href="/resources/brand/apple-touch-icon.png" />
            </head>
            <body>
                <IconSprite />
                <SiteProvider locale={locale} messages={m}>
                    <Header />
                    {children}
                    <Footer locale={locale} m={m} />
                </SiteProvider>
            </body>
        </html>
    );
}
