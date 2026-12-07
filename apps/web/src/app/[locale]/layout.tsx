import type { Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { IconSprite } from "@/components/Icon";
import { SiteProvider } from "@/components/SiteContext";
import { getMessages } from "@/i18n";
import { isLocale, localeInfo, locales } from "@/i18n/locales";
import "../globals.css";

export const dynamicParams = false;

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
    colorScheme: "light dark",
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#F4F8F7" },
        { media: "(prefers-color-scheme: dark)", color: "#102A3D" },
    ],
};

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
        <html lang={info.lang} dir={info.dir}>
            <head>
                {/* Fonts are always fetched in CORS mode; without crossorigin the preload is fetched twice. */}
                <link rel="preload" href="/resources/fonts/Inter-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
                <link rel="preload" href="/resources/fonts/Rubik-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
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
