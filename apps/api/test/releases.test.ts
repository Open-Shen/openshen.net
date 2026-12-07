import { describe, expect, test } from "bun:test";
import { projects, type Project } from "@openshen/projects";
import { createApp } from "../src/app";
import { cachedLoader } from "../src/cache";
import { createGitHubClient, type GitHubRelease } from "../src/github";
import { loadReleases, parseChecksums, pickRelease, versionFromTag } from "../src/releases";

const H = (c: string) => c.repeat(64);

function release(partial: Partial<GitHubRelease> & { tag_name: string }): GitHubRelease {
    return {
        id: Math.floor(Math.random() * 1e9),
        name: null,
        draft: false,
        prerelease: false,
        published_at: "2026-12-02T10:00:00Z",
        created_at: "2026-12-02T09:00:00Z",
        html_url: `https://github.com/x/y/releases/tag/${partial.tag_name}`,
        assets: [],
        ...partial,
    };
}

/** A fake fetch that answers GitHub API and download URLs from a table. */
function fakeFetch(routes: Record<string, () => Response>) {
    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
        const route = Object.entries(routes).find(([prefix]) => url.startsWith(prefix));
        return route ? route[1]() : new Response("not found", { status: 404 });
    }) as typeof fetch;
    return { fn, calls };
}

const json = (body: unknown, init: ResponseInit = {}) =>
    new Response(JSON.stringify(body), { headers: { "content-type": "application/json" }, ...init });

describe("versionFromTag", () => {
    test("strips a leading v before a digit only", () => {
        expect(versionFromTag("v1.0.0")).toBe("1.0.0");
        expect(versionFromTag("1.2.3-beta.1")).toBe("1.2.3-beta.1");
        expect(versionFromTag("vintage")).toBe("vintage");
    });
});

describe("parseChecksums", () => {
    test("reads sha256sum and BSD formats", () => {
        const text = [
            `${H("A")}  openshen-server-linux-x64.tar.gz`,
            `${H("b")} *openshen-server-windows-x64.zip`,
            `SHA256 (openshen-server-linux-arm64.tar.gz) = ${H("c")}`,
            "# comment",
            "garbage line",
        ].join("\n");
        const sums = parseChecksums(text);
        expect(sums.get("openshen-server-linux-x64.tar.gz")).toBe(H("a"));
        expect(sums.get("openshen-server-windows-x64.zip")).toBe(H("b"));
        expect(sums.get("openshen-server-linux-arm64.tar.gz")).toBe(H("c"));
        expect(sums.size).toBe(3);
    });
});

describe("pickRelease", () => {
    const list = [
        release({ tag_name: "v2.0.0-rc.1", prerelease: true, published_at: "2026-12-05T00:00:00Z" }),
        release({ tag_name: "v1.9.0", published_at: "2026-11-01T00:00:00Z" }),
        release({ tag_name: "v3.0.0", draft: true, published_at: "2026-12-06T00:00:00Z" }),
    ];
    test("a released project skips pre-releases and drafts", () => {
        expect(pickRelease({ ...projects.server, status: "released" }, list)?.tag_name).toBe("v1.9.0");
    });
    test("a project on pre-releases takes the newest non-draft", () => {
        expect(pickRelease({ ...projects.launcher, status: "prerelease" }, list)?.tag_name).toBe("v2.0.0-rc.1");
    });
});

describe("loadReleases", () => {
    const api = "https://api.test";
    const serverRelease = release({
        tag_name: "v1.0.0",
        html_url: "https://github.com/openshen/server/releases/tag/v1.0.0",
        assets: [
            {
                id: 1,
                name: "openshen-server-windows-x64.zip",
                size: 41_000_000,
                digest: `sha256:${H("1")}`,
                browser_download_url: "https://dl.test/server-win.zip",
            },
            {
                id: 2,
                name: "openshen-server-linux-x64.tar.gz",
                size: 39_000_000,
                digest: null,
                browser_download_url: "https://dl.test/server-linux.tar.gz",
            },
            {
                id: 3,
                name: "SHA256SUMS",
                size: 300,
                browser_download_url: "https://dl.test/SHA256SUMS",
            },
        ],
    });

    const releasesUrl = (p: Project) => `${api}/repos/${p.releases.owner}/${p.releases.repo}/releases`;

    function setup() {
        return fakeFetch({
            [releasesUrl(projects.server)]: () => json([serverRelease]),
            [releasesUrl(projects.installer)]: () => json([]),
            [releasesUrl(projects.client)]: () => new Response("boom", { status: 500 }),
            [releasesUrl(projects.launcher)]: () =>
                json([release({ tag_name: "v0.9.2", prerelease: true, published_at: "2026-11-18T00:00:00Z" })]),
            "https://dl.test/SHA256SUMS": () => new Response(`${H("2")}  openshen-server-linux-x64.tar.gz\n`),
        });
    }

    test("normalises releases, hashes and per-project failures", async () => {
        const { fn } = setup();
        const github = createGitHubClient({ apiUrl: api, timeoutMs: 1000, fetch: fn });
        const data = await loadReleases(github, projects, () => new Date("2026-12-06T00:00:00Z"));

        expect(data.fetchedAt).toBe("2026-12-06T00:00:00.000Z");
        expect(data.partial).toBe(true);
        expect(data.projects.installer).toEqual({ state: "none" });
        expect(data.projects.client).toEqual({ state: "error" });

        const server = data.projects.server;
        if (server.state !== "ok") throw new Error("server should load");
        expect(server.release.version).toBe("1.0.0");
        expect(server.release.files["openshen-server-windows-x64.zip"]?.sha256).toBe(H("1"));
        // Taken from the SHA256SUMS asset, because the asset itself has no digest.
        expect(server.release.files["openshen-server-linux-x64.tar.gz"]?.sha256).toBe(H("2"));
        // Not published on this release: left out, the site falls back to the config.
        expect(server.release.files["openshen-server-linux-arm64.tar.gz"]).toBeUndefined();

        const launcher = data.projects.launcher;
        expect(launcher.state === "ok" && launcher.release.prerelease).toBe(true);
        expect(data.recent.map((r) => `${r.project} ${r.version}`)).toEqual(["server 1.0.0", "launcher 0.9.2"]);
    });

    test("throws when every project fails", async () => {
        const { fn } = fakeFetch({});
        const github = createGitHubClient({ apiUrl: api, timeoutMs: 1000, fetch: fn });
        await expect(loadReleases(github)).rejects.toThrow();
    });

    test("sends the token and reuses ETags", async () => {
        let n = 0;
        const { fn, calls } = fakeFetch({
            [`${api}/repos/a/b/releases`]: () =>
                n++ === 0 ? json([], { headers: { etag: '"abc"' } }) : new Response(null, { status: 304 }),
        });
        const github = createGitHubClient({ apiUrl: api, timeoutMs: 1000, fetch: fn, token: "t0k" });
        expect(await github.listReleases("a", "b")).toEqual([]);
        expect(await github.listReleases("a", "b")).toEqual([]);
        expect(calls[0]?.headers.Authorization).toBe("Bearer t0k");
        expect(calls[1]?.headers["If-None-Match"]).toBe('"abc"');
    });
});

describe("cachedLoader", () => {
    test("serves fresh values, reloads once when stale and keeps the last good value", async () => {
        let clock = 0;
        let loads = 0;
        let fail = false;
        const cache = cachedLoader(
            async () => {
                loads++;
                if (fail) throw new Error("down");
                return loads;
            },
            { ttlMs: 100, now: () => clock },
        );
        expect(await cache.get()).toBe(1);
        expect(await cache.get()).toBe(1);
        clock = 200;
        const [a, b] = await Promise.all([cache.get(), cache.get()]);
        expect([a, b]).toEqual([2, 2]);
        expect(loads).toBe(2);
        clock = 400;
        fail = true;
        expect(await cache.get()).toBe(2);
    });

    test("with staleWhileRevalidate, serves the stale value while reloading", async () => {
        let clock = 0;
        let loads = 0;
        let release = () => {};
        const cache = cachedLoader(
            async () => {
                loads++;
                if (loads > 1) await new Promise<void>((resolve) => (release = resolve));
                return loads;
            },
            { ttlMs: 100, staleWhileRevalidate: true, now: () => clock },
        );
        expect(await cache.get()).toBe(1);
        clock = 200;
        expect(await cache.get()).toBe(1);
        expect(loads).toBe(2);
        release();
        await Bun.sleep(0);
        expect(await cache.get()).toBe(2);
    });

    test("throws when there is no value yet", async () => {
        const cache = cachedLoader(() => Promise.reject(new Error("down")), { ttlMs: 100 });
        await expect(cache.get()).rejects.toThrow("down");
    });
});

describe("app", () => {
    const sample = {
        fetchedAt: "2026-12-06T00:00:00.000Z",
        projects: {
            installer: { state: "none" },
            server: { state: "none" },
            client: { state: "none" },
            launcher: { state: "none" },
        },
        recent: [],
        partial: false,
    } as const;

    test("GET /api/releases answers JSON with cache headers", async () => {
        const app = createApp({ getReleases: async () => structuredClone(sample) as never, getStream: async () => [], version: "0.1.0" });
        const res = await app.handle(new Request("http://localhost/api/releases"));
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toContain("max-age=120");
        expect(await res.json()).toEqual(sample);
    });

    test("GET /api/releases answers 502 when there is no data", async () => {
        const app = createApp({ getReleases: () => Promise.reject(new Error("x")), getStream: async () => [], version: "0.1.0" });
        const res = await app.handle(new Request("http://localhost/api/releases"));
        expect(res.status).toBe(502);
        expect(res.headers.get("cache-control")).toBe("no-store");
    });

    test("GET /api/health and unknown paths", async () => {
        const app = createApp({ getReleases: async () => sample as never, getStream: async () => [], version: "0.1.0" });
        const health = await app.handle(new Request("http://localhost/api/health"));
        expect(await health.json()).toEqual({ status: "ok", version: "0.1.0" });
        const missing = await app.handle(new Request("http://localhost/api/nope"));
        expect(missing.status).toBe(404);
    });
});
