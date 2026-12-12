/**
 * An in-memory stand-in for the account service's `/api/v1`, for working on the account pages
 * without the Rust server. Errors follow the published spec's codes.
 *
 *   bun apps/api/scripts/mock-sdk.ts                  # http://127.0.0.1:4020/api/v1
 *   SDK_API_URL=http://127.0.0.1:4020/api/v1 SDK_API_KEY=mock-key bun apps/api/src/index.ts
 *
 * MOCK_BANNED=1 bans every new account; MOCK_CAPTCHA=1 refuses registration without a captcha.
 */
const port = Number(process.env.MOCK_PORT ?? 4020);
const host = process.env.MOCK_HOST ?? "127.0.0.1";
const KEY = process.env.SDK_API_KEY ?? "mock-key";
const GRACE_MS = 7 * 24 * 3600_000;

interface Row {
    id: number;
    username: string;
    email: string | null;
    verified: boolean;
    password: string;
    created: number;
    deletedAt: number | null;
}

const accounts: Row[] = [];
const sessions = new Map<string, number>();
const oneTime = new Map<string, { id: number; kind: string; email: string }>();
const identities: Array<{ provider: string; subject: string; id: number; at: number }> = [];

const token = () => crypto.randomUUID().replaceAll("-", "");
const fail = (status: number, code: string, details?: object) => Response.json({ code, message: code, ...(details ? { details } : {}) }, { status });

function view(a: Row) {
    return {
        id: a.id,
        username: a.username,
        email: a.email,
        email_verified: a.verified,
        has_password: a.password !== "",
        username_chosen: !a.username.startsWith("discord-"),
        created_at_ms: a.created,
        ban: process.env.MOCK_BANNED ? { permanent: false, until_ms: Date.now() + 86_400_000, reason: "Testing bans" } : null,
        deletion: a.deletedAt ? { deleted_at_ms: a.deletedAt, purge_after_ms: a.deletedAt + GRACE_MS } : null,
    };
}

function signIn(a: Row, status = 200, extra: object = {}) {
    const t = token();
    sessions.set(t, a.id);
    return Response.json({ ...extra, account: view(a), session: { token: t, expires_at_ms: Date.now() + 7 * 86_400_000 } }, { status });
}

function find(identifier: string) {
    const lower = identifier.toLowerCase();
    return accounts.find((a) => a.username.toLowerCase() === lower || a.email?.toLowerCase() === lower);
}

function issue(id: number, kind: string, email: string) {
    const t = token();
    oneTime.set(t, { id, kind, email });
    return Response.json({ account_id: id, email, token: t, expires_at_ms: Date.now() + 3600_000 }, { status: 201 });
}

function redeem(kind: string, t: string) {
    const entry = oneTime.get(t);
    if (!entry || entry.kind !== kind) return undefined;
    oneTime.delete(t);
    return entry;
}

const badPassword = (p: string) => p.length < 8 || p.length > 128;

async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/server.json") {
        const origin = `http://${host}:${port}`;
        return Response.json({ sdkServer: origin, dispatchServer: origin, dispatchKey: "mock" });
    }
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const body = (req.method === "POST" || req.method === "PATCH" ? await req.json().catch(() => ({})) : {}) as Record<string, any>;
    const bearer = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const me = accounts.find((a) => a.id === sessions.get(bearer ?? ""));
    const keyOk = req.headers.get("x-api-key") === KEY;
    const route = `${req.method} ${path}`;
    const needsKey = ["/game-login/tickets", "/password-reset/tokens", "/email/verification-tokens", "/email/change-tokens", "/social/sign-in", "/social/link"];
    if (needsKey.includes(path) && !keyOk) return fail(401, "invalid_api_key");

    switch (route) {
        case "POST /register": {
            if (!body.captcha && process.env.MOCK_CAPTCHA) return fail(400, "captcha_failed");
            if (!/^[\w.@+-]{3,64}$/.test(body.username ?? "")) return fail(400, "invalid_username", { reason: "bad characters" });
            if (badPassword(body.password ?? "")) return fail(400, "invalid_password", { min_chars: 8, max_chars: 128 });
            if (body.email && !body.email.includes("@")) return fail(400, "invalid_email");
            if (find(body.username)) return fail(409, "username_taken");
            if (body.email && find(body.email)) return fail(409, "email_taken");
            const row: Row = { id: accounts.length + 1, username: body.username, email: body.email ?? null, verified: false, password: body.password, created: Date.now(), deletedAt: null };
            accounts.push(row);
            return signIn(row, 201);
        }
        case "POST /login":
        case "POST /account/reactivate": {
            const a = find(body.identifier ?? "");
            if (!a || a.password === "" || a.password !== body.password) return fail(401, "invalid_credentials");
            if (a.deletedAt && route === "POST /login") return fail(403, "account_deleted", { purge_after_ms: a.deletedAt + GRACE_MS });
            a.deletedAt = null;
            return signIn(a);
        }
        case "POST /password-reset/tokens": {
            const a = find(body.email ?? "");
            if (!a || a.email?.toLowerCase() !== body.email?.toLowerCase()) return fail(404, "account_not_found");
            if (a.deletedAt) return fail(403, "account_deleted", { purge_after_ms: a.deletedAt + GRACE_MS });
            return issue(a.id, "reset", a.email!);
        }
        case "POST /password-reset": {
            if (badPassword(body.new_password ?? "")) return fail(400, "invalid_password", { min_chars: 8, max_chars: 128 });
            const entry = redeem("reset", body.token ?? "");
            const a = accounts.find((x) => x.id === entry?.id);
            if (!a) return fail(400, "invalid_token");
            a.password = body.new_password;
            a.verified = true;
            return new Response(null, { status: 204 });
        }
        case "POST /email/verify":
        case "POST /email/change": {
            const entry = redeem(path === "/email/verify" ? "verify" : "change", body.token ?? "");
            const a = accounts.find((x) => x.id === entry?.id);
            if (!a || !entry) return fail(400, "invalid_token");
            a.email = entry.email;
            a.verified = true;
            return new Response(null, { status: 204 });
        }
        case "POST /social/sign-in": {
            const linked = identities.find((i) => i.provider === body.provider && i.subject === body.subject);
            let a = accounts.find((x) => x.id === linked?.id);
            if (a?.deletedAt && !body.reactivate) return fail(403, "account_deleted", { purge_after_ms: a.deletedAt + GRACE_MS });
            if (a) {
                a.deletedAt = null;
                return signIn(a, 200, { created: false });
            }
            a = { id: accounts.length + 1, username: `${body.provider}-${token().slice(0, 10)}`, email: null, verified: false, password: "", created: Date.now(), deletedAt: null };
            accounts.push(a);
            identities.push({ provider: body.provider, subject: body.subject, id: a.id, at: Date.now() });
            return signIn(a, 200, { created: true });
        }
    }

    if (!me) return fail(401, "invalid_session");
    switch (route) {
        case "POST /game-login/tickets":
            return Response.json({ ticket: `ticket-${me.id}-${token().slice(0, 8)}`, expires_at_ms: Date.now() + 120_000 }, { status: 201 });
        case "GET /account":
            return Response.json(view(me));
        case "POST /logout":
            sessions.delete(bearer!);
            return new Response(null, { status: 204 });
        case "POST /account/password": {
            if (me.password !== "" && me.password !== body.current_password) return fail(403, "wrong_password");
            if (badPassword(body.new_password ?? "")) return fail(400, "invalid_password", { min_chars: 8, max_chars: 128 });
            me.password = body.new_password;
            for (const [t, id] of sessions) if (id === me.id) sessions.delete(t);
            const t = token();
            sessions.set(t, me.id);
            return Response.json({ session: { token: t, expires_at_ms: Date.now() + 7 * 86_400_000 } });
        }
        case "PATCH /account/username": {
            if (!/^[\w.@+-]{3,64}$/.test(body.username ?? "")) return fail(400, "invalid_username", { reason: "bad characters" });
            const taken = find(body.username);
            if (taken && taken !== me) return fail(409, "username_taken");
            me.username = body.username.toLowerCase();
            return Response.json(view(me));
        }
        case "POST /account/delete": {
            if (me.password !== "" && me.password !== body.current_password) return fail(403, "wrong_password");
            me.deletedAt = Date.now();
            for (const [t, id] of sessions) if (id === me.id) sessions.delete(t);
            return Response.json(view(me), { status: 202 });
        }
        case "POST /email/verification-tokens":
            if (!me.email) return fail(409, "no_email");
            if (me.verified) return fail(409, "email_already_verified");
            return issue(me.id, "verify", me.email);
        case "POST /email/change-tokens":
            if (me.password !== "" && me.password !== body.current_password) return fail(403, "wrong_password");
            if (!body.new_email?.includes("@")) return fail(400, "invalid_email");
            if (find(body.new_email)) return fail(409, "email_taken");
            return issue(me.id, "change", body.new_email);
        case "POST /social/link": {
            const other = identities.find((i) => i.provider === body.provider && i.subject === body.subject);
            if (other && other.id !== me.id) return fail(409, "identity_taken");
            if (!other) identities.push({ provider: body.provider, subject: body.subject, id: me.id, at: Date.now() });
            return Response.json({ provider: body.provider, subject: body.subject, linked_at_ms: Date.now() }, { status: 201 });
        }
        case "GET /account/identities":
            return Response.json({
                identities: identities
                    .filter((i) => i.id === me.id)
                    .map((i) => ({ provider: i.provider, subject: i.subject, linked_at_ms: i.at })),
            });
    }
    const unlink = path.match(/^\/account\/identities\/([^/]+)\/([^/]+)$/);
    if (req.method === "DELETE" && unlink) {
        const [provider, subject] = [decodeURIComponent(unlink[1]!), decodeURIComponent(unlink[2]!)];
        const index = identities.findIndex((i) => i.id === me.id && i.provider === provider && i.subject === subject);
        if (index < 0) return fail(404, "identity_not_found");
        if (me.password === "" && identities.filter((i) => i.id === me.id).length === 1) return fail(409, "last_sign_in_method");
        identities.splice(index, 1);
        return new Response(null, { status: 204 });
    }
    return fail(404, "not_found");
}

Bun.serve({ hostname: host, port, fetch: handle });
console.log(`[mock-sdk] account service on http://${host}:${port}/api/v1 (api key ${KEY})`);
