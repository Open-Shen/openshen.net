import {
    fallbackDownloadUrl,
    releaseNotesUrl,
    renamedDownloadUrl,
    type Project,
    type ProjectFile,
    type ProjectRelease,
    type ReleaseFile,
    type ReleasesResponse,
} from "@openshen/projects";

export type ReleasesState =
    | { state: "loading" }
    | { state: "loaded"; data: ReleasesResponse }
    | { state: "failed" };

/**
 * What a project shows, combining what is known in advance (the config) with release details.
 * - `unreleased`: no Download button, "No release yet" (section 7.2).
 * - `loading`: placeholder bars; buttons already work.
 * - `failed`: one muted line; buttons keep their fallback links.
 * - `ok`: everything.
 */
export type ProjectView =
    | { kind: "unreleased" }
    | { kind: "loading" }
    | { kind: "failed" }
    | { kind: "ok"; release: ProjectRelease };

export function projectView(project: Project, releases: ReleasesState): ProjectView {
    if (project.status === "unreleased") return { kind: "unreleased" };
    if (releases.state === "loading") return { kind: "loading" };
    if (releases.state === "failed") return { kind: "failed" };
    const result = releases.data.projects[project.id];
    return result?.state === "ok" ? { kind: "ok", release: result.release } : { kind: "failed" };
}

export function releaseFile(view: ProjectView, file: ProjectFile): ReleaseFile | undefined {
    return view.kind === "ok" ? view.release.files[file.name] : undefined;
}

export function downloadUrl(project: Project, file: ProjectFile, view: ProjectView): string {
    return renamedDownloadUrl(project, file) ?? releaseFile(view, file)?.url ?? fallbackDownloadUrl(project, file);
}

export function notesUrl(project: Project, view: ProjectView): string {
    return view.kind === "ok" ? view.release.url : releaseNotesUrl(project);
}

/** Loose check that an answer is a release API response, so a proxy error page counts as a failure. */
export function isReleasesResponse(value: unknown): value is ReleasesResponse {
    if (typeof value !== "object" || value === null) return false;
    const v = value as Partial<ReleasesResponse>;
    return typeof v.projects === "object" && v.projects !== null && Array.isArray(v.recent);
}
