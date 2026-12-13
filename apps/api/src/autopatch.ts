import { Elysia } from "elysia";
import { projects, type ReleaseFile, type ReleaseSource } from "@openshen/projects";
import { listReleases, looksPrerelease, versionFromTag, type Clients } from "./releases";

export type StreamId = "bin" | "client" | "compass" | "resources" | "gm";
export const streamIds: StreamId[] = ["bin", "client", "compass", "resources", "gm"];

interface Stream {
    source: ReleaseSource;
    /** Release asset name by platform or edition. */
    assets: Record<string, string>;
}

/** Resources and GM tools have no platform or edition; their one asset sits under this key. */
const ANY = "any";

export const streams: Record<StreamId, Stream> = {
    bin: {
        source: projects.server.releases,
        assets: {
            "windows-x86": "open-shen-bin-windows-x86.exe",
            "linux-x86": "open-shen-bin-linux-x86",
            "linux-arm64": "open-shen-bin-linux-arm64",
        },
    },
    client: {
        source: projects.client.releases,
        assets: {
            offline: "open-shen-client-offline.dll",
            patch: "open-shen-client-patch.dll",
        },
    },
    compass: {
        source: projects.launcher.releases,
        assets: {
            "windows-x86": "ys-compass-windows-x86.exe",
            "linux-x86": "ys-compass-linux-x86",
            "linux-x86-appimage": "ys-compass-linux-x86.AppImage",
        },
    },
    resources: {
        source: { gitlab: "ys4e/open-shen-resources" },
        assets: { [ANY]: "resources.zip" },
    },
    gm: {
        source: { gitlab: "ys4e/open-shen-tools" },
        assets: { [ANY]: "gm_overlay.dll" },
    },
};

export interface AutopatchRelease {
    version: string;
    prerelease: boolean;
    released: string;
    gameVersion?: string;
    /** By asset name; only the stream's assets that the release carries. */
    files: Record<string, ReleaseFile>;
}

export interface ManifestEntry {
    version: string;
    sha256: string;
    size: number;
    released: string;
    game_version?: string;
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

/** The `Game version: 6.2.0` line of a release's notes, if it has one. */
function gameVersionFrom(notes: string | undefined): string | undefined {
    return /^[ \t]*game version:[ \t]*([0-9][0-9A-Za-z.+-]*)[ \t]*$/im.exec(notes ?? "")?.[1];
}

/** A stream's releases from GitHub or GitLab, newest first. Nothing is kept beyond the caller's cache. */
export async function loadStream(clients: Clients, stream: Stream): Promise<AutopatchRelease[]> {
    const list = await listReleases(clients, stream.source, Object.values(stream.assets));
    const out = await Promise.all(
        list.map(async (r): Promise<AutopatchRelease> => {
            const version = versionFromTag(r.tag);
            return {
                version,
                prerelease: r.prerelease || looksPrerelease(version),
                released: new Date(r.published).toISOString(),
                gameVersion: gameVersionFrom(r.notes),
                files: await r.files(),
            };
        }),
    );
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
            ...(r.gameVersion && { game_version: r.gameVersion }),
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
        .get("/manifest/gm", ({ set }) => manifest("gm", ANY, set))
        .get("/manifest/client", ({ query, set }) =>
            assetFor("client", query.edition) ? manifest("client", query.edition, set) : badEdition(set),
        )
        .get("/bin/:platform/:version", ({ params, set }) => download("bin", params.platform, params.version, set))
        .get("/compass/:platform/:version", ({ params, set }) =>
            download("compass", params.platform, params.version, set),
        )
        .get("/resources/:version", ({ params, set }) => download("resources", ANY, params.version, set))
        .get("/gm/:version", ({ params, set }) => download("gm", ANY, params.version, set))
        .get("/client/:version", ({ params, query, set }) =>
            assetFor("client", query.edition)
                ? download("client", query.edition, params.version, set)
                : badEdition(set),
        );
}
