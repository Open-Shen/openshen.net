import { isAccountError, type AccountError } from "@openshen/projects";
import type { AccountSettings } from "./config";

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface SdkCall {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    /** The player's web session, from our cookie. */
    session?: string;
    /** Sends `X-Api-Key`. Only for routes the spec marks `apiKey`. */
    key?: boolean;
    /** Sent as X-Forwarded-For, so the service limits the player and not us. */
    forwardedFor?: string | null;
}

export type SdkResult<T> =
    | { ok: true; status: number; data: T }
    | { ok: false; status: number; error: AccountError; retryAfter: string | null };

export type Sdk = <T = unknown>(path: string, call?: SdkCall) => Promise<SdkResult<T>>;

export function createSdk(settings: AccountSettings, fetchImpl: Fetch = fetch): Sdk {
    return async function sdk<T>(path: string, call: SdkCall = {}): Promise<SdkResult<T>> {
        // Logs name the route, never an identity's subject.
        const route = path.replace(/^(\/account\/identities\/[^/]+)\/.*/, "$1/:subject");
        const headers: Record<string, string> = { accept: "application/json" };
        if (call.body !== undefined) headers["content-type"] = "application/json";
        if (call.session) headers.authorization = `Bearer ${call.session}`;
        if (call.key && settings.sdkApiKey) headers["x-api-key"] = settings.sdkApiKey;
        if (call.forwardedFor) headers["x-forwarded-for"] = call.forwardedFor;
        let res: Response;
        let text: string;
        try {
            res = await fetchImpl(settings.sdkUrl + path, {
                method: call.method ?? "POST",
                headers,
                body: call.body === undefined ? undefined : JSON.stringify(call.body),
                signal: AbortSignal.timeout(settings.timeoutMs),
                redirect: "manual",
            });
            text = await res.text();
        } catch (error) {
            // Route only: bodies carry passwords and tokens.
            console.warn(`[account] ${route}: account service unreachable:`, (error as Error).name);
            return { ok: false, status: 503, error: { code: "unavailable" }, retryAfter: null };
        }
        let body: unknown = null;
        try {
            body = text ? JSON.parse(text) : null;
        } catch {
            body = null;
        }
        if (res.ok) return { ok: true, status: res.status, data: body as T };
        if (!isAccountError(body)) {
            console.warn(`[account] ${route}: HTTP ${res.status} without an error body`);
            return { ok: false, status: 502, error: { code: "unavailable" }, retryAfter: null };
        }
        if (body.code === "invalid_api_key") console.error(`[account] ${route}: SDK_API_KEY was refused`);
        const error: AccountError = { code: body.code, ...(body.details ? { details: body.details } : {}) };
        return { ok: false, status: res.status, error, retryAfter: res.headers.get("retry-after") };
    };
}

/** The player's address: Cloudflare fronts the site, NGINX's X-Real-IP covers runs without it. */
export function clientIp(request: Request): string | null {
    return request.headers.get("cf-connecting-ip") ?? request.headers.get("x-real-ip");
}

export function readCookie(request: Request, name: string): string | undefined {
    for (const part of (request.headers.get("cookie") ?? "").split(";")) {
        const eq = part.indexOf("=");
        if (eq > 0 && part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
    }
    return undefined;
}

export function cookie(
    name: string,
    value: string,
    { path, maxAge, secure }: { path: string; maxAge: number; secure: boolean },
): string {
    const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `Max-Age=${Math.max(0, Math.floor(maxAge))}`];
    parts.push("HttpOnly", "SameSite=Lax");
    if (secure) parts.push("Secure");
    return parts.join("; ");
}
