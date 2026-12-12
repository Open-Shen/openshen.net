import { cachedLoader } from "./cache";
import type { Fetch } from "./sdk";

/** YS Compass refuses anything larger. */
const MAX_BYTES = 64 * 1024;

/** YS Compass shows these on Home; the demo server's own socials win once it sends them. */
const SOCIALS = { discord: "https://discord.gg/sJ7VatCYvZ" };

/** The demo server's own server.json, fetched live: its keys can rotate, so it's kept 30 s. */
export function serverJsonLoader(url: string, timeoutMs: number, fetchImpl: Fetch = fetch) {
    return cachedLoader(
        async () => {
            const res = await fetchImpl(url, {
                headers: { accept: "application/json" },
                signal: AbortSignal.timeout(timeoutMs),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error("larger than 64 KiB");
            const parsed: unknown = JSON.parse(text);
            if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not a JSON object");
            return "socials" in parsed ? text : JSON.stringify({ ...parsed, socials: SOCIALS });
        },
        // A hung upstream would otherwise hold every client for the full timeout.
        { ttlMs: 30_000, retryAfterMs: 30_000 },
    );
}
