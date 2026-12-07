import { Elysia } from "elysia";
import { projects } from "@openshen/projects";
import type { GitHubClient } from "./github";
import { linkUrl, type GitLabClient } from "./gitlab";
import { hashesFromChecksumAssets, publishedTime, resolveFiles, versionFromTag } from "./releases";

export type StreamId = "bin" | "client" | "compass" | "resources";
export const streamIds: StreamId[] = ["bin", "client", "compass", "resources"];

type Source = { github: { owner: string; repo: string } } | { gitlab: string };

interface Stream {
    source: Source;
    /** Release asset name by platform or edition. */
    assets: Record<string, string>;
}

/** Resources has no platform or edition; its one asset sits under this key. */
const ANY = "any";

export const streams: Record<StreamId, Stream> = {
    bin: {
        source: { github: projects.server.releases },
        assets: {
            "windows-x86": "open-shen-bin-windows-x86.exe",
            "linux-x86": "open-shen-bin-linux-x86",
            "linux-arm64": "open-shen-bin-linux-arm64",
        },
    },
    client: {
        source: { gitlab: "ys4e/open-shen-client" },
        assets: {
            offline: "open-shen-client-offline.dll",
            patch: "open-shen-client-patch.dll",
        },
    },
    compass: {
        source: { github: projects.launcher.releases },
        assets: {
            "windows-x86": "ys-compass-windows-x86.exe",
            "linux-x86": "ys-compass-linux-x86",
        },
    },
    resources: {
        source: { gitlab: "ys4e/open-shen-resources" },
        assets: { [ANY]: "resources.zip" },
    },
};

export interface AutopatchFile {
    url: string;
    /** Bytes, or 0 when the host does not say. */
    size: number;
    sha256: string | null;
}

export interface AutopatchRelease {
    version: string;
    prerelease: boolean;
    released: string;
    /** By asset name; only the stream's assets that the release carries. */
    files: Record<string, AutopatchFile>;
}

export interface ManifestEntry {
    version: string;
    sha256: string;
    size: number;
    released: string;
}

export interface Manifest {
    schema: 1;
    latest: string;
    versions: ManifestEntry[];
}

const VERSION = /^[0-9A-Za-z][0-9A-Za-z.+-]*$/;

function isVersion(v: string): boolean {
    return VERSION.test(v) && v !== "latest";
}

/** A `-` before any `+` build suffix marks a semver pre-release (`1.0.0-rc.1`). */
function looksPrerelease(version: string): boolean {
    return version.split("+")[0]!.includes("-");
}

export interface Clients {
    github: GitHubClient;
    gitlab: GitLabClient;
}

/** A stream's releases from GitHub or GitLab, newest first. Nothing is kept beyond the caller's cache. */
export async function loadStream(clients: Clients, stream: Stream): Promise<AutopatchRelease[]> {
    const names = Object.values(stream.assets);
    const out =
        "github" in stream.source
            ? await loadGitHub(clients.github, stream.source.github, names)
            : await loadGitLab(clients.gitlab, stream.source.gitlab, names);
    const seen = new Set<string>();
    return out
        .filter((r) => isVersion(r.version))
        .sort((a, b) => versionOrder(b.version, a.version) || Date.parse(b.released) - Date.parse(a.released))
        .filter((r) => !seen.has(r.version) && seen.add(r.version));
}

// Bun.semver.order throws on anything it cannot parse, like "abc".
function versionOrder(a: string, b: string): number {
    try {
        return Bun.semver.order(a, b);
    } catch {
        return 0;
    }
}

async function loadGitHub(
    github: GitHubClient,
    repo: { owner: string; repo: string },
    names: string[],
): Promise<AutopatchRelease[]> {
    const list = (await github.listReleases(repo.owner, repo.repo)).filter((r) => !r.draft);
    return Promise.all(
        list.map(async (r) => {
            const version = versionFromTag(r.tag_name);
            return {
                version,
                prerelease: r.prerelease || looksPrerelease(version),
                released: new Date(publishedTime(r)).toISOString(),
                files: await resolveFiles(github, r, names),
            };
        }),
    );
}

async function loadGitLab(gitlab: GitLabClient, path: string, names: string[]): Promise<AutopatchRelease[]> {
    const list = (await gitlab.listReleases(path)).filter((r) => !r.upcoming_release);
    return Promise.all(
        list.map(async (r) => {
            const version = versionFromTag(r.tag_name);
            const links = r.assets.links.filter((l) => names.includes(l.name));
            const hashes = links.length
                ? await hashesFromChecksumAssets(
                      r.assets.links,
                      (l) => gitlab.downloadText(linkUrl(l)),
                      links.map((l) => l.name),
                      `${path} ${r.tag_name}`,
                  )
                : new Map<string, string>();
            const files: Record<string, AutopatchFile> = {};
            await Promise.all(
                links.map(async (l) => {
                    const url = linkUrl(l);
                    const sha256 = hashes.get(l.name) ?? null;
                    // Unhashed files never reach a manifest, so skip the size probe.
                    const size = sha256
                        ? await gitlab.sizeOf(url).catch((error: unknown) => {
                              console.warn(`[autopatch] no size for ${url}:`, error);
                              return null;
                          })
                        : null;
                    files[l.name] = { url, size: size ?? 0, sha256 };
                }),
            );
            return {
                version,
                prerelease: looksPrerelease(version),
                released: new Date(r.released_at ?? r.created_at).toISOString(),
                files,
            };
        }),
    );
}

/** Versions that carry `asset` with a published hash and a known size. Null if there are none. */
export function buildManifest(releases: AutopatchRelease[], asset: string): Manifest | null {
    const usable = releases.flatMap((r) => {
        const f = r.files[asset];
        return f?.sha256 && f.size > 0 ? [{ r, f: { ...f, sha256: f.sha256 } }] : [];
    });
    const first = usable[0];
    if (!first) return null;
    const latest = (usable.find((u) => !u.r.prerelease) ?? first).r.version;
    return {
        schema: 1,
        latest,
        versions: usable.map(({ r, f }) => ({
            version: r.version,
            sha256: f.sha256,
            size: f.size,
            released: r.released,
        })),
    };
}

type SetLike = { status?: number | string; headers: Record<string, string | number> };

const SHORT = "public, max-age=300";
const IMMUTABLE = "public, max-age=31536000, immutable";

function fail(set: SetLike, status: number, message: string) {
    set.status = status;
    set.headers["cache-control"] = "no-store";
    return message;
}

function assetFor(id: StreamId, key: string | undefined): string | undefined {
    const assets = streams[id].assets;
    return key !== undefined && Object.hasOwn(assets, key) ? assets[key] : undefined;
}

export function autopatchRoutes(getStream: (id: StreamId) => Promise<AutopatchRelease[]>) {
    async function releasesOf(id: StreamId) {
        try {
            return await getStream(id);
        } catch (error) {
            console.error(`[autopatch] ${id}: no data to serve:`, error);
            return null;
        }
    }

    async function manifest(id: StreamId, key: string | undefined, set: SetLike) {
        const asset = assetFor(id, key);
        if (!asset) return fail(set, 404, "Unknown platform.");
        const releases = await releasesOf(id);
        if (!releases) return fail(set, 502, "Upstream unavailable.");
        const m = buildManifest(releases, asset);
        if (!m) return fail(set, 404, "No release yet.");
        set.headers["cache-control"] = SHORT;
        return m;
    }

    async function download(id: StreamId, key: string | undefined, version: string, set: SetLike) {
        const asset = assetFor(id, key);
        if (!asset) return fail(set, 404, "Unknown platform.");
        const releases = await releasesOf(id);
        if (!releases) return fail(set, 502, "Upstream unavailable.");
        const isLatest = version === "latest";
        // Latest follows the manifest so its bytes match the manifest's hash.
        const wanted = isLatest ? buildManifest(releases, asset)?.latest : version;
        const file = releases.find((r) => r.version === wanted)?.files[asset];
        if (!file) return fail(set, 404, "Unknown version.");
        set.status = 302;
        set.headers.location = file.url;
        set.headers["cache-control"] = isLatest ? SHORT : IMMUTABLE;
        return "";
    }

    const badEdition = (set: SetLike) => fail(set, 400, "Missing or bad edition.");

    return new Elysia({ prefix: "/autopatch" })
        .get("/manifest/bin/:platform", ({ params, set }) => manifest("bin", params.platform, set))
        .get("/manifest/compass/:platform", ({ params, set }) => manifest("compass", params.platform, set))
        .get("/manifest/resources", ({ set }) => manifest("resources", ANY, set))
        .get("/manifest/client", ({ query, set }) =>
            assetFor("client", query.edition) ? manifest("client", query.edition, set) : badEdition(set),
        )
        .get("/bin/:platform/:version", ({ params, set }) => download("bin", params.platform, params.version, set))
        .get("/compass/:platform/:version", ({ params, set }) =>
            download("compass", params.platform, params.version, set),
        )
        .get("/resources/:version", ({ params, set }) => download("resources", ANY, params.version, set))
        .get("/client/:version", ({ params, query, set }) =>
            assetFor("client", query.edition)
                ? download("client", query.edition, params.version, set)
                : badEdition(set),
        );
}
