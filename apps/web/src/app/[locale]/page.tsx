import { bundleOrder, links, projects } from "@openshen/projects";
import type { Metadata } from "next";
import Link from "next/link";
import { HeroVersionLine, ReleasesPanel } from "@/components/HomeLive";
import { Icon } from "@/components/Icon";
import { Band, hostIcon, RecommendedBadge, SourceLink } from "@/components/ui";
import { fmt, getMessages, rich } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/locales";
import { pageMetadata, siteUrl } from "@/lib/metadata";

type Props = { params: Promise<{ locale: string }> };

async function localeOf(params: Props["params"]): Promise<Locale> {
    const { locale } = await params;
    return isLocale(locale) ? locale : "en";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    return pageMetadata(locale, "/", { description: m.meta.homeDescription, siteName: m.meta.siteName });
}

/** 7.1 Home. */
export default async function HomePage({ params }: Props) {
    const locale = await localeOf(params);
    const m = getMessages(locale);
    const h = m.home;
    const downloads = `/${locale}/downloads/`;
    const installer = projects.installer;
    const server = projects.server;
    const gitlabProject = Object.values(projects).find((p) => p.sourceHost === "gitlab");

    // Google reads the site name and logo for search results from this.
    const structured = {
        "@context": "https://schema.org",
        "@graph": [
            { "@type": "WebSite", name: m.meta.siteName, url: `${siteUrl}/`, description: m.meta.homeDescription },
            {
                "@type": "Organization",
                name: m.meta.siteName,
                url: `${siteUrl}/`,
                logo: `${siteUrl}/resources/brand/icon-512.png`,
                sameAs: [links.sourceCode, links.discord],
            },
        ],
    };

    return (
        <main id="content" tabIndex={-1}>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }} />
            <Band variant="hero" top labelledBy="home-h" credit={m.licence.artCredit}>
                <h1 id="home-h">{m.meta.siteName}</h1>
                <p className="lead">{h.lead}</p>
                <p>{h.body}</p>
                <div className="btn-row">
                    <Link className="btn btn--lg btn--primary" href={downloads}>
                        <Icon name="download-simple" />
                        {m.common.download}
                    </Link>
                    <a className="btn btn--lg btn--secondary" href={links.sourceCode}>
                        <Icon name={hostIcon(server.sourceHost)} />
                        {h.sourceCode}
                    </a>
                </div>
                <HeroVersionLine />
            </Band>

            <section className="section" aria-labelledby="start-h">
                <div className="container">
                    <div className="section__head">
                        <h2 id="start-h">{h.stepsHeading}</h2>
                    </div>
                    <ol className="steps" role="list">
                        {h.steps.map((step) => (
                            <li key={step.title}>
                                <h3>{step.title}</h3>
                                <p className="muted">{step.text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section className="section section--sunk" aria-labelledby="projects-h">
                <div className="container">
                    <div className="section__head">
                        <h2 id="projects-h">{h.bundleHeading}</h2>
                        <p className="muted">{h.bundleText}</p>
                    </div>
                    <div className="bundle">
                        <div className="project">
                            <Icon name={installer.icon} className="project__icon" />
                            <div className="project__body">
                                <div className="project__title">
                                    <h3>{m.projects.installer.name}</h3>
                                    <RecommendedBadge m={m} />
                                </div>
                                <p className="muted">{m.projects.installer.tile}</p>
                            </div>
                            <div className="project__actions">
                                <Link
                                    className="btn btn--secondary"
                                    href={`${downloads}#installer`}
                                    aria-label={fmt(m.common.downloadProject, { project: m.projects.installer.name })}
                                >
                                    <Icon name="download-simple" />
                                    {m.common.download}
                                </Link>
                                <SourceLink project={installer} m={m} />
                            </div>
                        </div>
                        <ul className="bundle__parts" role="list">
                            {bundleOrder.map((id) => {
                                const project = projects[id];
                                const t = m.projects[id];
                                return (
                                    <li className="part" key={id}>
                                        <Icon name={project.icon} className="project__icon" />
                                        <h3>{t.name}</h3>
                                        <p className="muted">{t.tile}</p>
                                        <div className="part__actions">
                                            <Link
                                                className="source"
                                                href={`${downloads}#${id}`}
                                                aria-label={fmt(m.common.downloadProject, { project: t.name })}
                                            >
                                                <Icon name="download-simple" />
                                                {m.common.download}
                                            </Link>
                                            <SourceLink project={project} m={m} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </div>
            </section>

            <section className="section" id="about" aria-labelledby="about-h">
                <div className="container about">
                    <div className="prose">
                        <h2 id="about-h">{h.aboutHeading}</h2>
                        {h.aboutParagraphs.map((p) => (
                            <p key={p}>{p}</p>
                        ))}
                        <dl className="facts">
                            <dt>{h.factLicence}</dt>
                            <dd>{h.factLicenceValue}</dd>
                            <dt>{h.factRunsOn}</dt>
                            <dd>{h.factRunsOnValue}</dd>
                            <dt>{h.factSource}</dt>
                            <dd>
                                {rich(h.factSourceValue, {
                                    github: <a href={server.sourceUrl}>{h.github}</a>,
                                    gitlab: <a href={gitlabProject?.sourceUrl ?? server.sourceUrl}>{h.gitlab}</a>,
                                })}
                            </dd>
                        </dl>
                        <p className="small muted">{h.nonAffiliation}</p>
                    </div>
                    <ReleasesPanel />
                </div>
            </section>

            <Band variant="mirrored" scene="contribute" labelledBy="contrib-h">
                <h2 id="contrib-h">{h.contributeHeading}</h2>
                <p className="lead">{h.contributeLead}</p>
                <div className="btn-row">
                    <a className="btn btn--lg btn--primary" href={links.contributing}>
                        <Icon name={hostIcon(server.sourceHost)} />
                        {h.contributeOnGitHub}
                    </a>
                    <a className="btn btn--lg btn--secondary" href={links.discord}>
                        <Icon name="discord-logo" />
                        {h.joinDiscord}
                    </a>
                </div>
            </Band>
        </main>
    );
}
