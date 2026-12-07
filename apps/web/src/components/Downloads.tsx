"use client";

import {
    downloadsOrder,
    fileFor,
    isUniversal,
    projects,
    projectSystems,
    systems,
    type Project,
    type ProjectFile,
    type SystemId,
} from "@openshen/projects";
import { fmt, formatDate, formatSize, rich } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import type { Locale } from "@/i18n/locales";
import { downloadUrl, notesUrl, projectView, releaseFile, type ProjectView } from "@/lib/release-view";
import { Checksum } from "./Checksum";
import { Icon } from "./Icon";
import { useSite } from "./SiteContext";
import { Placeholder, PrereleaseBadge, RecommendedBadge, SourceLink } from "./ui";

function downloadLabel(m: Messages, system: SystemId): string {
    if (system === "linux") return m.downloads.downloadForLinux;
    if (system === "arm") return m.downloads.downloadForArm;
    return m.downloads.downloadForWindows;
}

function systemLabel(m: Messages, system: SystemId): string {
    if (system === "linux") return m.downloads.systemLinux;
    if (system === "arm") return m.downloads.systemArm;
    return m.downloads.systemWindows;
}

function systemRow(m: Messages, file: ProjectFile): string {
    if (file.system === "windows") return m.downloads.rowWindows;
    if (file.system === "linux") return m.downloads.rowLinux;
    if (file.system === "arm") return m.downloads.rowArm;
    return m.downloads.rowAny;
}

function isPrerelease(project: Project, view: ProjectView): boolean {
    return project.status === "prerelease" || (view.kind === "ok" && view.release.prerelease);
}

/** 6.16 System switch. Hidden until script runs; every label then reads Windows. */
function SystemSwitch() {
    const { m, system, setSystem, scripted } = useSite();
    return (
        <fieldset className="switch" hidden={!scripted}>
            <legend>{m.downloads.switchLegend}</legend>
            <span className="switch__group">
                {systems.map((s) => (
                    <label key={s}>
                        <input type="radio" name="system" value={s} checked={system === s} onChange={() => setSystem(s)} />
                        <Icon name={s === "windows" ? "windows-logo" : "linux-logo"} />
                        {systemLabel(m, s)}
                    </label>
                ))}
            </span>
        </fieldset>
    );
}

/**
 * A project's Download button. Its accessible name starts with the visible label and adds the
 * project: "Download for Linux, Server", or "Download, Client" where the label names no system.
 */
function DownloadButton({ project, view, primary = false }: { project: Project; view: ProjectView; primary?: boolean }) {
    const { m, system } = useSite();
    const name = m.projects[project.id].name;
    const file = fileFor(project, system);
    if (!file) return null;
    const className = primary ? "btn btn--lg btn--primary" : "btn btn--secondary";
    const href = downloadUrl(project, file, view);
    if (isUniversal(project)) {
        return (
            <a className={className} href={href} aria-label={fmt(m.common.downloadProject, { project: name })}>
                <Icon name="download-simple" />
                {m.common.download}
            </a>
        );
    }
    return (
        <a className={className} href={href}>
            <Icon name="download-simple" />
            {downloadLabel(m, system)}
            <span className="visually-hidden">{fmt(m.common.projectSuffix, { project: name })}</span>
        </a>
    );
}

function fileChipText(m: Messages, locale: Locale, file: ProjectFile, size: number): string {
    const sizeText = formatSize(locale, size);
    if (file.system === null) return fmt(m.downloads.chipFileNoArch, { type: file.type, size: sizeText });
    const arch = file.system === "arm" ? m.downloads.archArm64 : m.downloads.arch64;
    return fmt(m.downloads.chipFile, { type: file.type, arch, size: sizeText });
}

/** The chip for the file the button downloads, and its checksum control (6.15, 7.2). */
function FileChips({ view, file }: { view: ProjectView; file: ProjectFile }) {
    const { m, locale } = useSite();
    if (view.kind === "loading") return <Placeholder />;
    const info = releaseFile(view, file);
    if (!info) return null;
    return (
        <>
            <span className="chip">{fileChipText(m, locale, file, info.size)}</span>
            {info.sha256 ? <Checksum file={file.saveAs ?? file.name} hash={info.sha256} system={file.system} /> : null}
        </>
    );
}

function SystemChips({ project }: { project: Project }) {
    const { m } = useSite();
    return projectSystems(project).map((s) => (
        <span className="chip" key={s}>
            <Icon name={s === "windows" ? "windows-logo" : "linux-logo"} />
            {s === "windows" ? m.downloads.systemWindows : m.downloads.systemLinux}
        </span>
    ));
}

function VersionChip({ view }: { view: ProjectView }) {
    const { m } = useSite();
    if (view.kind === "loading") return <Placeholder />;
    if (view.kind !== "ok") return null;
    return (
        <span className="chip">
            <span>{rich(m.downloads.chipVersion, { version: <span translate="no">{view.release.version}</span> })}</span>
        </span>
    );
}

/** 6.17 "All files": every file, whatever the switch says. */
function FileTable({ project, view }: { project: Project; view: ProjectView }) {
    const { m, locale } = useSite();
    return (
        <details className="assets">
            <summary>
                {m.downloads.allFiles}
                <Icon name="caret-down" />
            </summary>
            <table role="table">
                <thead role="rowgroup">
                    <tr role="row">
                        <th role="columnheader" scope="col">{m.downloads.colFile}</th>
                        <th role="columnheader" scope="col">{m.downloads.colSystem}</th>
                        <th role="columnheader" scope="col">{m.downloads.colSize}</th>
                        <th role="columnheader" scope="col">{m.downloads.colChecksum}</th>
                    </tr>
                </thead>
                <tbody role="rowgroup">
                    {project.files.map((file) => {
                        const info = releaseFile(view, file);
                        return (
                            <tr role="row" key={file.name}>
                                <td role="cell">
                                    <a href={downloadUrl(project, file, view)} translate="no">
                                        {file.saveAs ?? file.name}
                                    </a>
                                </td>
                                <td role="cell">{systemRow(m, file)}</td>
                                <td role="cell">
                                    {view.kind === "loading" ? <Placeholder /> : info ? formatSize(locale, info.size) : null}
                                </td>
                                <td role="cell">
                                    {info?.sha256 ? (
                                        <Checksum file={file.saveAs ?? file.name} hash={info.sha256} system={file.system} />
                                    ) : null}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </details>
    );
}

/** 6.15 Featured download panel: the installer. */
function Featured() {
    const { m, locale, system, releases } = useSite();
    const project = projects.installer;
    const view = projectView(project, releases);
    const file = fileFor(project, system);
    const t = m.projects.installer;
    return (
        <article className="featured" id="installer" aria-labelledby="dl-installer">
            <div className="featured__head">
                <h2 id="dl-installer">{t.name}</h2>
                <RecommendedBadge m={m} />
                {isPrerelease(project, view) ? <PrereleaseBadge m={m} /> : null}
            </div>
            <p>{t.description}</p>
            {view.kind === "failed" ? (
                <p className="small muted">{m.downloads.failed}</p>
            ) : (
                <div className="chips">
                    <VersionChip view={view} />
                    {view.kind === "loading" ? <Placeholder /> : null}
                    {view.kind === "ok" ? (
                        <span className="chip">
                            {fmt(m.downloads.chipReleased, { date: formatDate(locale, view.release.publishedAt) })}
                        </span>
                    ) : null}
                    <SystemChips project={project} />
                </div>
            )}
            <div className="btn-row">
                {view.kind === "unreleased" ? (
                    <p className="muted">{m.downloads.noRelease}</p>
                ) : (
                    <DownloadButton project={project} view={view} primary />
                )}
                <SourceLink project={project} m={m} />
                {view.kind !== "unreleased" ? (
                    <a className="source" href={notesUrl(project, view)}>
                        {m.downloads.releaseNotes}
                    </a>
                ) : null}
            </div>
            {file && (view.kind === "loading" || view.kind === "ok") ? (
                <div className="chips">
                    <FileChips view={view} file={file} />
                </div>
            ) : null}
            {view.kind !== "unreleased" ? <FileTable project={project} view={view} /> : null}
        </article>
    );
}

/** 6.14 Project row. */
function ProjectRow({ project }: { project: Project }) {
    const { m, releases } = useSite();
    const view = projectView(project, releases);
    const t = m.projects[project.id];
    const universal = isUniversal(project);
    const file = project.files[0];
    return (
        <li className="project" id={project.id}>
            <Icon name={project.icon} className="project__icon" />
            <div className="project__body">
                <div className="project__title">
                    <h3>{t.name}</h3>
                    {isPrerelease(project, view) ? <PrereleaseBadge m={m} /> : null}
                </div>
                <p className="muted">{t.description}</p>
                {view.kind === "failed" ? (
                    <p className="small muted">{m.downloads.failed}</p>
                ) : (
                    <div className="chips">
                        <VersionChip view={view} />
                        {universal && file ? (
                            view.kind !== "unreleased" ? <FileChips view={view} file={file} /> : null
                        ) : (
                            <SystemChips project={project} />
                        )}
                    </div>
                )}
                {project.files.length > 1 && view.kind !== "unreleased" ? <FileTable project={project} view={view} /> : null}
            </div>
            <div className="project__actions">
                {view.kind === "unreleased" ? (
                    <p className="muted">{m.downloads.noRelease}</p>
                ) : (
                    <DownloadButton project={project} view={view} />
                )}
                <SourceLink project={project} m={m} />
            </div>
        </li>
    );
}

/** Everything on the downloads page below the title band (7.2). */
export function DownloadsBody() {
    const { m } = useSite();
    const d = m.downloads;
    return (
        <div className="section">
            <div className="container stack">
                <SystemSwitch />
                <Featured />

                <section aria-labelledby="individual-h">
                    <div className="section__head">
                        <h2 id="individual-h">{d.individualHeading}</h2>
                        <p className="muted">{d.individualText}</p>
                    </div>
                    <ul className="projects" role="list">
                        {downloadsOrder.map((id) => (
                            <ProjectRow key={id} project={projects[id]} />
                        ))}
                    </ul>
                </section>
            </div>
        </div>
    );
}
