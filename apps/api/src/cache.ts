export interface CachedLoader<T> {
    get(): Promise<T>;
    /** The last good value, if any, without triggering a load. */
    peek(): { value: T; loadedAt: number } | undefined;
}

export interface CacheOptions<T> {
    /** How long a value stays fresh. */
    ttlMs: number | ((value: T) => number);
    /** Serve a stale value at once and reload in the background. */
    staleWhileRevalidate?: boolean;
    /** After a failed load, serve the stale value (or rethrow the error) this long before trying again. */
    retryAfterMs?: number;
    now?: () => number;
}

/**
 * Keeps the last good value of `load`. While fresh it is served as is. Once stale, the next caller
 * waits for one shared reload; if the reload fails, the stale value is served and the next caller
 * tries again, or waits `retryAfterMs` first. With no value yet, a failure is thrown, and with
 * `retryAfterMs` the same error is thrown until then.
 */
export function cachedLoader<T>(load: () => Promise<T>, options: CacheOptions<T>): CachedLoader<T> {
    const now = options.now ?? Date.now;
    let current: { value: T; loadedAt: number; ttl: number } | undefined;
    let inflight: Promise<T> | undefined;
    let retryAt = 0;
    let lastError: unknown;

    const ttlFor = (value: T) =>
        typeof options.ttlMs === "function" ? options.ttlMs(value) : options.ttlMs;

    function reload(): Promise<T> {
        inflight ??= load()
            .then((value) => {
                current = { value, loadedAt: now(), ttl: ttlFor(value) };
                return value;
            })
            .catch((error: unknown) => {
                if (current) {
                    retryAt = now() + (options.retryAfterMs ?? 0);
                    console.warn("[cache] reload failed, serving the last good value:", error);
                    return current.value;
                }
                lastError = error;
                retryAt = now() + (options.retryAfterMs ?? 0);
                throw error;
            })
            .finally(() => {
                inflight = undefined;
            });
        return inflight;
    }

    return {
        get() {
            if (!current && lastError !== undefined && now() < retryAt) return Promise.reject(lastError);
            if (current && (now() - current.loadedAt < current.ttl || now() < retryAt)) return Promise.resolve(current.value);
            if (current && options.staleWhileRevalidate) {
                // reload() already logs a failure.
                reload().catch(() => {});
                return Promise.resolve(current.value);
            }
            return reload();
        },
        peek() {
            return current && { value: current.value, loadedAt: current.loadedAt };
        },
    };
}
