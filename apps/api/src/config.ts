export interface Config {
    host: string;
    port: number;
    /** Optional. Raises GitHub's rate limit from 60 to 5,000 requests an hour. Read-only, no scopes. */
    githubToken: string | undefined;
    githubApiUrl: string;
    gitlabApiUrl: string;
    /** Optional. gitlab.com rate-limits anonymous API calls per IP; read_api is enough. */
    gitlabToken: string | undefined;
    /** How long a successful result is served before GitHub is asked again. */
    ttlMs: number;
    /** How long a result with a failed project is served before trying again. */
    partialTtlMs: number;
    /** Timeout for each request to GitHub. */
    timeoutMs: number;
    account: AccountSettings;
    /** What game clients get at `/` and `/server.json`, proxied live. */
    serverJsonUrl: string;
}

export interface AccountSettings {
    /** The site's own origin: OAuth redirects, mail links and the request origin check use it. */
    siteUrl: string;
    /** The account service's `/api/v1` base. */
    sdkUrl: string;
    /** Never sent to the browser. Without it, Discord and mail flows are off. */
    sdkApiKey: string | undefined;
    discord: { clientId: string; clientSecret: string } | undefined;
    turnstileSiteKey: string | undefined;
    /** Resend's HTTP API. Without it, password reset and email flows are hidden. */
    mail: { resendApiKey: string; from: string } | undefined;
    /** Development only: prints mail links instead of sending them. */
    mailDryRun: boolean;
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
        gitlabToken: process.env.GITLAB_TOKEN || undefined,
        ttlMs: int("RELEASES_TTL_SECONDS", 600) * 1000,
        partialTtlMs: int("RELEASES_PARTIAL_TTL_SECONDS", 60) * 1000,
        timeoutMs: int("GITHUB_TIMEOUT_MS", 8000),
        account: loadAccountSettings(),
        serverJsonUrl: process.env.SERVER_JSON_URL || "https://sdk.openshen.net/server.json",
    };
}

function env(name: string): string | undefined {
    return process.env[name] || undefined;
}

export function loadAccountSettings(): AccountSettings {
    const sdkApiKey = env("SDK_API_KEY");
    const clientId = env("DISCORD_CLIENT_ID");
    const clientSecret = env("DISCORD_CLIENT_SECRET");
    const resendApiKey = env("RESEND_API_KEY");
    const from = env("MAIL_FROM");
    return {
        siteUrl: new URL(env("SITE_URL") ?? "https://openshen.net").origin,
        sdkUrl: (env("SDK_API_URL") ?? "https://sdk.openshen.net/api/v1").replace(/\/+$/, ""),
        sdkApiKey,
        // Both of these need the key: social sign-in and token issue are api-key routes.
        discord: sdkApiKey && clientId && clientSecret ? { clientId, clientSecret } : undefined,
        turnstileSiteKey: env("TURNSTILE_SITE_KEY"),
        mail: sdkApiKey && resendApiKey && from ? { resendApiKey, from } : undefined,
        mailDryRun: Boolean(sdkApiKey) && env("MAIL_DRY_RUN") === "1",
        timeoutMs: int("SDK_TIMEOUT_MS", 12000),
    };
}
