"use client";

import { projects } from "@openshen/projects";
import Link from "next/link";
import { formatDate, rich } from "@/i18n/format";
import { projectView } from "@/lib/release-view";
import { useSite } from "./SiteContext";
import { Placeholder } from "./ui";

/**
 * The muted line under the hero buttons (7.1): "Version 1.0.0 for Windows and Linux." once the
 * installer's details load, "For Windows and Linux." before then or if they fail.
 */
export function HeroVersionLine() {
    const { m, locale, releases } = useSite();
    const view = projectView(projects.installer, releases);
    return (
        <p className="small muted">
            {view.kind === "ok"
                ? rich(m.home.versionLine, { version: <span translate="no">{view.release.version}</span> })
                : m.home.systemsLine}{" "}
            <Link href={`/${locale}/downloads/`}>{m.home.otherDownloads}</Link>
        </p>
    );
}

/** 6.21 Releases panel: the three most recent releases across all projects. */
export function ReleasesPanel() {
    const { m, locale, releases } = useSite();

    let list;
    if (releases.state === "loading") {
        list = (
            <ul className="releases" role="list" aria-busy="true">
                {[0, 1, 2].map((i) => (
                    <li key={i}>
                        <Placeholder />
                        <Placeholder />
                    </li>
                ))}
            </ul>
        );
    } else if (releases.state === "failed") {
        list = <p className="small muted">{m.home.releasesFailed}</p>;
    } else if (releases.data.recent.length === 0) {
        list = <p className="small muted">{m.home.releasesEmpty}</p>;
    } else {
        list = (
            <ul className="releases" role="list">
                {releases.data.recent.map((r) => (
                    <li key={`${r.project}-${r.version}`}>
                        <a href={r.url}>
                            {/* One text run: whitespace between flex items would collapse. */}
                            <span>
                                {rich(m.home.releaseRow, {
                                    project: m.projects[r.project].name,
                                    version: <span translate="no">{r.version}</span>,
                                })}
                            </span>
                        </a>
                        <time dateTime={r.publishedAt.slice(0, 10)}>{formatDate(locale, r.publishedAt)}</time>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <div className="panel">
            <h3>{m.home.releasesHeading}</h3>
            {list}
            <Link className="source" href={`/${locale}/downloads/`}>
                {m.home.allDownloads}
            </Link>
        </div>
    );
}

