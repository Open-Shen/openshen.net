import { isAccountError, sdkErrorCodes, siteErrorCodes, type AccountError, type AccountErrorCode } from "@openshen/projects";
import { fmt } from "@/i18n/format";
import { localeInfo, type Locale } from "@/i18n/locales";
import type { Messages } from "@/i18n/messages/en";

export type Result<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: AccountError };

/** Calls the site's own account routes; the session rides along in an httpOnly cookie. */
export async function accountApi<T = unknown>(
    path: string,
    { method = "POST", body }: { method?: "GET" | "POST" | "DELETE"; body?: unknown } = {},
): Promise<Result<T>> {
    let res: Response;
    try {
        res = await fetch(`/api/${path}`, {
            method,
            credentials: "same-origin",
            headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(30_000),
        });
    } catch {
        return { ok: false, status: 0, error: { code: "network" } };
    }
    const data: unknown = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return { ok: true, status: res.status, data: data as T };
    // NGINX or a proxy in between can answer without our body.
    const error: AccountError = isAccountError(data) ? data : { code: res.status >= 500 ? "unavailable" : "bad_request" };
    return { ok: false, status: res.status, error };
}

export function formatDateTime(locale: Locale, ms: number): string {
    return new Intl.DateTimeFormat(localeInfo[locale].intl, { dateStyle: "long", timeStyle: "short" }).format(new Date(ms));
}

function formatWait(locale: Locale, seconds: number): string {
    const intl = localeInfo[locale].intl;
    const unit = (value: number, u: "second" | "minute" | "hour") =>
        new Intl.NumberFormat(intl, { style: "unit", unit: u, unitDisplay: "long" }).format(value);
    if (seconds < 60) return unit(Math.max(1, Math.ceil(seconds)), "second");
    if (seconds < 5400) return unit(Math.ceil(seconds / 60), "minute");
    return unit(Math.ceil(seconds / 3600), "hour");
}

/** One sentence for the player, for every code the service or our routes can answer. */
export function errorText(m: Messages, locale: Locale, error: AccountError): string {
    const e = m.account.errors;
    const d = error.details ?? {};
    switch (error.code) {
        case "rate_limited":
            return d.retry_after_secs ? fmt(e.rate_limited, { wait: formatWait(locale, d.retry_after_secs) }) : e.rateLimitedSoon;
        case "invalid_password":
            return fmt(e.invalid_password, { min: d.min_chars ?? 8, max: d.max_chars ?? 128 });
        case "account_banned":
            return d.permanent || !d.until_ms ? e.bannedPermanently : fmt(e.account_banned, { date: formatDateTime(locale, d.until_ms) });
        case "account_deleted":
            return d.purge_after_ms ? fmt(e.account_deleted, { date: formatDateTime(locale, d.purge_after_ms) }) : e.deletedSoon;
        default: {
            const code: AccountErrorCode = error.code;
            return e[code];
        }
    }
}

const knownCodes = new Set<string>([...sdkErrorCodes, ...siteErrorCodes]);

/** Codes arrive in the address from the Discord callback, so anyone can type one. */
export function isKnownCode(code: string | null): code is AccountErrorCode {
    return code !== null && knownCodes.has(code);
}

/** Mail links carry `#<token>`, or `#<token>:<new address>` for an email change. */
export function linkFromHash(hash = window.location.hash): { token: string; email: string } | null {
    const [raw = "", rawEmail = ""] = hash.slice(1).split(":");
    const token = decode(raw).trim();
    return token ? { token, email: decode(rawEmail) } : null;
}

function decode(part: string): string {
    try {
        return decodeURIComponent(part);
    } catch {
        return "";
    }
}

export function providerName(m: Messages, provider: string): string {
    return provider === "discord" ? m.account.providerDiscord : provider;
}

/** The game's local listener: exactly `http://127.0.0.1:<port>/callback/`, anything else is refused. */
export function gameCallback(raw: string | null): string | null {
    const match = /^http:\/\/127\.0\.0\.1:([1-9][0-9]{0,4})\/callback\/$/.exec(raw ?? "");
    return match && Number(match[1]) <= 65535 ? raw : null;
}

/** Hands the ticket to the game; false if the game turned it down. */
export async function deliverTicket(url: string): Promise<boolean> {
    let res: Response;
    try {
        // No timeout: it waits on the local-network prompt, and a retry would spend the ticket twice.
        res = await fetch(url, { mode: "cors", cache: "no-store" });
    } catch {
        // The browser wouldn't let us reach the game, so we go there instead.
        window.location.assign(url);
        return true;
    }
    return res.ok;
}

export function discordUrl(locale: Locale, mode: "signin" | "link" | "game", reactivate = false): string {
    const query = new URLSearchParams({ mode, locale });
    if (reactivate) query.set("reactivate", "1");
    return `/api/auth/discord?${query}`;
}
