import { Elysia } from "elysia";
import { projects, releasesPageUrl, type ProjectId, type ReleasesResponse } from "@openshen/projects";
import { accountRoutes, type AccountRouteOptions } from "./account";
import { autopatchRoutes, type AutopatchRelease, type StreamId } from "./autopatch";
import { discordRoutes } from "./discord";
import type { Fetch } from "./sdk";

export interface AppOptions {
    getReleases: () => Promise<ReleasesResponse>;
    getStream: (id: StreamId) => Promise<AutopatchRelease[]>;
    /** Fetches a release file for the renaming proxy. */
    download?: (url: string) => Promise<Response>;
    version: string;
    /** The demo server's server.json body, for the client patch and YS Compass. */
    getServerJson?: () => Promise<string>;
    /** The account pages' backend. Left out, the release API runs alone. */
    account?: AccountRouteOptions & { fetch?: Fetch };
}

export function createApp({
    getReleases,
    getStream,
    download = (url) => fetch(url),
    version,
    getServerJson,
    account,
}: AppOptions) {
    const app = new Elysia({ prefix: "/api" })
        .onAfterHandle(({ set }) => {
            set.headers["x-content-type-options"] = "nosniff";
        })
        .get("/health", ({ set }) => {
            set.headers["cache-control"] = "no-store";
            return { status: "ok", version };
        })
        .get("/releases", async ({ set }) => {
            try {
                const data = await getReleases();
                // Browsers and NGINX may reuse the answer briefly; the service keeps its own longer cache.
                set.headers["cache-control"] = data.partial
                    ? "public, max-age=30"
                    : "public, max-age=120, stale-while-revalidate=600";
                return data;
            } catch (error) {
                console.error("[releases] no data to serve:", error);
                set.status = 502;
                set.headers["cache-control"] = "no-store";
                return { error: "Release details are unavailable." };
            }
        })
        .get("/download/:project/:file", async ({ params, set }) => {
            set.headers["cache-control"] = "no-store";
            const project = Object.hasOwn(projects, params.project) ? projects[params.project as ProjectId] : undefined;
            const file = project?.files.find((f) => f.name === params.file);
            if (!project || !file?.saveAs) {
                set.status = 404;
                return { error: "Not found." };
            }
            const result = await getReleases().then((data) => data.projects[project.id], () => undefined);
            const url = result?.state === "ok" ? result.release.files[file.name]?.url : undefined;
            // Losing the rename beats losing the download.
            const fallback = (to: string) => {
                set.status = 302;
                set.headers.location = to;
                return "";
            };
            if (!url) return fallback(releasesPageUrl(project));
            const upstream = await download(url).catch((error: unknown) => {
                console.warn(`[download] ${url}:`, error);
                return null;
            });
            if (!upstream?.ok || !upstream.body) {
                await upstream?.body?.cancel();
                return fallback(url);
            }
            const headers: Record<string, string> = {
                "content-type": "application/octet-stream",
                "content-disposition": `attachment; filename="${file.saveAs}"`,
                "cache-control": "public, max-age=300",
                "x-content-type-options": "nosniff",
            };
            // fetch already decoded any content-encoding, so the upstream length would lie.
            const length = upstream.headers.get("content-length");
            if (length && !upstream.headers.has("content-encoding")) headers["content-length"] = length;
            return new Response(upstream.body, { headers });
        })
        .get("/server-json", async ({ set }) => {
            set.headers["cache-control"] = "no-store";
            if (!getServerJson) {
                set.status = 404;
                return { error: "Not found." };
            }
            try {
                return new Response(await getServerJson(), {
                    headers: { "content-type": "application/json", "cache-control": "no-store" },
                });
            } catch (error) {
                console.error("[server.json] no data to serve:", error);
                set.status = 502;
                return { error: "server.json is unavailable." };
            }
        })
        .use(autopatchRoutes(getStream));
    if (account) app.use(accountRoutes(account)).use(discordRoutes(account));
    return app.onError(({ code, set }) => {
        if (code === "NOT_FOUND") {
            set.status = 404;
            set.headers["cache-control"] = "no-store";
            return { error: "Not found." };
        }
    });
}
