import { Elysia } from "elysia";
import type { Account, AccountErrorCode } from "@openshen/projects";
import { SESSION_COOKIE, sessionCookie } from "./account";
import type { AccountSettings } from "./config";
import { cookie, readCookie, type Fetch, type Sdk } from "./sdk";

const STATE_COOKIE = "os_oauth";
const modes = ["signin", "link", "game"] as const;
type Mode = (typeof modes)[number];

interface Pending {
    state: string;
    mode: Mode;
    locale: string;
    reactivate: boolean;
}

function parsePending(raw: string | undefined): Pending | undefined {
    const [state, mode, locale, reactivate] = raw?.split("|") ?? [];
    if (!state || !locale || !(modes as readonly string[]).includes(mode ?? "")) return undefined;
    return { state, mode: mode as Mode, locale, reactivate: reactivate === "1" };
}

function safeLocale(value: unknown): string {
    return typeof value === "string" && /^[a-z]{2}(?:-[a-z]{4})?$/.test(value) ? value : "en";
}

/** Where each mode starts from, so an error lands back on the page that sent the player. */
function startPage(mode: Mode, locale: string): string {
    if (mode === "link") return `/${locale}/account/`;
    if (mode === "game") return `/${locale}/login/game/`;
    return `/${locale}/login/`;
}

function successPage(mode: Mode, locale: string): string {
    if (mode === "link") return `/${locale}/account/?linked=discord`;
    if (mode === "game") return `/${locale}/login/game/done/`;
    return `/${locale}/account/`;
}

/** Discord's own sign-in, then the service links (discord, user id) to an account. */
export function discordRoutes({
    settings,
    sdk,
    fetch: fetchImpl = fetch,
    now = Date.now,
}: {
    settings: AccountSettings;
    sdk: Sdk;
    fetch?: Fetch;
    now?: () => number;
}) {
    const secure = settings.siteUrl.startsWith("https:");
    const redirectUri = `${settings.siteUrl}/api/auth/discord/callback`;

    function redirect(location: string, cookies: string[]) {
        const headers = new Headers({ location, "cache-control": "no-store" });
        for (const c of cookies) headers.append("set-cookie", c);
        return new Response(null, { status: 302, headers });
    }

    function failed(pending: Pending, code: AccountErrorCode, cookies: string[], extra = "") {
        return redirect(`${startPage(pending.mode, pending.locale)}?error=${code}${extra}`, cookies);
    }

    /** The Discord user id for a code, or undefined if Discord refused or didn't answer. */
    async function discordUser(code: string): Promise<string | undefined> {
        const discord = settings.discord!;
        try {
            const token = await fetchImpl("https://discord.com/api/oauth2/token", {
                method: "POST",
                headers: {
                    "content-type": "application/x-www-form-urlencoded",
                    authorization: `Basic ${btoa(`${discord.clientId}:${discord.clientSecret}`)}`,
                },
                body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri }).toString(),
                signal: AbortSignal.timeout(settings.timeoutMs),
            });
            if (!token.ok) {
                console.warn(`[discord] token exchange answered HTTP ${token.status}`);
                return undefined;
            }
            const { access_token } = (await token.json()) as { access_token?: string };
            if (!access_token) return undefined;
            const me = await fetchImpl("https://discord.com/api/users/@me", {
                headers: { authorization: `Bearer ${access_token}` },
                signal: AbortSignal.timeout(settings.timeoutMs),
            });
            if (!me.ok) {
                console.warn(`[discord] users/@me answered HTTP ${me.status}`);
                return undefined;
            }
            const { id } = (await me.json()) as { id?: string };
            return typeof id === "string" && id ? id : undefined;
        } catch (error) {
            console.warn("[discord] unreachable:", (error as Error).name);
            return undefined;
        }
    }

    return new Elysia({ prefix: "/auth/discord" })
        .get("/", ({ query }) => {
            const locale = safeLocale(query.locale);
            const mode = (modes as readonly string[]).includes(query.mode ?? "") ? (query.mode as Mode) : "signin";
            if (!settings.discord) return redirect(`${startPage(mode, locale)}?error=not_configured`, []);
            const state = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
            const pending = [state, mode, locale, query.reactivate === "1" ? "1" : "0"].join("|");
            const url = new URL("https://discord.com/oauth2/authorize");
            url.search = new URLSearchParams({
                client_id: settings.discord.clientId,
                response_type: "code",
                scope: "identify",
                redirect_uri: redirectUri,
                state,
                prompt: "none",
            }).toString();
            return redirect(url.toString(), [cookie(STATE_COOKIE, pending, { path: "/api/auth/", maxAge: 600, secure })]);
        })
        .get("/callback", async ({ query, request }) => {
            const clear = cookie(STATE_COOKIE, "", { path: "/api/auth/", maxAge: 0, secure });
            const pending = parsePending(readCookie(request, STATE_COOKIE));
            if (!pending || !query.state || query.state !== pending.state) {
                const fallback = pending ?? { state: "", mode: "signin" as const, locale: "en", reactivate: false };
                return failed(fallback, "oauth_expired", [clear]);
            }
            if (query.error) return failed(pending, query.error === "access_denied" ? "oauth_cancelled" : "oauth_failed", [clear]);
            if (!settings.discord || !query.code) return failed(pending, "oauth_failed", [clear]);
            const subject = await discordUser(query.code);
            if (!subject) return failed(pending, "oauth_failed", [clear]);

            if (pending.mode === "link") {
                const session = readCookie(request, SESSION_COOKIE);
                if (!session) return redirect(`/${pending.locale}/login/?error=invalid_session`, [clear]);
                const linked = await sdk("/social/link", { key: true, session, body: { provider: "discord", subject } });
                if (!linked.ok) {
                    const cookies = linked.error.code === "invalid_session" ? [clear, sessionCookie(settings, null, now())] : [clear];
                    return failed(pending, linked.error.code, cookies);
                }
                return redirect(successPage("link", pending.locale), [clear]);
            }

            const body = { provider: "discord", subject, ...(pending.reactivate ? { reactivate: true } : {}) };
            const result = await sdk<{ account: Account; session: { token: string; expires_at_ms: number } }>(
                "/social/sign-in",
                { key: true, body, forwardedFor: request.headers.get("x-forwarded-for") },
            );
            if (!result.ok) {
                const purge = result.error.details?.purge_after_ms;
                const extra = result.error.code === "account_deleted" && purge ? `&purge_after_ms=${purge}&via=discord` : "";
                return failed(pending, result.error.code, [clear], extra);
            }
            return redirect(successPage(pending.mode, pending.locale), [
                clear,
                sessionCookie(settings, result.data.session, now()),
            ]);
        });
}
