import { describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { buildManifest, loadStream, streams, type AutopatchRelease } from "../src/autopatch";
import { createGitHubClient, type GitHubRelease } from "../src/github";
import { createGitLabClient, type GitLabRelease } from "../src/gitlab";

const H = (c: string) => c.repeat(64);

function fakeFetch(routes: Record<string, (init?: RequestInit) => Response>) {
    return (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const route = Object.entries(routes).find(([prefix]) => url.startsWith(prefix));
        return route ? route[1](init) : new Response("not found", { status: 404 });
    }) as typeof fetch;
}

const json = (body: unknown) => Response.json(body);

function ghRelease(tag: string, date: string, extra: Partial<GitHubRelease> = {}): GitHubRelease {
    return {
        id: Math.floor(Math.random() * 1e9),
        tag_name: tag,
        name: null,
        draft: false,
        prerelease: false,
        published_at: date,
        created_at: date,
        html_url: `https://github.com/o/r/releases/tag/${tag}`,
        assets: [],
        ...extra,
    };
}

const ghAsset = (id: number, name: string, digest: string | null) => ({
    id,
    name,
    size: 1000 + id,
    digest,
    browser_download_url: `https://dl.test/${id}/${name}`,
});

describe("loadStream from GitHub", () => {
    test("reads digests, falls back to SHA256SUMS, skips drafts and bad tags, sorts by version", async () => {
        const { owner, repo } = (streams.bin.source as { github: { owner: string; repo: string } }).github;
        const fetch = fakeFetch({
            [`https://api.test/repos/${owner}/${repo}/releases`]: () =>
                json([
                    ghRelease("v0.3.2", "2026-12-03T09:30:00Z", {
                        assets: [ghAsset(1, "open-shen-bin-linux-x86", `sha256:${H("a")}`)],
                    }),
                    ghRelease("v0.4.0", "2026-11-30T18:00:00Z", {
                        assets: [
                            ghAsset(2, "open-shen-bin-linux-x86", null),
                            ghAsset(3, "SHA256SUMS", null),
                        ],
                    }),
                    ghRelease("v9.9.9", "2026-12-01T00:00:00Z", { draft: true }),
                    ghRelease("latest", "2026-12-02T00:00:00Z"),
                ]),
            "https://dl.test/3/SHA256SUMS": () => new Response(`${H("b")}  open-shen-bin-linux-x86\n`),
        });
        const github = createGitHubClient({ apiUrl: "https://api.test", timeoutMs: 1000, fetch });
        const gitlab = createGitLabClient({ apiUrl: "https://gl.test", timeoutMs: 1000, fetch });
        const releases = await loadStream({ github, gitlab }, streams.bin);

        expect(releases.map((r) => r.version)).toEqual(["0.4.0", "0.3.2"]);
        expect(releases[0]?.files["open-shen-bin-linux-x86"]).toEqual({
            name: "open-shen-bin-linux-x86",
            url: "https://dl.test/2/open-shen-bin-linux-x86",
            size: 1002,
            sha256: H("b"),
        } as never);
    });
});

describe("loadStream from GitLab", () => {
    test("hashes from SHA256SUMS, sizes from Content-Range, skips upcoming releases", async () => {
        const links = (tag: string) => [
            { name: "open-shen-client-offline.dll", url: `https://gl.test/f/${tag}/offline.dll` },
            {
                name: "open-shen-client-patch.dll",
                url: `https://store.test/${tag}/patch.dll`,
                direct_asset_url: `https://gl.test/d/${tag}/patch.dll`,
            },
            { name: "SHA256SUMS", url: `https://gl.test/f/${tag}/SHA256SUMS` },
        ];
        const releases: GitLabRelease[] = [
            { tag_name: "v1.1.0", released_at: "2027-01-01T00:00:00Z", created_at: "", upcoming_release: true, assets: { links: links("v1.1.0") } },
            { tag_name: "v1.0.0", released_at: "2026-11-25T08:00:00Z", created_at: "", description: "Fixes.\n\nGame version: 6.2.0\n", assets: { links: links("v1.0.0") } },
        ];
        const ranges: string[] = [];
        const fetch = fakeFetch({
            "https://gl.test/api/v4/projects/ys4e%2Fopen-shen-client/releases": () => json(releases),
            "https://gl.test/f/v1.0.0/SHA256SUMS": () =>
                new Response(`${H("c")}  open-shen-client-offline.dll\n${H("d")} *open-shen-client-patch.dll\n`),
            "https://gl.test/f/v1.0.0/offline.dll": (init) => {
                ranges.push((init?.headers as Record<string, string>).Range ?? "");
                return new Response("x", { status: 206, headers: { "content-range": "bytes 0-0/2048" } });
            },
            // A host that ignores Range: the full length comes from Content-Length.
            "https://store.test/v1.0.0/patch.dll": () => new Response("12345", { headers: { "content-length": "5" } }),
        });
        const github = createGitHubClient({ apiUrl: "https://api.test", timeoutMs: 1000, fetch });
        const gitlab = createGitLabClient({ apiUrl: "https://gl.test", timeoutMs: 1000, fetch });
        const out = await loadStream({ github, gitlab }, streams.client);

        expect(out.map((r) => r.version)).toEqual(["1.0.0"]);
        expect(out[0]?.gameVersion).toBe("6.2.0");
        expect(buildManifest(out, "open-shen-client-patch.dll")?.versions[0]?.game_version).toBe("6.2.0");
        expect(out[0]?.files["open-shen-client-offline.dll"]).toEqual({
            name: "open-shen-client-offline.dll",
            url: "https://gl.test/f/v1.0.0/offline.dll",
            size: 2048,
            sha256: H("c"),
        });
        expect(out[0]?.files["open-shen-client-patch.dll"]).toEqual({
            name: "open-shen-client-patch.dll",
            url: "https://gl.test/d/v1.0.0/patch.dll",
            size: 5,
            sha256: H("d"),
        });
        expect(ranges).toEqual(["bytes=0-0"]);
    });
});

const sample: AutopatchRelease[] = [
    {
        version: "0.5.0-rc.1",
        prerelease: true,
        released: "2026-12-05T00:00:00.000Z",
        files: { "open-shen-bin-linux-x86": { name: "open-shen-bin-linux-x86", url: "https://dl.test/rc", size: 30, sha256: H("e") } },
    },
    {
        version: "0.4.1",
        prerelease: false,
        released: "2026-12-01T00:00:00.000Z",
        // No hash published: hidden from the manifest, still downloadable.
        files: { "open-shen-bin-linux-x86": { name: "open-shen-bin-linux-x86", url: "https://dl.test/041", size: 20, sha256: null } },
    },
    {
        version: "0.4.0",
        prerelease: false,
        released: "2026-11-30T18:00:00.000Z",
        files: { "open-shen-bin-linux-x86": { name: "open-shen-bin-linux-x86", url: "https://dl.test/040", size: 10, sha256: H("f") } },
    },
];

describe("buildManifest", () => {
    test("lists hashed versions newest first; latest is the newest stable one", () => {
        expect(buildManifest(sample, "open-shen-bin-linux-x86")).toEqual({
            schema: 1,
            latest: "0.4.0",
            versions: [
                { version: "0.5.0-rc.1", sha256: H("e"), size: 30, released: "2026-12-05T00:00:00.000Z" },
                { version: "0.4.0", sha256: H("f"), size: 10, released: "2026-11-30T18:00:00.000Z" },
            ],
        });
    });

    test("is null with nothing usable", () => {
        expect(buildManifest(sample, "open-shen-bin-linux-arm64")).toBeNull();
    });
});

const gmSample: AutopatchRelease[] = [
    {
        version: "0.1.0",
        prerelease: false,
        released: "2026-12-11T00:00:00.000Z",
        files: { "gm_overlay.dll": { name: "gm_overlay.dll", url: "https://dl.test/gm010", size: 40, sha256: H("9") } },
    },
];

describe("autopatch routes", () => {
    const app = createApp({
        getReleases: () => Promise.reject(new Error("unused")),
        getStream: async (id) => (id === "bin" ? sample : id === "gm" ? gmSample : []),
        version: "0.1.0",
    });
    const get = (path: string) => app.handle(new Request(`http://localhost/api/autopatch${path}`));

    test("manifest", async () => {
        const res = await get("/manifest/bin/linux-x86");
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toContain("application/json");
        expect(res.headers.get("cache-control")).toBe("public, max-age=300");
        expect((await res.json()).latest).toBe("0.4.0");
    });

    test("concrete download redirects and is immutable", async () => {
        const res = await get("/bin/linux-x86/0.4.1");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("https://dl.test/041");
        expect(res.headers.get("cache-control")).toContain("immutable");
    });

    test("latest follows the manifest", async () => {
        const res = await get("/bin/linux-x86/latest");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("https://dl.test/040");
        expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    });

    test("404 for unknown platform, version, or a stream with no release", async () => {
        for (const path of [
            "/bin/linux-x64/0.4.0",
            "/bin/constructor/0.4.0",
            "/bin/linux-x86/9.9.9",
            "/manifest/bin/linux-arm64",
            "/manifest/resources",
            "/resources/latest",
            "/compass/linux-arm64/latest",
        ]) {
            const res = await get(path);
            expect([path, res.status]).toEqual([path, 404]);
            expect(res.headers.get("cache-control")).toBe("no-store");
        }
    });

    test("gm serves its one DLL with no platform or edition", async () => {
        expect((await (await get("/manifest/gm")).json()).latest).toBe("0.1.0");
        expect((await get("/gm/latest")).headers.get("location")).toBe("https://dl.test/gm010");
        expect((await get("/gm/0.1.0")).headers.get("cache-control")).toContain("immutable");
        expect((await get("/gm/9.9.9")).status).toBe(404);
    });

    test("400 for a missing or bad edition", async () => {
        for (const path of ["/client/latest", "/client/latest?edition=nope", "/manifest/client", "/manifest/client?edition=toString"]) {
            expect([path, (await get(path)).status]).toEqual([path, 400]);
        }
        expect((await get("/manifest/client?edition=offline")).status).toBe(404);
    });

    test("502 when upstream never answered", async () => {
        const down = createApp({
            getReleases: () => Promise.reject(new Error("x")),
            getStream: () => Promise.reject(new Error("down")),
            version: "0.1.0",
        });
        const res = await down.handle(new Request("http://localhost/api/autopatch/manifest/resources"));
        expect(res.status).toBe(502);
    });
});

test("GitLab token goes to the API host only, not where its downloads redirect", async () => {
    const seen: Record<string, string | undefined> = {};
    const fetch = fakeFetch({
        "https://gl.test/api/v4/projects/a%2Fb/releases": (init) => {
            seen.list = (init?.headers as Record<string, string>)["PRIVATE-TOKEN"];
            return json([]);
        },
        "https://gl.test/api/v4/projects/a%2Fb/packages/": (init) => {
            seen.pkg = (init?.headers as Record<string, string>)["PRIVATE-TOKEN"];
            return new Response(null, { status: 302, headers: { location: "https://dl.test/signed" } });
        },
        "https://dl.test/": (init) => {
            seen.dl = (init?.headers as Record<string, string>)["PRIVATE-TOKEN"];
            return new Response("sums");
        },
    });
    const gitlab = createGitLabClient({ apiUrl: "https://gl.test", token: "t0k", timeoutMs: 1000, fetch });
    await gitlab.listReleases("a/b");
    expect(await gitlab.downloadText("https://gl.test/api/v4/projects/a%2Fb/packages/generic/x/1/SHA256SUMS")).toBe("sums");
    expect(seen).toEqual({ list: "t0k", pkg: "t0k", dl: undefined });
});

test("a 429 on a GitLab checksum file fails the load instead of dropping the hashes", async () => {
    const release: GitLabRelease = {
        tag_name: "v1.0.0",
        released_at: "2026-11-25T08:00:00Z",
        created_at: "",
        assets: {
            links: [
                { name: "gm_overlay.dll", url: "https://gl.test/f/gm.dll" },
                { name: "SHA256SUMS", url: "https://gl.test/f/SHA256SUMS" },
            ],
        },
    } as GitLabRelease;
    const fetch = fakeFetch({
        "https://gl.test/api/v4/projects/ys4e%2Fopen-shen-tools/releases": () => json([release]),
        "https://gl.test/f/SHA256SUMS": () => new Response("slow down", { status: 429 }),
        "https://gl.test/f/gm.dll": () => new Response("x", { status: 206, headers: { "content-range": "bytes 0-0/9" } }),
    });
    const github = createGitHubClient({ apiUrl: "https://api.test", timeoutMs: 1000, fetch });
    const gitlab = createGitLabClient({ apiUrl: "https://gl.test", timeoutMs: 1000, fetch });
    await expect(loadStream({ github, gitlab }, streams.gm)).rejects.toThrow("429");
});
