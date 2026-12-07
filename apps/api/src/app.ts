import { Elysia } from "elysia";
import type { ReleasesResponse } from "@openshen/projects";
import { autopatchRoutes, type AutopatchRelease, type StreamId } from "./autopatch";

export interface AppOptions {
    getReleases: () => Promise<ReleasesResponse>;
    getStream: (id: StreamId) => Promise<AutopatchRelease[]>;
    version: string;
}

export function createApp({ getReleases, getStream, version }: AppOptions) {
    return new Elysia({ prefix: "/api" })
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
        .use(autopatchRoutes(getStream))
        .onError(({ code, set }) => {
            if (code === "NOT_FOUND") {
                set.status = 404;
                set.headers["cache-control"] = "no-store";
                return { error: "Not found." };
            }
        });
}
