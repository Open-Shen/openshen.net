/**
 * A stand-in for the GitHub REST API, for local development and end-to-end checks without network
 * access or rate limits. It answers `GET /repos/:owner/:repo/releases` for the configured projects
 * with made-up releases, and serves the release files' bytes so download links work.
 *
 *   bun apps/api/scripts/mock-github.ts            # http://127.0.0.1:4010
 *   GITHUB_API_URL=http://127.0.0.1:4010 bun apps/api/src/index.ts
 *
 * It also answers GitLab's `GET /api/v4/projects/:path/releases` for the autopatch streams hosted
 * there (GITLAB_API_URL=http://127.0.0.1:4010).
 *
 * MOCK_SCENARIO=empty answers no releases; MOCK_SCENARIO=down answers 503 for everything.
 */
import { createHash } from "node:crypto";
import { projectIds, projects, type ProjectId } from "@openshen/projects";
import { streams } from "../src/autopatch";

const port = Number(process.env.MOCK_PORT ?? 4010);
const host = process.env.MOCK_HOST ?? "127.0.0.1";
const publicUrl = (process.env.MOCK_PUBLIC_URL ?? `http://${host}:${port}`).replace(/\/+$/, "");
const scenario = process.env.MOCK_SCENARIO ?? "normal";

const plan: Partial<Record<ProjectId, Array<{ tag: string; date: string; prerelease?: boolean }>>> = {
    installer: [{ tag: "v1.0.0", date: "2026-12-02T09:00:00Z" }],
    server: [
        { tag: "v1.0.0", date: "2026-12-02T08:00:00Z" },
        { tag: "v0.9.0", date: "2026-10-10T08:00:00Z" },
    ],
    launcher: [{ tag: "v0.9.2", date: "2026-11-18T08:00:00Z", prerelease: true }],
};

/** Autopatch assets carried by the mock releases, by project id or GitLab path. */
const autopatchFiles: Record<string, string[]> = {
    server: Object.values(streams.bin.assets),
    launcher: Object.values(streams.compass.assets),
    "ys4e/open-shen-client": Object.values(streams.client.assets),
    "ys4e/open-shen-resources": Object.values(streams.resources.assets),
};

function filesOf(key: string): string[] {
    const project =
        projects[key as ProjectId] ??
        Object.values(projects).find((p) => "gitlab" in p.releases && p.releases.gitlab === key);
    const own = project?.files.map((f) => f.name) ?? [];
    return [...new Set([...own, ...(autopatchFiles[key] ?? [])])];
}

function githubRepo(id: ProjectId) {
    const r = projects[id].releases;
    return "github" in r ? r.github : null;
}

const gitlabPlan: Record<string, Array<{ tag: string; date: string }>> = {
    "ys4e/open-shen-client": [{ tag: "v1.0.0", date: "2026-11-25T08:00:00Z" }],
    "ys4e/open-shen-resources": [
        { tag: "v1.0.0", date: "2026-12-02T08:00:00Z" },
        { tag: "v0.9.0", date: "2026-10-10T08:00:00Z" },
    ],
};

function gitlabReleasesFor(path: string) {
    return (gitlabPlan[path] ?? []).map((r) => ({
        tag_name: r.tag,
        released_at: r.date,
        created_at: r.date,
        upcoming_release: false,
        assets: {
            links: [...filesOf(path), "SHA256SUMS"].map((name) => ({
                name,
                url: `${publicUrl}/download/${encodeURIComponent(path)}/${r.tag}/${encodeURIComponent(name)}`,
            })),
        },
    }));
}

/** Deterministic fake file sizes, from about 2 MB (the DLL) to about 90 MB. */
function fakeSize(name: string): number {
    const n = createHash("sha256").update(name).digest().readUInt32BE(0);
    if (name.endsWith(".dll")) return 1_800_000 + (n % 400_000);
    if (name.includes("launcher")) return 11_000_000 + (n % 4_000_000);
    if (name.includes("server")) return 37_000_000 + (n % 5_000_000);
    return 82_000_000 + (n % 8_000_000);
}

/** File contents are small placeholders; the size field above is what the site shows. */
function fileBody(id: string, tag: string, name: string): string {
    return `Mock ${id} ${tag}: ${name}\n`;
}

function releasesFor(id: ProjectId) {
    const project = projects[id];
    const { owner, repo } = githubRepo(id)!;
    return (plan[id] ?? []).map((r, index) => ({
        id: index + 1,
        tag_name: r.tag,
        name: `${id} ${r.tag}`,
        draft: false,
        prerelease: r.prerelease ?? false,
        created_at: r.date,
        published_at: r.date,
        html_url: `https://github.com/${owner}/${repo}/releases/tag/${r.tag}`,
        assets: filesOf(id).map((name, j) => {
            const body = fileBody(id, r.tag, name);
            // The server's linux x64/x86 files have no digest, to exercise the SHA256SUMS fallback.
            const withDigest = !(id === "server" && name.includes("linux-x"));
            return {
                id: (index + 1) * 100 + j,
                name,
                // Site files show made-up sizes; autopatch files must match their bytes.
                size: project.files.some((f) => f.name === name) ? fakeSize(name) : Buffer.byteLength(body),
                state: "uploaded",
                digest: withDigest ? `sha256:${createHash("sha256").update(body).digest("hex")}` : null,
                browser_download_url: `${publicUrl}/download/${id}/${r.tag}/${encodeURIComponent(name)}`,
            };
        }).concat(
            id === "server"
                ? [
                        {
                            id: (index + 1) * 100 + 99,
                            name: "SHA256SUMS",
                            size: 500,
                            state: "uploaded",
                            digest: null,
                            browser_download_url: `${publicUrl}/download/${id}/${r.tag}/SHA256SUMS`,
                        },
                    ]
                : [],
        ),
    }));
}

Bun.serve({
    hostname: host,
    port,
    fetch(req) {
        const url = new URL(req.url);
        if (scenario === "down") return new Response("unavailable", { status: 503 });

        const list = /^\/repos\/([^/]+)\/([^/]+)\/releases$/.exec(url.pathname);
        if (list) {
            const id = projectIds.find((p) => githubRepo(p)?.owner === list[1] && githubRepo(p)?.repo === list[2]);
            if (!id) return Response.json({ message: "Not Found" }, { status: 404 });
            return Response.json(scenario === "empty" ? [] : releasesFor(id), { headers: { etag: `"${id}-v1"` } });
        }

        const gl = /^\/api\/v4\/projects\/([^/]+)\/releases$/.exec(url.pathname);
        if (gl?.[1]) {
            const path = decodeURIComponent(gl[1]);
            if (!(path in gitlabPlan)) return Response.json({ message: "404 Project Not Found" }, { status: 404 });
            return Response.json(scenario === "empty" ? [] : gitlabReleasesFor(path));
        }

        const dl = /^\/download\/([^/]+)\/([^/]+)\/(.+)$/.exec(url.pathname);
        if (dl) {
            const [, rawId, tag, rawName] = dl as unknown as [string, string, string, string];
            const id = decodeURIComponent(rawId);
            const name = decodeURIComponent(rawName);
            if (name === "SHA256SUMS") {
                const lines = filesOf(id).map(
                    (f) => `${createHash("sha256").update(fileBody(id, tag, f)).digest("hex")}  ${f}`,
                );
                return new Response(`${lines.join("\n")}\n`);
            }
            return new Response(fileBody(id, tag, name), {
                headers: { "content-disposition": `attachment; filename="${name}"` },
            });
        }
        return Response.json({ message: "Not Found" }, { status: 404 });
    },
});

console.log(`[mock-github] ${scenario} scenario on http://${host}:${port}`);
