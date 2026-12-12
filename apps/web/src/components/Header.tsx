"use client";

import { links, projects } from "@openshen/projects";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fmt } from "@/i18n/format";
import { localeInfo, localizePath, locales } from "@/i18n/locales";
import { Icon } from "./Icon";
import { useSite } from "./SiteContext";

/** NGINX reads this cookie to pick the language for addresses without one, such as `/`. */
function rememberLanguage(target: string) {
    document.cookie = `lang=${target}; path=/; max-age=31536000; samesite=lax`;
}

/** The fixed header (6.2), its Download button (6.3), the mobile menu (6.4) and language list (6.5). */
export function Header() {
    const { locale, m } = useSite();
    const pathname = usePathname() ?? `/${locale}/`;
    const home = `/${locale}/`;
    const downloads = `/${locale}/downloads/`;
    const onDownloads = pathname.startsWith(downloads);
    const account = `/${locale}/account/`;
    const onAccount = pathname.startsWith(account);
    const sourceHost = projects.server.sourceHost;
    const sourceLabel = sourceHost === "github" ? m.common.sourceCodeOnGitHub : m.common.sourceCodeOnGitLab;
    const sourceIcon = sourceHost === "github" ? "github-logo" : "gitlab-logo-simple";
    const languageName = localeInfo[locale].name;

    const menuRef = useRef<HTMLElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);

    // The first menu link carries a real `autofocus` attribute, so the browser moves focus into the
    // popover when it opens. React's autoFocus prop would instead focus it once, on mount.
    useEffect(() => {
        const menu = menuRef.current;
        if (!menu) return;
        menu.querySelector("a")?.setAttribute("autofocus", "");
        // The menu button swaps its icon and name with the popover's state (6.4).
        const onToggle = (event: Event) => setMenuOpen((event as ToggleEvent).newState === "open");
        menu.addEventListener("toggle", onToggle);
        return () => menu.removeEventListener("toggle", onToggle);
    }, []);

    const closeMenu = (event: React.MouseEvent) => {
        // Links to another page close the popover by navigating; same-page links need this (6.4).
        if ((event.target as Element).closest("a")) menuRef.current?.hidePopover?.();
    };

    return (
        <>
            <a className="skip" href="#content">
                {m.common.skip}
            </a>
            <header className="header">
                <div className="container header__inner">
                    <Link className="wordmark" href={home}>
                        {m.meta.siteName}
                    </Link>
                    <nav className="nav" aria-label={m.common.mainNav}>
                        <Link href={downloads} aria-current={onDownloads ? "page" : undefined}>
                            {m.common.downloads}
                        </Link>
                        <Link href={`${home}#about`}>{m.common.about}</Link>
                        <Link href={account} aria-current={onAccount ? "page" : undefined}>
                            {m.common.account}
                        </Link>
                        <a href={links.sourceCode} aria-label={sourceLabel}>
                            <Icon name={sourceIcon} />
                        </a>
                        <a href={links.discord} aria-label={m.common.discord}>
                            <Icon name="discord-logo" />
                        </a>
                        <button type="button" popoverTarget="langs">
                            <Icon name="translate" />
                            {languageName}
                            <Icon name="caret-down" className="icon caret" />
                        </button>
                    </nav>
                    <Link className="btn btn--primary header__cta" href={downloads}>
                        <Icon name="download-simple" />
                        {m.common.download}
                    </Link>
                    <button
                        type="button"
                        className="menu-btn"
                        popoverTarget="menu"
                        aria-label={menuOpen ? m.common.closeMenu : m.common.menu}
                    >
                        <Icon name={menuOpen ? "x" : "list"} />
                    </button>
                </div>
            </header>

            <div className="langs" id="langs" popover="auto">
                <ul role="list">
                    {locales.map((target) => {
                        const info = localeInfo[target];
                        const current = target === locale;
                        return (
                            <li key={target}>
                                <a
                                    href={localizePath(pathname, target)}
                                    lang={info.lang}
                                    hrefLang={info.lang}
                                    aria-current={current ? "true" : undefined}
                                    onClick={() => rememberLanguage(target)}
                                >
                                    {info.dir === "rtl" ? <span dir="rtl">{info.name}</span> : info.name}
                                    <Icon name="check" />
                                </a>
                            </li>
                        );
                    })}
                </ul>
            </div>

            <nav
                className="menu"
                id="menu"
                popover="auto"
                aria-label={m.common.mainNav}
                ref={menuRef}
                onClick={closeMenu}
            >
                <Link href={downloads} aria-current={onDownloads ? "page" : undefined}>
                    {m.common.downloads}
                </Link>
                <Link href={`${home}#about`}>{m.common.about}</Link>
                <Link href={account} aria-current={onAccount ? "page" : undefined}>
                    <Icon name="user-circle" />
                    {m.common.account}
                </Link>
                <a href={links.sourceCode}>
                    <Icon name={sourceIcon} />
                    {sourceLabel}
                </a>
                <a href={links.discord}>
                    <Icon name="discord-logo" />
                    {m.common.discord}
                </a>
                <button type="button" popoverTarget="langs">
                    <Icon name="translate" />
                    {fmt(m.common.languageRow, { language: languageName })}
                </button>
            </nav>
        </>
    );
}
