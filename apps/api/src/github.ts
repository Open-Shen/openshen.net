/** The parts of GitHub's release objects this service reads. */
export interface GitHubAsset {
    id: number;
    name: string;
    size: number;
    state?: string;
    /** "sha256:<hex>", present on assets uploaded since mid-2025. */
    digest?: string | null;
    browser_download_url: string;
}

export interface GitHubRelease {
    id: number;
    tag_name: string;
    name: string | null;
    draft: boolean;
    prerelease: boolean;
    published_at: string | null;
    created_at: string;
    html_url: string;
    body?: string | null;
    assets: GitHubAsset[];
}

export class GitHubError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "GitHubError";
    }
}

export interface GitHubClientOptions {
    apiUrl: string;
    token?: string;
    timeoutMs: number;
    fetch?: typeof fetch;
}

export interface GitHubClient {
    listReleases(owner: string, repo: string): Promise<GitHubRelease[]>;
    /** Download a small text asset (a checksum file). Results are kept by asset id: assets never change. */
    downloadText(asset: GitHubAsset): Promise<string>;
}

const USER_AGENT = "openshen.net-release-api";
const MAX_TEXT_BYTES = 256 * 1024;

export function createGitHubClient(options: GitHubClientOptions): GitHubClient {
    const doFetch = options.fetch ?? fetch;
    // Conditional requests: a 304 answer does not count against the rate limit.
    const etags = new Map<string, { etag: string; body: unknown }>();
    const texts = new Map<number, string>();

    async function getJson<T>(path: string): Promise<T> {
        const url = `${options.apiUrl}${path}`;
        const headers: Record<string, string> = {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": USER_AGENT,
        };
        if (options.token) headers.Authorization = `Bearer ${options.token}`;
        const cached = etags.get(url);
        if (cached) headers["If-None-Match"] = cached.etag;

        const res = await doFetch(url, { headers, signal: AbortSignal.timeout(options.timeoutMs) });
        if (res.status === 304 && cached) return cached.body as T;
        if (!res.ok) {
            const limited = res.status === 403 || res.status === 429;
            const reason = limited && res.headers.get("x-ratelimit-remaining") === "0" ? " (rate limited)" : "";
            throw new GitHubError(`GitHub answered ${res.status}${reason} for ${path}`, res.status);
        }
        const body = (await res.json()) as T;
        const etag = res.headers.get("etag");
        if (etag) etags.set(url, { etag, body });
        return body;
    }

    return {
        listReleases(owner, repo) {
            const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=20`;
            return getJson<GitHubRelease[]>(path);
        },
        async downloadText(asset) {
            const known = texts.get(asset.id);
            if (known !== undefined) return known;
            if (asset.size > MAX_TEXT_BYTES) throw new GitHubError(`${asset.name} is too large`, 413);
            const res = await doFetch(asset.browser_download_url, {
                headers: { "User-Agent": USER_AGENT },
                redirect: "follow",
                signal: AbortSignal.timeout(options.timeoutMs),
            });
            if (!res.ok) throw new GitHubError(`Download of ${asset.name} answered ${res.status}`, res.status);
            const text = await res.text();
            texts.set(asset.id, text);
            return text;
        },
    };
}
