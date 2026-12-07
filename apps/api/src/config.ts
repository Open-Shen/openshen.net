export interface Config {
    host: string;
    port: number;
    /** Optional. Raises GitHub's rate limit from 60 to 5,000 requests an hour. Read-only, no scopes. */
    githubToken: string | undefined;
    githubApiUrl: string;
    gitlabApiUrl: string;
    /** How long a successful result is served before GitHub is asked again. */
    ttlMs: number;
    /** How long a result with a failed project is served before trying again. */
    partialTtlMs: number;
    /** Timeout for each request to GitHub. */
    timeoutMs: number;
}

function int(name: string, fallback: number): number {
    const raw = process.env[name];
    if (raw === undefined || raw === "") return fallback;
    const value = Number.parseInt(raw, 10);
    if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
    return value;
}

export function loadConfig(): Config {
    return {
        host: process.env.HOST ?? "127.0.0.1",
        port: int("PORT", 3001),
        githubToken: process.env.GITHUB_TOKEN || undefined,
        githubApiUrl: (process.env.GITHUB_API_URL ?? "https://api.github.com").replace(/\/+$/, ""),
        gitlabApiUrl: (process.env.GITLAB_API_URL ?? "https://gitlab.com").replace(/\/+$/, ""),
        ttlMs: int("RELEASES_TTL_SECONDS", 600) * 1000,
        partialTtlMs: int("RELEASES_PARTIAL_TTL_SECONDS", 60) * 1000,
        timeoutMs: int("GITHUB_TIMEOUT_MS", 8000),
    };
}
