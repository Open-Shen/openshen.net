"use client";

import type { AccountError } from "@openshen/projects";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmt, rich } from "@/i18n/format";
import { accountApi, discordUrl, formatDateTime, isKnownCode } from "@/lib/account";
import { useSite } from "../SiteContext";
import {
    DiscordButton,
    ErrorNotice,
    Field,
    Notice,
    Or,
    Submit,
    focusOnMount,
    formValues,
    useAccountConfig,
    useCleanAddress,
    useSubmit,
} from "./Form";

/** A deleted account found at sign-in: how it signed in decides how it comes back. */
type Deleted = { purgeAfterMs: number | null; via: "password" | "discord"; identifier?: string; password?: string };

/** The Discord callback and sign-out land here with what happened in the query. */
function readLanding(): { error: AccountError | null; deleted: Deleted | null; signedOut: boolean } {
    const query = new URLSearchParams(window.location.search);
    const code = query.get("error");
    const purge = Number(query.get("purge_after_ms")) || null;
    const signedOut = query.has("signed_out");
    if (!isKnownCode(code)) return { error: null, deleted: null, signedOut };
    if (code === "account_deleted" && query.get("via") === "discord") {
        return { error: null, deleted: { purgeAfterMs: purge, via: "discord" }, signedOut };
    }
    return { error: { code, details: purge ? { purge_after_ms: purge } : undefined }, deleted: null, signedOut };
}

export function LoginForm() {
    const { m, locale } = useSite();
    const a = m.account;
    const router = useRouter();
    const config = useAccountConfig();
    const [landing] = useState(readLanding);
    const { busy, error, run } = useSubmit(landing.error);
    const [deleted, setDeleted] = useState<Deleted | null>(landing.deleted);
    const [signedOut, setSignedOut] = useState(landing.signedOut);
    useCleanAddress();

    const toAccount = () => router.push(`/${locale}/account/`);

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { identifier = "", password = "" } = formValues(event);
        setSignedOut(false);
        void run(async () => {
            const result = await accountApi("account/login", { body: { identifier, password } });
            if (result.ok) {
                toAccount();
                return null;
            }
            if (result.error.code === "account_deleted") {
                setDeleted({ purgeAfterMs: result.error.details?.purge_after_ms ?? null, via: "password", identifier, password });
                return null;
            }
            return result.error;
        });
    }

    function reactivate() {
        if (!deleted?.identifier || deleted.password === undefined) return;
        const body = { identifier: deleted.identifier, password: deleted.password };
        void run(async () => {
            const result = await accountApi("account/reactivate", { body });
            if (result.ok) {
                toAccount();
                return null;
            }
            return result.error;
        });
    }

    if (deleted) {
        return (
            <div className="account-form">
                <div className="panel">
                    <h2 className="panel__title" tabIndex={-1} ref={focusOnMount}>
                        {a.deletedHeading}
                    </h2>
                    <p>{deleted.purgeAfterMs ? fmt(a.deletedText, { date: formatDateTime(locale, deleted.purgeAfterMs) }) : m.account.errors.deletedSoon}</p>
                    <ErrorNotice error={error} />
                    <div className="btn-row">
                        {deleted.via === "discord" ? (
                            <DiscordButton href={discordUrl(locale, "signin", true)} label={a.reactivateDiscord} />
                        ) : (
                            <button type="button" className="btn btn--primary" onClick={reactivate} disabled={busy} aria-busy={busy}>
                                {busy ? a.working : a.reactivate}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="account-form">
            {signedOut && <Notice kind="info">{a.signedOut}</Notice>}
            <ErrorNotice error={error} />
            {config?.discord && (
                <>
                    <DiscordButton href={discordUrl(locale, "signin")} label={a.continueWithDiscord} />
                    <Or />
                </>
            )}
            <form className="form" onSubmit={submit}>
                <Field label={a.identifier} name="identifier" autoComplete="username" required maxLength={254} />
                <Field label={a.password} name="password" type="password" autoComplete="current-password" required />
                <div className="btn-row">
                    <Submit busy={busy}>{a.signInSubmit}</Submit>
                    {config?.mail && <Link href={`/${locale}/forgot-password/`}>{a.forgotLink}</Link>}
                </div>
            </form>
            <p className="muted">{rich(a.noAccount, { link: <Link href={`/${locale}/register/`}>{a.createOne}</Link> })}</p>
        </div>
    );
}
