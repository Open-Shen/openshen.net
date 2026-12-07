import pkg from "../package.json" with { type: "json" };
import { createApp } from "./app";
import { loadStream, streamIds, streams, type AutopatchRelease, type StreamId } from "./autopatch";
import { cachedLoader, type CachedLoader } from "./cache";
import { loadConfig } from "./config";
import { createGitHubClient } from "./github";
import { createGitLabClient } from "./gitlab";
import { loadReleases } from "./releases";

const config = loadConfig();
const github = createGitHubClient({
    apiUrl: config.githubApiUrl,
    token: config.githubToken,
    timeoutMs: config.timeoutMs,
});
const gitlab = createGitLabClient({ apiUrl: config.gitlabApiUrl, timeoutMs: config.timeoutMs });
const autopatch = Object.fromEntries(
    streamIds.map((id) => [
        id,
        cachedLoader(() => loadStream({ github, gitlab }, streams[id]), {
            ttlMs: config.ttlMs,
            staleWhileRevalidate: true,
        }),
    ]),
) as Record<StreamId, CachedLoader<AutopatchRelease[]>>;
const releases = cachedLoader(() => loadReleases({ github, gitlab }), {
    ttlMs: (value) => (value.partial ? config.partialTtlMs : config.ttlMs),
});

const app = createApp({
    getReleases: () => releases.get(),
    getStream: (id) => autopatch[id].get(),
    async download(url) {
        // Times out the headers only, so a slow but steady download still finishes.
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), config.timeoutMs);
        try {
            return await fetch(url, { signal: abort.signal });
        } finally {
            clearTimeout(timer);
        }
    },
    version: pkg.version,
}).listen({
    hostname: config.host,
    port: config.port,
});

console.log(
    `[api] openshen.net release API ${pkg.version} on http://${config.host}:${config.port}` +
        (config.githubToken ? " (GitHub token set)" : " (no GitHub token: 60 requests an hour)"),
);

// Warm the cache so the first visitor does not wait for GitHub.
releases.get().catch(() => {});
for (const id of streamIds) autopatch[id].get().catch(() => {});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
        void app.stop().finally(() => process.exit(0));
    });
}
