/**
 * The four Open Shen projects, their files and where they live.
 *
 * This is the one place to change repositories, file names, release status or community links.
 * The site and the release API both read it. File names carry no version number, so download
 * links work before release details load (design plan, section 1.2 and 7.2).
 *
 * MAINTAINERS: the repository owners, the GitLab paths and the Discord invite below are
 * placeholders until the real ones are confirmed. Release status is known in advance, like the
 * file names: set `status` when a project's first release or first stable release ships.
 */

export type SystemId = "windows" | "linux" | "arm";
export type ProjectId = "installer" | "server" | "client" | "launcher";
export type SourceHost = "github" | "gitlab";
export type IconName =
    | "package"
    | "hard-drives"
    | "puzzle-piece"
    | "rocket-launch";

/**
 * - `released`: the latest release is a normal release; GitHub's `latest` address finds it.
 * - `prerelease`: the latest release is a pre-release; GitHub's `latest` address skips it.
 * - `unreleased`: no release yet; the Download button is replaced by text.
 */
export type ReleaseStatus = "released" | "prerelease" | "unreleased";

export interface ProjectFile {
    /** File name as published on the GitHub release, without a version number. */
    name: string;
    /** The system this file is for, or null for a file that works everywhere (the client DLL). */
    system: SystemId | null;
    /** Short file type shown in chips: "EXE", "AppImage", "ZIP", "TAR.GZ", "DLL". */
    type: string;
}

export interface Project {
    id: ProjectId;
    icon: IconName;
    /** Where the source code lives. The Source link's logo and label come from this. */
    sourceHost: SourceHost;
    sourceUrl: string;
    /** Where releases are published. Releases are always on GitHub. */
    releases: { owner: string; repo: string };
    status: ReleaseStatus;
    files: ProjectFile[];
}

const GITHUB_ORG = "openshen";
const GITLAB_GROUP = "ys4e";

export const projects: Record<ProjectId, Project> = {
    installer: {
        id: "installer",
        icon: "package",
        sourceHost: "github",
        sourceUrl: `https://github.com/${GITHUB_ORG}/installer`,
        releases: { owner: GITHUB_ORG, repo: "installer" },
        status: "released",
        files: [
            { name: "openshen-installer-windows-x64.exe", system: "windows", type: "EXE" },
            { name: "openshen-installer-linux-x64.AppImage", system: "linux", type: "AppImage" },
        ],
    },
    server: {
        id: "server",
        icon: "hard-drives",
        sourceHost: "github",
        sourceUrl: "https://github.com/KingRainbow44/Open-Shen",
        releases: { owner: "KingRainbow44", repo: "Open-Shen" },
        status: "prerelease",
        files: [
            { name: "openshen-server-windows-x64.zip", system: "windows", type: "ZIP" },
            { name: "openshen-server-linux-x64.tar.gz", system: "linux", type: "TAR.GZ" },
            { name: "openshen-server-linux-arm64.tar.gz", system: "arm", type: "TAR.GZ" },
        ],
    },
    client: {
        id: "client",
        icon: "puzzle-piece",
        sourceHost: "gitlab",
        sourceUrl: `https://gitlab.com/${GITLAB_GROUP}/open-shen-client`,
        releases: { owner: GITHUB_ORG, repo: "client" },
        status: "released",
        files: [{ name: "openshen-client.dll", system: null, type: "DLL" }],
    },
    launcher: {
        id: "launcher",
        icon: "rocket-launch",
        sourceHost: "github",
        sourceUrl: "https://github.com/ys4e/ys-compass",
        releases: { owner: "ys4e", repo: "ys-compass" },
        status: "unreleased",
        files: [
            { name: "openshen-launcher-windows-x64.exe", system: "windows", type: "EXE" },
            { name: "openshen-launcher-linux-x64.AppImage", system: "linux", type: "AppImage" },
        ],
    },
};

/** Order of the bundle's part tiles on the home page (section 6.12). */
export const bundleOrder: ProjectId[] = ["launcher", "client", "server"];
/** Order of the project rows on the downloads page (section 7.2). */
export const downloadsOrder: ProjectId[] = ["server", "client", "launcher"];
export const projectIds: ProjectId[] = ["installer", "server", "client", "launcher"];
export const systems: SystemId[] = ["windows", "linux", "arm"];

const github = (p: Project) => `https://github.com/${p.releases.owner}/${p.releases.repo}`;

export const links = {
    /** The header's, hero's and footer's "Source code" links point at the server (section 1.2). */
    sourceCode: projects.server.sourceUrl,
    releaseNotes: `${github(projects.server)}/releases`,
    discord: "https://discord.gg/sJ7VatCYvZ",
    contributing: `${projects.server.sourceUrl}/blob/main/CONTRIBUTING.md`,
    codeOfConduct: `${projects.server.sourceUrl}/blob/main/CODE_OF_CONDUCT.md`,
} as const;

export function releasesPageUrl(project: Project): string {
    return `${github(project)}/releases`;
}

/** The latest stable release's page, or the release list for a project on pre-releases. */
export function releaseNotesUrl(project: Project): string {
    return project.status === "released"
        ? `${github(project)}/releases/latest`
        : releasesPageUrl(project);
}

/**
 * A download address that works before release details load. GitHub's `latest` address skips
 * pre-releases, so a project on pre-releases links to its release list instead (section 7.2).
 */
export function fallbackDownloadUrl(project: Project, file: ProjectFile): string {
    return project.status === "released"
        ? `${github(project)}/releases/latest/download/${encodeURIComponent(file.name)}`
        : releasesPageUrl(project);
}

/** The file a system-specific button downloads. A file with no system serves every system. */
export function fileFor(project: Project, system: SystemId): ProjectFile | undefined {
    return (
        project.files.find((f) => f.system === system) ?? project.files.find((f) => f.system === null)
    );
}

/** A project with a single file for every system (the client): its button never names a system. */
export function isUniversal(project: Project): boolean {
    return project.files.length === 1 && project.files[0]?.system === null;
}

/** Systems the project ships for, in display order. "Linux on ARM" is shown as "Linux". */
export function projectSystems(project: Project): Array<"windows" | "linux"> {
    const out: Array<"windows" | "linux"> = [];
    if (project.files.some((f) => f.system === "windows" || f.system === null)) out.push("windows");
    if (project.files.some((f) => f.system === "linux" || f.system === "arm")) out.push("linux");
    return out;
}

/* ---------------------------------------------------------------------------------------------
 * Release API response (GET /api/releases). Produced by apps/api, read by apps/web.
 * ------------------------------------------------------------------------------------------- */

export interface ReleaseFile {
    name: string;
    /** Bytes. */
    size: number;
    /** Lower-case hex SHA-256, or null when the release publishes none. */
    sha256: string | null;
    url: string;
}

export interface ProjectRelease {
    version: string;
    tag: string;
    publishedAt: string;
    prerelease: boolean;
    /** The release's page on GitHub (its notes). */
    url: string;
    /** Files listed in the project config that were found on the release, by file name. */
    files: Record<string, ReleaseFile>;
}

export type ProjectReleaseResult =
    | { state: "ok"; release: ProjectRelease }
    | { state: "none" }
    | { state: "error" };

export interface RecentRelease {
    project: ProjectId;
    version: string;
    publishedAt: string;
    url: string;
    prerelease: boolean;
}

export interface ReleasesResponse {
    /** ISO time the data was fetched from GitHub. */
    fetchedAt: string;
    projects: Record<ProjectId, ProjectReleaseResult>;
    /** The most recent releases across all projects, newest first, at most three. */
    recent: RecentRelease[];
    /** True if any project could not be fetched; `recent` may then be incomplete. */
    partial: boolean;
}
