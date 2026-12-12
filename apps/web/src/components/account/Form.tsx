"use client";

import type { AccountConfig, AccountError } from "@openshen/projects";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { fmt } from "@/i18n/format";
import { accountApi, discordUrl, errorText, formatDateTime, isKnownCode } from "@/lib/account";
import { Icon } from "../Icon";
import { useSite } from "../SiteContext";

export function Field({
    label,
    hint,
    ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
    const id = useId();
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
            {hint && (
                <p id={`${id}-hint`} className="field__hint">
                    {hint}
                </p>
            )}
        </div>
    );
}

/** Errors interrupt (role=alert); confirmations go through the site's one live status region. */
export function Notice({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
    const { announce } = useSite();
    const body = useRef<HTMLDivElement>(null);
    const said = useRef("");
    // Screen readers skip a live region that mounts with its text already in it.
    useEffect(() => {
        const text = kind === "error" ? "" : (body.current?.textContent ?? "");
        if (text && text !== said.current) announce(text);
        said.current = text;
    });
    return (
        <div className={`notice notice--${kind}`} role={kind === "error" ? "alert" : undefined}>
            <Icon name={kind === "error" ? "warning-circle" : kind === "success" ? "check-circle" : "info"} />
            <div ref={body}>{children}</div>
        </div>
    );
}

/** A ref for whatever replaces a form, so focus doesn't fall back to the page. */
export const focusOnMount = (element: HTMLElement | null) => element?.focus();

/** A deleted account found at sign-in: how it signed in decides how it comes back. */
export type Deleted = { purgeAfterMs: number | null; via: "password" | "discord"; identifier?: string; password?: string };

/** The Discord callback lands with what happened in the query. */
export function landingError(query: URLSearchParams): { error: AccountError | null; deleted: Deleted | null } {
    const code = query.get("error");
    const purge = Number(query.get("purge_after_ms")) || null;
    if (!isKnownCode(code)) return { error: null, deleted: null };
    if (code === "account_deleted" && query.get("via") === "discord") {
        return { error: null, deleted: { purgeAfterMs: purge, via: "discord" } };
    }
    return { error: { code, details: purge ? { purge_after_ms: purge } : undefined }, deleted: null };
}

export function DeletedPanel({
    deleted,
    mode,
    busy,
    error,
    onReactivate,
}: {
    deleted: Deleted;
    mode: "signin" | "game";
    busy: boolean;
    error: AccountError | null;
    onReactivate: () => void;
}) {
    const { m, locale } = useSite();
    const a = m.account;
    return (
        <div className="account-form">
            <div className="panel">
                <h2 className="panel__title" tabIndex={-1} ref={focusOnMount}>
                    {a.deletedHeading}
                </h2>
                <p>{deleted.purgeAfterMs ? fmt(a.deletedText, { date: formatDateTime(locale, deleted.purgeAfterMs) }) : a.errors.deletedSoon}</p>
                <ErrorNotice error={error} />
                <div className="btn-row">
                    {deleted.via === "discord" ? (
                        <DiscordButton href={discordUrl(locale, mode, true)} label={a.reactivateDiscord} />
                    ) : (
                        <button type="button" className="btn btn--primary" onClick={onReactivate} disabled={busy} aria-busy={busy}>
                            {busy ? a.working : a.reactivate}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export function ErrorNotice({ error }: { error: AccountError | null }) {
    const { m, locale } = useSite();
    return error ? <Notice kind="error">{errorText(m, locale, error)}</Notice> : null;
}

export function Submit({ busy, children, danger = false }: { busy: boolean; children: ReactNode; danger?: boolean }) {
    const { m } = useSite();
    return (
        <button type="submit" className={danger ? "btn btn--danger" : "btn btn--primary"} disabled={busy} aria-busy={busy}>
            {busy ? m.account.working : children}
        </button>
    );
}

/** Account forms need script and read the address, so they only render in the browser. */
export function ClientOnly({ children }: { children: ReactNode }) {
    const { m, scripted } = useSite();
    return scripted ? children : <p className="muted">{m.account.loading}</p>;
}

export function DiscordButton({ href, label }: { href: string; label: string }) {
    return (
        <a className="btn btn--discord" href={href}>
            <Icon name="discord-logo" />
            {label}
        </a>
    );
}

export function Or() {
    const { m } = useSite();
    return <p className="or">{m.account.or}</p>;
}

let configPromise: Promise<AccountConfig | null> | undefined;

/** What this deployment can do; null until it loads, and stays null if it can't. */
export function useAccountConfig(): AccountConfig | null | undefined {
    const [config, setConfig] = useState<AccountConfig | null | undefined>(undefined);
    useEffect(() => {
        configPromise ??= accountApi<AccountConfig>("account/config", { method: "GET" }).then((r) => {
            // A failed load isn't kept, so the next page asks again.
            if (!r.ok) configPromise = undefined;
            return r.ok ? r.data : null;
        });
        let live = true;
        void configPromise.then((c) => live && setConfig(c));
        return () => {
            live = false;
        };
    }, []);
    return config;
}

/** Runs one form submission at a time and keeps its error; a dead session goes to sign-in. */
export function useSubmit(initialError: AccountError | null = null) {
    const { locale } = useSite();
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<AccountError | null>(initialError);
    const running = useRef(false);
    async function run(task: () => Promise<AccountError | null>) {
        if (running.current) return;
        running.current = true;
        setBusy(true);
        setError(null);
        try {
            const failed = await task();
            if (failed?.code === "invalid_session") router.replace(`/${locale}/login/`);
            setError(failed);
        } finally {
            running.current = false;
            setBusy(false);
        }
    }
    return { busy, error, setError, run };
}

/** Drops the query and fragment once read, so a reload or a shared address doesn't replay them. */
export function useCleanAddress() {
    useEffect(() => {
        if (window.location.search || window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    }, []);
}

/** Values of a submitted form by input name. */
export function formValues(event: React.FormEvent<HTMLFormElement>): Record<string, string> {
    event.preventDefault();
    const out: Record<string, string> = {};
    for (const [key, value] of new FormData(event.currentTarget)) if (typeof value === "string") out[key] = value;
    return out;
}
