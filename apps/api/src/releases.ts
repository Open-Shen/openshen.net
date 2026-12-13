import {
    projectIds,
    projects as defaultProjects,
    type Project,
    type ProjectId,
    type ProjectRelease,
    type ProjectReleaseResult,
    type RecentRelease,
    type ReleaseFile,
    type ReleasesResponse,
    type ReleaseSource,
} from "@openshen/projects";
import type { GitHubAsset, GitHubClient, GitHubRelease } from "./github";
import { linkUrl, type GitLabClient, type GitLabRelease } from "./gitlab";

export interface Clients {
    github: GitHubClient;
    gitlab: GitLabClient;
}

const HEX64 = /^[0-9a-f]{64}$/;

/** Only a plain 4xx means the file isn't there; a 429, 5xx or dropped request fails the whole load. */
function rethrowIfTransient(error: unknown) {
    const status = (error as { status?: unknown }).status;
    if (typeof status !== "number" || status === 429 || status >= 500) throw error;
}
export const CHECKSUM_FILE = /^(?:sha256sums|sha256sum|checksums|checksums[-_.]sha256)(?:\.txt)?$/i;

/** "v1.2.3" → "1.2.3". Other tags are shown as they are. */
export function versionFromTag(tag: string): string {
    return tag.replace(/^v(?=\d)/i, "");
}

/** A `-` before any `+` build suffix marks a semver pre-release (`1.0.0-rc.1`). */
export function looksPrerelease(version: string): boolean {
    return version.split("+")[0]!.includes("-");
}

/**
 * Read a checksum file in `sha256sum` format (`<hash>  <file>` or `<hash> *<file>`) or BSD format
 * (`SHA256 (<file>) = <hash>`). Returns hashes by file name, lower case.
 */
export function parseChecksums(text: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const bsd = /^SHA256 \((.+)\) = ([0-9a-fA-F]{64})$/.exec(line);
        if (bsd?.[1] && bsd[2]) {
            out.set(bsd[1], bsd[2].toLowerCase());
            continue;
        }
        const gnu = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
        if (gnu?.[1] && gnu[2]) out.set(gnu[2].trim().replace(/^\.\//, ""), gnu[1].toLowerCase());
    }
    return out;
}

function digestHex(asset: GitHubAsset): string | null {
    const digest = asset.digest;
    if (!digest?.startsWith("sha256:")) return null;
    const hex = digest.slice("sha256:".length).toLowerCase();
    return HEX64.test(hex) ? hex : null;
}

export function publishedTime(release: GitHubRelease): number {
    return Date.parse(release.published_at ?? release.created_at);
}

/** A published release from either host, its files fetched only when asked for. */
export interface ListedRelease {
    tag: string;
    published: number;
    prerelease: boolean;
    url: string;
    notes?: string;
    files: () => Promise<Record<string, ReleaseFile>>;
}

/** The release the site shows for a project, following its configured status. */
export function pickRelease(project: Project, list: ListedRelease[]): ListedRelease | undefined {
    const published = [...list].sort((a, b) => b.published - a.published);
    if (project.status === "released") return published.find((r) => !r.prerelease);
    return published[0];
}

/** Published releases of a source; drafts and upcoming releases are left out. */
export async function listReleases(
    clients: Clients,
    source: ReleaseSource,
    names: string[],
): Promise<ListedRelease[]> {
    if ("github" in source) {
        const list = await clients.github.listReleases(source.github.owner, source.github.repo);
        return list
            .filter((r) => !r.draft)
            .map((r) => ({
                tag: r.tag_name,
                published: publishedTime(r),
                prerelease: r.prerelease,
                url: r.html_url,
                notes: r.body ?? "",
                files: () => resolveFiles(clients.github, r, names),
            }));
    }
    const list = await clients.gitlab.listReleases(source.gitlab);
    return list
        .filter((r) => !r.upcoming_release)
        .map((r) => ({
            tag: r.tag_name,
            published: Date.parse(r.released_at ?? r.created_at),
            prerelease: looksPrerelease(versionFromTag(r.tag_name)),
            url: r._links?.self ?? `https://gitlab.com/${source.gitlab}/-/releases/${encodeURIComponent(r.tag_name)}`,
            notes: r.description ?? "",
            files: () => resolveGitLabFiles(clients.gitlab, source.gitlab, r, names),
        }));
}

/** Hashes for `wanted` from a release's checksum file, or a `<file>.sha256` beside each file. */
export async function hashesFromChecksumAssets<A extends { name: string }>(
    assets: A[],
    download: (asset: A) => Promise<string>,
    wanted: string[],
    where: string,
): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    const sums = assets.find((a) => CHECKSUM_FILE.test(a.name));
    if (sums) {
        try {
            for (const [name, hash] of parseChecksums(await download(sums))) found.set(name, hash);
        } catch (error) {
            rethrowIfTransient(error);
            console.warn(`[releases] could not read ${sums.name} of ${where}:`, error);
        }
    }
    // One "<file>.sha256" per file, as some build tools publish.
    for (const name of wanted) {
        if (found.has(name)) continue;
        const single = assets.find((a) => a.name === `${name}.sha256`);
        if (!single) continue;
        try {
            const hex = (await download(single)).trim().split(/\s+/)[0]?.toLowerCase();
            if (hex && HEX64.test(hex)) found.set(name, hex);
        } catch (error) {
            rethrowIfTransient(error);
            console.warn(`[releases] could not read ${single.name}:`, error);
        }
    }
    return found;
}

/** The named files of a GitHub release that were uploaded, with their hashes where published. */
export async function resolveFiles(
    github: GitHubClient,
    release: GitHubRelease,
    names: string[],
): Promise<Record<string, ReleaseFile>> {
    const files: Record<string, ReleaseFile> = {};
    const missingHash: string[] = [];
    for (const name of names) {
        const asset = release.assets.find((a) => a.name === name && (a.state ?? "uploaded") === "uploaded");
        if (!asset) continue;
        const sha256 = digestHex(asset);
        if (!sha256) missingHash.push(name);
        files[name] = { name, size: asset.size, sha256, url: asset.browser_download_url };
    }
    if (missingHash.length > 0) {
        const hashes = await hashesFromChecksumAssets(
            release.assets,
            (a) => github.downloadText(a),
            missingHash,
            release.html_url,
        );
        for (const name of missingHash) {
            const entry = files[name];
            const hash = hashes.get(name);
            if (entry && hash) entry.sha256 = hash;
        }
    }
    return files;
}

/** The named links of a GitLab release, with hashes from its checksum links and probed sizes. */
export async function resolveGitLabFiles(
    gitlab: GitLabClient,
    path: string,
    release: GitLabRelease,
    names: string[],
): Promise<Record<string, ReleaseFile>> {
    const links = release.assets.links.filter((l) => names.includes(l.name));
    if (links.length === 0) return {};
    const hashes = await hashesFromChecksumAssets(
        release.assets.links,
        // Read through `url`, the API's package path, so GITLAB_TOKEN covers it.
        (l) => gitlab.downloadText(l.url),
        links.map((l) => l.name),
        `${path} ${release.tag_name}`,
    );
    const files: Record<string, ReleaseFile> = {};
    await Promise.all(
        links.map(async (l) => {
            const url = linkUrl(l);
            const size = await gitlab.sizeOf(l.url).catch((error: unknown) => {
                rethrowIfTransient(error);
                console.warn(`[releases] no size for ${l.url}:`, error);
                return null;
            });
            files[l.name] = { name: l.name, size: size ?? 0, sha256: hashes.get(l.name) ?? null, url };
        }),
    );
    return files;
}

async function toProjectRelease(release: ListedRelease): Promise<ProjectRelease> {
    return {
        version: versionFromTag(release.tag),
        tag: release.tag,
        publishedAt: new Date(release.published).toISOString(),
        prerelease: release.prerelease,
        url: release.url,
        files: await release.files(),
    };
}

export async function loadReleases(
    clients: Clients,
    config: Record<ProjectId, Project> = defaultProjects,
    now: () => Date = () => new Date(),
): Promise<ReleasesResponse> {
    const recentPool: RecentRelease[] = [];
    const entries = await Promise.all(
        projectIds.map(async (id): Promise<[ProjectId, ProjectReleaseResult]> => {
            const project = config[id];
            try {
                const names = project.files.map((f) => f.name);
                const list = await listReleases(clients, project.releases, names);
                for (const r of list) {
                    recentPool.push({
                        project: id,
                        version: versionFromTag(r.tag),
                        publishedAt: new Date(r.published).toISOString(),
                        url: r.url,
                        prerelease: r.prerelease,
                    });
                }
                const picked = pickRelease(project, list);
                if (!picked) return [id, { state: "none" }];
                return [id, { state: "ok", release: await toProjectRelease(picked) }];
            } catch (error) {
                console.warn(`[releases] ${id}: ${error instanceof Error ? error.message : String(error)}`);
                return [id, { state: "error" }];
            }
        }),
    );

    const results = Object.fromEntries(entries) as Record<ProjectId, ProjectReleaseResult>;
    const recent = recentPool
        .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
        .slice(0, 3);
    const partial = entries.some(([, r]) => r.state === "error");
    if (entries.every(([, r]) => r.state === "error")) {
        throw new Error("No project's releases could be loaded");
    }
    return { fetchedAt: now().toISOString(), projects: results, recent, partial };
}
