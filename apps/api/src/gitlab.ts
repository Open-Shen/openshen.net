/** The parts of GitLab's release objects this service reads. */
export interface GitLabLink {
    name: string;
    url: string;
    /** A permanent `/-/releases/<tag>/downloads/...` address that redirects to `url`. */
    direct_asset_url?: string;
}

export interface GitLabRelease {
    tag_name: string;
    released_at: string | null;
    created_at: string;
    upcoming_release?: boolean;
    description?: string | null;
    assets: { links: GitLabLink[] };
    /** `self` is the release's web page. */
    _links?: { self?: string };
}

export class GitLabError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "GitLabError";
    }
}

export interface GitLabClientOptions {
    apiUrl: string;
    /** Sent to the API only, never to asset downloads on other hosts. */
    token?: string;
    timeoutMs: number;
    fetch?: typeof fetch;
}

export interface GitLabClient {
    listReleases(projectPath: string): Promise<GitLabRelease[]>;
    /** Download a small text file (a checksum file). */
    downloadText(url: string): Promise<string>;
    /** Byte length of a file, or null if the host will not say. */
    sizeOf(url: string): Promise<number | null>;
}

const USER_AGENT = "openshen.net-release-api";
const MAX_TEXT_BYTES = 256 * 1024;

export function linkUrl(link: GitLabLink): string {
    return link.direct_asset_url || link.url;
}

export function createGitLabClient(options: GitLabClientOptions): GitLabClient {
    const doFetch = options.fetch ?? fetch;

    function get(url: string, headers: Record<string, string> = {}) {
        return doFetch(url, {
            headers: { "User-Agent": USER_AGENT, ...headers },
            redirect: "follow",
            signal: AbortSignal.timeout(options.timeoutMs),
        });
    }

    return {
        async listReleases(projectPath) {
            const path = `/api/v4/projects/${encodeURIComponent(projectPath)}/releases?per_page=20`;
            const auth: Record<string, string> = options.token ? { "PRIVATE-TOKEN": options.token } : {};
            const res = await get(`${options.apiUrl}${path}`, { Accept: "application/json", ...auth });
            if (!res.ok) throw new GitLabError(`GitLab answered ${res.status} for ${path}`, res.status);
            return (await res.json()) as GitLabRelease[];
        },
        async downloadText(url) {
            const res = await get(url);
            if (!res.ok) throw new GitLabError(`Download of ${url} answered ${res.status}`, res.status);
            if (Number(res.headers.get("content-length")) > MAX_TEXT_BYTES) {
                await res.body?.cancel();
                throw new GitLabError(`${url} is too large`, 413);
            }
            const bytes = await res.arrayBuffer();
            if (bytes.byteLength > MAX_TEXT_BYTES) throw new GitLabError(`${url} is too large`, 413);
            return new TextDecoder().decode(bytes);
        },
        async sizeOf(url) {
            // GET with a one-byte range, not HEAD: object-store URLs signed for GET refuse HEAD.
            const res = await get(url, { Range: "bytes=0-0" });
            if (res.status === 429 || res.status >= 500) {
                await res.body?.cancel();
                throw new GitLabError(`Size of ${url} answered ${res.status}`, res.status);
            }
            const total =
                res.status === 206
                    ? /\/(\d+)$/.exec(res.headers.get("content-range") ?? "")?.[1]
                    : res.ok
                      ? res.headers.get("content-length")
                      : null;
            await res.body?.cancel();
            const size = total ? Number(total) : NaN;
            return Number.isSafeInteger(size) && size > 0 ? size : null;
        },
    };
}
