import { links } from "@openshen/projects";
import Link from "next/link";
import type { Messages } from "@/i18n";
import type { Locale } from "@/i18n/locales";

/** 6.22 Footer. */
export function Footer({ locale, m }: { locale: Locale; m: Messages }) {
    const f = m.footer;
    return (
        <footer className="footer">
            <div className="container footer__grid">
                <div>
                    <p className="wordmark">{m.meta.siteName}</p>
                    <p>{f.nonAffiliation}</p>
                </div>
                <div>
                    <h2>{f.project}</h2>
                    <ul role="list">
                        <li>
                            <Link href={`/${locale}/downloads/`}>{f.downloads}</Link>
                        </li>
                        <li>
                            <a href={links.releaseNotes}>{f.releaseNotes}</a>
                        </li>
                        <li>
                            <a href={links.sourceCode}>{f.sourceCode}</a>
                        </li>
                    </ul>
                </div>
                <div>
                    <h2>{f.community}</h2>
                    <ul role="list">
                        <li>
                            <a href={links.discord}>{f.discord}</a>
                        </li>
                        <li>
                            <a href={links.contributing}>{f.contributing}</a>
                        </li>
                        <li>
                            <a href={links.codeOfConduct}>{f.codeOfConduct}</a>
                        </li>
                    </ul>
                </div>
                <div>
                    <h2>{f.legal}</h2>
                    <ul role="list">
                        <li>
                            <Link href={`/${locale}/licence/`}>{f.licence}</Link>
                        </li>
                        <li>
                            <Link href={`/${locale}/disclaimer/`}>{f.disclaimer}</Link>
                        </li>
                    </ul>
                </div>
            </div>
        </footer>
    );
}
