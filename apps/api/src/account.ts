import { Elysia } from "elysia";
import type { Account, AccountConfig, AccountError, Identity } from "@openshen/projects";
import type { AccountSettings } from "./config";
import { createLimiter, type MailKind, type SendMail } from "./mail";
import { clientIp, cookie, readCookie, type Sdk, type SdkResult } from "./sdk";

export const SESSION_COOKIE = "os_session";

type SetLike = { status?: number | string; headers: Record<string, unknown> };
type Session = { token: string; expires_at_ms: number };
type OneTimeToken = { account_id: number; email: string; token: string; expires_at_ms: number };

export interface AccountRouteOptions {
    settings: AccountSettings;
    sdk: Sdk;
    sendMail?: SendMail;
    now?: () => number;
}

export function str(body: unknown, key: string): string | undefined {
    const value = typeof body === "object" && body !== null ? (body as Record<string, unknown>)[key] : undefined;
    return typeof value === "string" ? value : undefined;
}

/** Mail links land on the page language the player used; anything odd falls back to English. */
export function localeOf(body: unknown): string {
    const locale = str(body, "locale");
    return locale && /^[a-z]{2}(?:-[a-z]{4})?$/.test(locale) ? locale : "en";
}

export function fail(set: SetLike, status: number, error: AccountError, retryAfter?: string | null) {
    set.status = status;
    if (retryAfter) set.headers["retry-after"] = retryAfter;
    return error;
}

export function sessionCookie(settings: AccountSettings, session: Session | null, now: number): string {
    const secure = settings.siteUrl.startsWith("https:");
    if (!session) return cookie(SESSION_COOKIE, "", { path: "/api/", maxAge: 0, secure });
    return cookie(SESSION_COOKIE, session.token, {
        path: "/api/",
        maxAge: (session.expires_at_ms - now) / 1000,
        secure,
    });
}

const bad = (set: SetLike) => fail(set, 400, { code: "bad_request" });

export function accountRoutes({ settings, sdk, sendMail, now = Date.now }: AccountRouteOptions) {
    // Per client stops one sender, per address spares one inbox, the global cap bounds a botnet.
    const perClient = createLimiter(10, 60 * 60_000);
    const perAddress = createLimiter(3, 60 * 60_000);
    const global = createLimiter(200, 60 * 60_000);
    const config: AccountConfig = {
        discord: settings.discord !== undefined,
        mail: sendMail !== undefined,
        turnstileSiteKey: settings.turnstileSiteKey ?? null,
    };

    /** Passes the service's refusal on as is, and drops our cookie once the session is dead. */
    function relay(set: SetLike, result: Extract<SdkResult<unknown>, { ok: false }>) {
        if (result.error.code === "invalid_session") set.headers["set-cookie"] = sessionCookie(settings, null, now());
        return fail(set, result.status, result.error, result.retryAfter);
    }

    function signedIn(set: SetLike, result: SdkResult<{ account: Account; session: Session }>) {
        if (!result.ok) return relay(set, result);
        set.status = result.status;
        set.headers["set-cookie"] = sessionCookie(settings, result.data.session, now());
        return { account: result.data.account };
    }

    // Narrowest first, so a request one bucket refuses never spends the shared ones.
    function limited(set: SetLike, request: Request, address: string) {
        const at = now();
        const wait =
            perClient.take(clientIp(request) ?? "", at) ||
            perAddress.take(address.trim().toLowerCase(), at) ||
            global.take("all", at);
        return wait > 0 ? fail(set, 429, { code: "rate_limited", details: { retry_after_secs: wait } }, String(wait)) : null;
    }

    async function deliver(kind: MailKind, page: string, locale: string, issued: OneTimeToken) {
        // The change page names the new address, and the fragment never reaches a server log.
        const email = kind === "change-email" ? `:${encodeURIComponent(issued.email)}` : "";
        const link = `${settings.siteUrl}/${locale}/${page}/#${issued.token}${email}`;
        const sent = await sendMail!({ kind, to: issued.email, link, expiresAtMs: issued.expires_at_ms });
        if (sent) console.info(`[account] ${kind} mail for account ${issued.account_id}`);
        return sent;
    }

    async function mail(set: SetLike, kind: MailKind, page: string, locale: string, issued: OneTimeToken) {
        if (!(await deliver(kind, page, locale, issued))) return fail(set, 503, { code: "unavailable" });
        set.status = 202;
        return { email: issued.email };
    }

    return new Elysia({ prefix: "/account" })
        .onBeforeHandle(({ request, set }) => {
            set.headers["cache-control"] = "no-store";
            // SameSite=Lax still lets a sibling subdomain post with our cookie; the origin check doesn't.
            const origin = request.headers.get("origin");
            if (request.method !== "GET" && request.method !== "HEAD" && origin && origin !== settings.siteUrl) {
                return fail(set, 403, { code: "bad_origin" });
            }
        })
        .onError(({ code, set }) => {
            if (code === "PARSE") return fail(set, 400, { code: "bad_request" });
        })
        .get("/config", () => config)
        .get("/me", async ({ request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const result = await sdk<Account>("/account", {
                method: "GET",
                session,
                forwardedFor: clientIp(request),
            });
            return result.ok ? { account: result.data } : relay(set, result);
        })
        .post("/register", async ({ body, request, set }) => {
            const username = str(body, "username");
            const password = str(body, "password");
            const email = str(body, "email")?.trim();
            const captcha = str(body, "captcha");
            if (username === undefined || password === undefined) return bad(set);
            const request_ = { username, password, ...(email ? { email } : {}), ...(captcha ? { captcha } : {}) };
            const forwardedFor = clientIp(request);
            return signedIn(set, await sdk("/register", { body: request_, forwardedFor }));
        })
        .post("/login", async ({ body, request, set }) => {
            const identifier = str(body, "identifier");
            const password = str(body, "password");
            if (identifier === undefined || password === undefined) return bad(set);
            const forwardedFor = clientIp(request);
            return signedIn(set, await sdk("/login", { body: { identifier, password }, forwardedFor }));
        })
        .post("/reactivate", async ({ body, request, set }) => {
            const identifier = str(body, "identifier");
            const password = str(body, "password");
            if (identifier === undefined || password === undefined) return bad(set);
            const forwardedFor = clientIp(request);
            return signedIn(set, await sdk("/account/reactivate", { body: { identifier, password }, forwardedFor }));
        })
        .post("/logout", async ({ request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            set.headers["set-cookie"] = sessionCookie(settings, null, now());
            // Signing out works even if the service is down: the cookie is gone either way.
            if (session) await sdk("/logout", { session, forwardedFor: clientIp(request) });
            set.status = 204;
            return "";
        })
        .post("/password", async ({ body, request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const newPassword = str(body, "new_password");
            const current = str(body, "current_password");
            if (newPassword === undefined) return bad(set);
            const result = await sdk<{ session: Session }>("/account/password", {
                session,
                body: { new_password: newPassword, ...(current !== undefined ? { current_password: current } : {}) },
                forwardedFor: clientIp(request),
            });
            if (!result.ok) return relay(set, result);
            // A change ends every web session, ours included, and hands back a fresh one.
            set.headers["set-cookie"] = sessionCookie(settings, result.data.session, now());
            return { changed: true };
        })
        .post("/username", async ({ body, request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const username = str(body, "username");
            if (username === undefined) return bad(set);
            const result = await sdk("/account/username", {
                method: "PATCH",
                session,
                body: { username },
                forwardedFor: clientIp(request),
            });
            if (!result.ok) return relay(set, result);
            return { username };
        })
        .post("/delete", async ({ body, request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const current = str(body, "current_password");
            const result = await sdk<Account>("/account/delete", {
                session,
                body: current !== undefined ? { current_password: current } : {},
                forwardedFor: clientIp(request),
            });
            if (!result.ok) return relay(set, result);
            set.headers["set-cookie"] = sessionCookie(settings, null, now());
            set.status = 202;
            return { account: result.data };
        })
        .get("/identities", async ({ request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const result = await sdk<{ identities: Identity[] }>("/account/identities", {
                method: "GET",
                session,
                forwardedFor: clientIp(request),
            });
            return result.ok ? result.data : relay(set, result);
        })
        .delete("/identities/:provider/:subject", async ({ request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            // Elysia decodes every escape but %2F in params, so we read the raw path.
            let segments: string[];
            try {
                segments = new URL(request.url).pathname.split("/").slice(-2).map(decodeURIComponent);
            } catch {
                return fail(set, 404, { code: "identity_not_found" });
            }
            const path = `/account/identities/${segments.map(encodeURIComponent).join("/")}`;
            const result = await sdk(path, {
                method: "DELETE",
                session,
                forwardedFor: clientIp(request),
            });
            if (!result.ok) return relay(set, result);
            set.status = 204;
            return "";
        })
        .post("/game-ticket", async ({ request, set }) => {
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            // ponytail: shape assumed until the service's ticket route lands; adjust to its spec.
            const result = await sdk<{ ticket: string }>("/game-login/tickets", {
                key: true,
                session,
                forwardedFor: clientIp(request),
            });
            if (!result.ok) return relay(set, result);
            return { ticket: result.data.ticket };
        })
        .post("/password-reset/request", async ({ body, request, set }) => {
            if (!sendMail) return fail(set, 404, { code: "not_configured" });
            const email = str(body, "email")?.trim();
            if (!email) return bad(set);
            const blocked = limited(set, request, email);
            if (blocked) return blocked;
            const result = await sdk<OneTimeToken>("/password-reset/tokens", { key: true, body: { email } });
            // Same answer, just as fast, for a stranger's address, so nobody can probe.
            const silent = !result.ok && (result.error.code === "account_not_found" || result.error.code === "account_deleted");
            if (!result.ok && !silent) return fail(set, result.status, result.error, result.retryAfter);
            if (result.ok) void deliver("password-reset", "reset-password", localeOf(body), result.data);
            set.status = 202;
            return { email };
        })
        .post("/password-reset", async ({ body, request, set }) => {
            const token = str(body, "token");
            const newPassword = str(body, "new_password");
            if (!token || newPassword === undefined) return bad(set);
            const result = await sdk("/password-reset", {
                body: { token, new_password: newPassword },
                forwardedFor: clientIp(request),
            });
            if (!result.ok) return relay(set, result);
            set.status = 204;
            return "";
        })
        .post("/email/verification", async ({ body, request, set }) => {
            if (!sendMail) return fail(set, 404, { code: "not_configured" });
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const me = await sdk<Account>("/account", {
                method: "GET",
                session,
                forwardedFor: clientIp(request),
            });
            if (!me.ok) return relay(set, me);
            if (!me.data.email) return fail(set, 409, { code: "no_email" });
            const blocked = limited(set, request, me.data.email);
            if (blocked) return blocked;
            const result = await sdk<OneTimeToken>("/email/verification-tokens", { key: true, session });
            if (!result.ok) return relay(set, result);
            return mail(set, "verify-email", "verify-email", localeOf(body), result.data);
        })
        .post("/email/verify", async ({ body, request, set }) => {
            const token = str(body, "token");
            if (!token) return bad(set);
            const result = await sdk("/email/verify", { body: { token }, forwardedFor: clientIp(request) });
            if (!result.ok) return relay(set, result);
            set.status = 204;
            return "";
        })
        .post("/email/change-request", async ({ body, request, set }) => {
            if (!sendMail) return fail(set, 404, { code: "not_configured" });
            const session = readCookie(request, SESSION_COOKIE);
            if (!session) return fail(set, 401, { code: "invalid_session" });
            const newEmail = str(body, "new_email")?.trim();
            const current = str(body, "current_password");
            if (!newEmail) return bad(set);
            const blocked = limited(set, request, newEmail);
            if (blocked) return blocked;
            const result = await sdk<OneTimeToken>("/email/change-tokens", {
                key: true,
                session,
                body: { new_email: newEmail, ...(current !== undefined ? { current_password: current } : {}) },
            });
            if (!result.ok) return relay(set, result);
            return mail(set, "change-email", "change-email", localeOf(body), result.data);
        })
        .post("/email/change", async ({ body, request, set }) => {
            const token = str(body, "token");
            if (!token) return bad(set);
            const result = await sdk("/email/change", { body: { token }, forwardedFor: clientIp(request) });
            if (!result.ok) return relay(set, result);
            set.status = 204;
            return "";
        });
}
