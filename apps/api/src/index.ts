import pkg from "../package.json" with { type: "json" };
import { createApp } from "./app";
import { cachedLoader } from "./cache";
import { loadConfig } from "./config";
import { createGitHubClient } from "./github";
import { loadReleases } from "./releases";

const config = loadConfig();
const github = createGitHubClient({
    apiUrl: config.githubApiUrl,
    token: config.githubToken,
    timeoutMs: config.timeoutMs,
});
const releases = cachedLoader(() => loadReleases(github), {
    ttlMs: (value) => (value.partial ? config.partialTtlMs : config.ttlMs),
});

const app = createApp({ getReleases: () => releases.get(), version: pkg.version }).listen({
    hostname: config.host,
    port: config.port,
});

console.log(
    `[api] openshen.net release API ${pkg.version} on http://${config.host}:${config.port}` +
        (config.githubToken ? " (GitHub token set)" : " (no GitHub token: 60 requests an hour)"),
);

// Warm the cache so the first visitor does not wait for GitHub.
releases.get().catch(() => {});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
        void app.stop().finally(() => process.exit(0));
    });
}
