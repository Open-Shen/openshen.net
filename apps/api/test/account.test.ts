import { describe, expect, spyOn, test } from "bun:test";
import { createApp } from "../src/app";
import type { AccountSettings } from "../src/config";
import type { Mail, SendMail } from "../src/mail";
import { createSdk } from "../src/sdk";

const SITE = "https://openshen.test";
const SDK = "https://sdk.test/api/v1";

const account = {
    id: 7,
    username: "traveler",
    email: "t@example.com",
    email_verified: false,
    has_password: true,
    username_chosen: true,
    created_at_ms: 1,
    ban: null,
    deletion: null,
};

type Call = { url: string; init?: RequestInit };

function harness(
    routes: Record<string, (init?: RequestInit) => Response>,
    extra: Partial<AccountSettings> = {},
    sent: SendMail = async () => true,
) {
    const calls: Call[] = [];
    const mails: Mail[] = [];
    const fetch = async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        const key = `${init?.method ?? "GET"} ${url}`;
        const route = routes[key];
        return route ? route(init) : new Response("{}", { status: 599 });
    };
    const settings: AccountSettings = {
        siteUrl: SITE,
        sdkUrl: SDK,
        sdkApiKey: "secret-key",
        discord: { clientId: "cid", clientSecret: "csecret" },
        turnstileSiteKey: "site-key",
        mail: { resendApiKey: "re", from: "Open Shen <no-reply@openshen.test>" },
        mailDryRun: false,
        timeoutMs: 1000,
        ...extra,
    };
    const app = createApp({
        getReleases: async () => {
            throw new Error("unused");
        },
        getStream: async () => [],
        version: "test",
        account: {
            settings,
            sdk: createSdk(settings, fetch),
            fetch,
            sendMail: async (mail) => {
                mails.push(mail);
                return sent(mail);
            },
            now: () => 1_000_000,
        },
    });
    const send = (path: string, init: RequestInit & { json?: unknown } = {}) => {
        const headers = new Headers(init.headers);
        if (init.json !== undefined) headers.set("content-type", "application/json");
        return app.handle(
            new Request(`${SITE}${path}`, {
                ...init,
                headers,
                body: init.json === undefined ? init.body : JSON.stringify(init.json),
            }),
        );
    };
    return { app, calls, mails, send };
}

const signedIn = () =>
    Response.json({ account, session: { token: "web-token", expires_at_ms: 1_000_000 + 3_600_000 } });

describe("account routes", () => {
    test("login keeps the session in an httpOnly cookie and out of the body", async () => {
        const h = harness({ [`POST ${SDK}/login`]: signedIn });
        const res = await h.send("/api/account/login", {
            method: "POST",
            json: { identifier: "traveler", password: "hunter22", extra: "dropped" },
            headers: { origin: SITE, "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "6.6.6.6, 10.0.0.2" },
        });
        expect(res.status).toBe(200);
        const text = await res.text();
        expect(text).not.toContain("web-token");
        const set = res.headers.get("set-cookie") ?? "";
        expect(set).toContain("os_session=web-token");
        expect(set).toContain("HttpOnly");
        expect(set).toContain("Secure");
        expect(set).toContain("Max-Age=3600");
        const call = h.calls[0]!;
        expect(JSON.parse(String(call.init?.body))).toEqual({ identifier: "traveler", password: "hunter22" });
        expect(new Headers(call.init?.headers).get("x-forwarded-for")).toBe("203.0.113.9");
        expect(new Headers(call.init?.headers).has("x-api-key")).toBe(false);
    });

    test("a post from another origin is refused before the service sees it", async () => {
        const h = harness({ [`POST ${SDK}/login`]: signedIn });
        const res = await h.send("/api/account/login", {
            method: "POST",
            json: { identifier: "a", password: "b" },
            headers: { origin: "https://sdk.openshen.test" },
        });
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ code: "bad_origin" });
        expect(h.calls).toHaveLength(0);
    });

    test("service refusals pass through with their code, details and Retry-After", async () => {
        const h = harness({
            [`POST ${SDK}/login`]: () =>
                Response.json(
                    { code: "rate_limited", message: "x", retcode: 3, details: { retry_after_secs: 90 } },
                    { status: 429, headers: { "retry-after": "90" } },
                ),
        });
        const res = await h.send("/api/account/login", { method: "POST", json: { identifier: "a", password: "b" } });
        expect(res.status).toBe(429);
        expect(res.headers.get("retry-after")).toBe("90");
        expect(await res.json()).toEqual({ code: "rate_limited", details: { retry_after_secs: 90 } });
    });

    test("a dead session clears the cookie", async () => {
        const h = harness({
            [`GET ${SDK}/account`]: () => Response.json({ code: "invalid_session", message: "x" }, { status: 401 }),
        });
        const res = await h.send("/api/account/me", { headers: { cookie: "os_session=old" } });
        expect(res.status).toBe(401);
        expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
        expect(new Headers(h.calls[0]!.init?.headers).get("authorization")).toBe("Bearer old");
    });

    test("the account lookup counts against the player's address", async () => {
        const h = harness({ [`GET ${SDK}/account`]: () => Response.json(account) });
        const res = await h.send("/api/account/me", { headers: { cookie: "os_session=s", "x-real-ip": "203.0.113.9" } });
        expect(res.status).toBe(200);
        expect(new Headers(h.calls[0]!.init?.headers).get("x-forwarded-for")).toBe("203.0.113.9");
    });

    test("unlink re-encodes the subject once and keeps it out of the log", async () => {
        const h = harness({});
        const warn = spyOn(console, "warn").mockImplementation(() => {});
        await h.send("/api/account/identities/discord/a%2Fb%20c%C3%A9", {
            method: "DELETE",
            headers: { cookie: "os_session=s" },
        });
        expect(h.calls[0]!.url).toBe(`${SDK}/account/identities/discord/a%2Fb%20c%C3%A9`);
        expect(String(warn.mock.calls[0]?.[0])).toContain("/account/identities/discord/:subject");
        expect(String(warn.mock.calls[0]?.[0])).not.toContain("a%2Fb");
        warn.mockRestore();
    });

    test("an answer without an error body is unavailable", async () => {
        const h = harness({});
        const res = await h.send("/api/account/me", { headers: { cookie: "os_session=s" } });
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ code: "unavailable" });
    });

    test("password reset answers the same for unknown addresses and mails real ones", async () => {
        const h = harness({
            [`POST ${SDK}/password-reset/tokens`]: (init) => {
                const { email } = JSON.parse(String(init?.body)) as { email: string };
                if (email !== account.email)
                    return Response.json({ code: "account_not_found", message: "x" }, { status: 404 });
                return Response.json(
                    { account_id: 7, email, token: "tok", expires_at_ms: 1_000_000 + 3_600_000 },
                    { status: 201 },
                );
            },
        });
        const unknown = await h.send("/api/account/password-reset/request", {
            method: "POST",
            json: { email: "nobody@example.com", locale: "ja" },
        });
        const known = await h.send("/api/account/password-reset/request", {
            method: "POST",
            json: { email: account.email, locale: "ja" },
        });
        expect(unknown.status).toBe(202);
        expect(known.status).toBe(202);
        expect(await unknown.json()).toEqual({ email: "nobody@example.com" });
        expect(await known.json()).toEqual({ email: account.email });
        expect(new Headers(h.calls[0]!.init?.headers).get("x-api-key")).toBe("secret-key");
        expect(h.mails).toHaveLength(1);
        expect(h.mails[0]!.link).toBe(`${SITE}/ja/reset-password/#tok`);
    });

    test("an email change link carries the new address after the token", async () => {
        const h = harness({
            [`POST ${SDK}/email/change-tokens`]: () =>
                Response.json({ account_id: 1, email: "new+x@example.com", token: "tok", expires_at_ms: 9e12 }, { status: 201 }),
        });
        const res = await h.send("/api/account/email/change-request", {
            method: "POST",
            headers: { cookie: "os_session=s" },
            json: { new_email: "new+x@example.com", locale: "en" },
        });
        expect(res.status).toBe(202);
        expect(h.mails[0]!.link).toBe(`${SITE}/en/change-email/#tok:new%2Bx%40example.com`);
    });

    test("mail flows are off without a mailer, and the config says so", async () => {
        const h = harness({});
        const config = await (await h.send("/api/account/config")).json();
        expect(config).toEqual({ discord: true, mail: true, turnstileSiteKey: "site-key" });
        const off = createApp({
            getReleases: async () => {
                throw new Error("unused");
            },
            getStream: async () => [],
            version: "test",
            account: {
                settings: { siteUrl: SITE, sdkUrl: SDK, sdkApiKey: undefined, discord: undefined, turnstileSiteKey: undefined, mail: undefined, mailDryRun: false, timeoutMs: 1 },
                sdk: createSdk({ siteUrl: SITE, sdkUrl: SDK, sdkApiKey: undefined, discord: undefined, turnstileSiteKey: undefined, mail: undefined, mailDryRun: false, timeoutMs: 1 }),
            },
        });
        const res = await off.handle(
            new Request(`${SITE}/api/account/password-reset/request`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ email: "a@b.c" }),
            }),
        );
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ code: "not_configured" });
        const offConfig = await (await off.handle(new Request(`${SITE}/api/account/config`))).json();
        expect(offConfig).toEqual({ discord: false, mail: false, turnstileSiteKey: null });
    });

    test("the fourth reset mail to one address within an hour is rate limited", async () => {
        const h = harness({
            [`POST ${SDK}/password-reset/tokens`]: () =>
                Response.json({ account_id: 7, email: account.email, token: "t", expires_at_ms: 2_000_000 }, { status: 201 }),
        });
        const statuses = [];
        for (let i = 0; i < 4; i++) {
            const res = await h.send("/api/account/password-reset/request", {
                method: "POST",
                json: { email: i % 2 ? account.email.toUpperCase() : account.email },
            });
            statuses.push(res.status);
        }
        expect(statuses).toEqual([202, 202, 202, 429]);
        expect(h.mails).toHaveLength(3);
    });

    test("one client hammering an address doesn't use up everyone else's mail", async () => {
        const h = harness({
            [`POST ${SDK}/password-reset/tokens`]: () =>
                Response.json({ code: "account_not_found", message: "x" }, { status: 404 }),
        });
        const reset = (email: string, ip: string) =>
            h.send("/api/account/password-reset/request", { method: "POST", json: { email }, headers: { "x-real-ip": ip } });
        for (let i = 0; i < 250; i++) await reset("victim@example.com", "198.51.100.1");
        const spray = [];
        for (let i = 0; i < 11; i++) spray.push((await reset(`n${i}@example.com`, "198.51.100.2")).status);
        expect(spray.slice(0, 10).every((s) => s === 202)).toBe(true);
        expect(spray[10]).toBe(429);
        expect((await reset("other@example.com", "198.51.100.3")).status).toBe(202);
        expect(h.calls).toHaveLength(3 + 10 + 1);
    });

    test("a reset mail that fails to send still answers like any other address", async () => {
        const h = harness(
            {
                [`POST ${SDK}/password-reset/tokens`]: () =>
                    Response.json({ account_id: 7, email: account.email, token: "t", expires_at_ms: 2_000_000 }, { status: 201 }),
            },
            {},
            async () => false,
        );
        const res = await h.send("/api/account/password-reset/request", { method: "POST", json: { email: account.email } });
        expect(res.status).toBe(202);
        expect(await res.json()).toEqual({ email: account.email });
    });
});

describe("game sign-in tickets", () => {
    test("a ticket needs the session and the key, and only the ticket comes back", async () => {
        const h = harness({
            [`POST ${SDK}/game-login/tickets`]: () => Response.json({ ticket: "tkt", expires_at_ms: 2 }, { status: 201 }),
        });
        const none = await h.send("/api/account/game-ticket", { method: "POST" });
        expect(none.status).toBe(401);
        expect(h.calls).toHaveLength(0);
        const res = await h.send("/api/account/game-ticket", { method: "POST", headers: { cookie: "os_session=s" } });
        expect(await res.json()).toEqual({ ticket: "tkt" });
        const headers = new Headers(h.calls[0]!.init?.headers);
        expect(headers.get("x-api-key")).toBe("secret-key");
        expect(headers.get("authorization")).toBe("Bearer s");
    });
});

describe("discord sign-in", () => {
    const discordOk = {
        "POST https://discord.com/api/oauth2/token": () => Response.json({ access_token: "dat" }),
        "GET https://discord.com/api/users/@me": () => Response.json({ id: "80351110224678912" }),
    };

    async function start(h: ReturnType<typeof harness>, query: string) {
        const res = await h.send(`/api/auth/discord?${query}`);
        expect(res.status).toBe(302);
        const location = new URL(res.headers.get("location") ?? "");
        const set = res.headers.get("set-cookie") ?? "";
        const state = location.searchParams.get("state") ?? "";
        return { location, cookie: set.split(";")[0]!, state };
    }

    test("signs in, sets the session and lands on the account page", async () => {
        const h = harness({ ...discordOk, [`POST ${SDK}/social/sign-in`]: signedIn });
        const { location, cookie, state } = await start(h, "mode=signin&locale=ko");
        expect(location.origin + location.pathname).toBe("https://discord.com/oauth2/authorize");
        expect(location.searchParams.get("redirect_uri")).toBe(`${SITE}/api/auth/discord/callback`);
        expect(location.searchParams.get("scope")).toBe("identify");
        const res = await h.send(`/api/auth/discord/callback?code=c&state=${state}`, { headers: { cookie } });
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("/ko/account/");
        expect(res.headers.getSetCookie().some((c) => c.startsWith("os_session=web-token"))).toBe(true);
        const social = h.calls.find((c) => c.url.endsWith("/social/sign-in"))!;
        expect(JSON.parse(String(social.init?.body))).toEqual({ provider: "discord", subject: "80351110224678912" });
        expect(new Headers(social.init?.headers).get("x-api-key")).toBe("secret-key");
    });

    test("a state that doesn't match is refused without calling Discord", async () => {
        const h = harness(discordOk);
        const { cookie } = await start(h, "mode=signin&locale=en");
        const res = await h.send("/api/auth/discord/callback?code=c&state=forged", { headers: { cookie } });
        expect(res.headers.get("location")).toBe("/en/login/?error=oauth_expired");
        expect(h.calls).toHaveLength(0);
    });

    test("a deleted account comes back with its purge time and the reactivate flag goes through", async () => {
        const h = harness({
            ...discordOk,
            [`POST ${SDK}/social/sign-in`]: (init) =>
                JSON.parse(String(init?.body)).reactivate
                    ? signedIn()
                    : Response.json(
                          { code: "account_deleted", message: "x", details: { purge_after_ms: 99 } },
                          { status: 403 },
                      ),
        });
        const first = await start(h, "mode=signin&locale=en");
        const refused = await h.send(`/api/auth/discord/callback?code=c&state=${first.state}`, {
            headers: { cookie: first.cookie },
        });
        expect(refused.headers.get("location")).toBe("/en/login/?error=account_deleted&purge_after_ms=99&via=discord");
        const again = await start(h, "mode=signin&locale=en&reactivate=1");
        const ok = await h.send(`/api/auth/discord/callback?code=c&state=${again.state}`, {
            headers: { cookie: again.cookie },
        });
        expect(ok.headers.get("location")).toBe("/en/account/");
    });

    test("linking needs a session and reports a taken identity on the account page", async () => {
        const h = harness({
            ...discordOk,
            [`POST ${SDK}/social/link`]: () => Response.json({ code: "identity_taken", message: "x" }, { status: 409 }),
        });
        const { cookie, state } = await start(h, "mode=link&locale=en");
        const res = await h.send(`/api/auth/discord/callback?code=c&state=${state}`, {
            headers: { cookie: `${cookie}; os_session=s` },
        });
        expect(res.headers.get("location")).toBe("/en/account/?error=identity_taken");
    });

    test("a cancelled consent says so", async () => {
        const h = harness(discordOk);
        const { cookie, state } = await start(h, "mode=game&locale=en");
        const res = await h.send(`/api/auth/discord/callback?error=access_denied&state=${state}`, { headers: { cookie } });
        expect(res.headers.get("location")).toBe("/en/game-login/?error=oauth_cancelled");
    });
});

describe("username", () => {
    test("a rename goes to the service as a PATCH with the session", async () => {
        const h = harness({ [`PATCH ${SDK}/account/username`]: () => Response.json({ username: "kobe" }) });
        const res = await h.send("/api/account/username", {
            method: "POST",
            headers: { cookie: "os_session=s", "content-type": "application/json", origin: SITE },
            body: JSON.stringify({ username: "kobe" }),
        });
        expect(res.status).toBe(200);
        expect(JSON.parse(String(h.calls[0]!.init?.body))).toEqual({ username: "kobe" });
        expect(new Headers(h.calls[0]!.init?.headers).get("authorization")).toBe("Bearer s");
    });
});
