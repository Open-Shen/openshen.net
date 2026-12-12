"use client";

import type { AccountErrorCode } from "@openshen/projects";
import Link from "next/link";
import { useState } from "react";
import { fmt } from "@/i18n/format";
import { accountApi, discordUrl, isKnownCode, tokenFromHash } from "@/lib/account";
import { useSite } from "../SiteContext";
import {
    DiscordButton,
    ErrorNotice,
    Field,
    Notice,
    Submit,
    focusOnMount,
    formValues,
    useAccountConfig,
    useCleanAddress,
    useSubmit,
} from "./Form";

export function ForgotForm() {
    const { m, locale } = useSite();
    const a = m.account;
    const config = useAccountConfig();
    const { busy, error, run } = useSubmit();
    const [sent, setSent] = useState<string | null>(null);

    if (config === null || config?.mail === false) return <Notice kind="info">{a.errors.not_configured}</Notice>;

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { email = "" } = formValues(event);
        void run(async () => {
            const result = await accountApi<{ email: string }>("account/password-reset/request", { body: { email, locale } });
            if (!result.ok) return result.error;
            setSent(fmt(a.forgotSent, { email: result.data.email }));
            return null;
        });
    }

    if (sent) return <Notice kind="success">{sent}</Notice>;
    return (
        <div className="account-form">
            <ErrorNotice error={error} />
            <form className="form" onSubmit={submit}>
                <Field label={a.email} name="email" type="email" autoComplete="email" required maxLength={254} />
                <div className="btn-row">
                    <Submit busy={busy}>{a.forgotSubmit}</Submit>
                </div>
            </form>
        </div>
    );
}


/** The redeem pages: reset password, verify email and change email. */
export function RedeemForm({ kind }: { kind: "reset" | "verify" | "change" }) {
    const { m, locale } = useSite();
    const a = m.account;
    const [token] = useState(tokenFromHash);
    const { busy, error, run } = useSubmit();
    useCleanAddress();
    const [done, setDone] = useState(false);

    const path = { reset: "account/password-reset", verify: "account/email/verify", change: "account/email/change" }[kind];
    const submitLabel = { reset: a.resetSubmit, verify: a.verifySubmit, change: a.changeEmailSubmit }[kind];
    const doneText = { reset: a.resetDone, verify: a.verifyDone, change: a.changeEmailDone }[kind];

    if (token === null) {
        return (
            <div className="account-form">
                <Notice kind="error">{a.missingToken}</Notice>
                {kind === "reset" && <Link href={`/${locale}/forgot-password/`}>{a.newLink}</Link>}
            </div>
        );
    }
    if (done) {
        return (
            <div className="account-form">
                <Notice kind="success">{doneText}</Notice>
                <p>
                    <Link
                        className="btn btn--secondary"
                        href={kind === "reset" ? `/${locale}/login/` : `/${locale}/account/`}
                        ref={focusOnMount}
                    >
                        {kind === "reset" ? a.signInLink : a.toAccount}
                    </Link>
                </p>
            </div>
        );
    }

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { new_password = "" } = formValues(event);
        void run(async () => {
            const body = kind === "reset" ? { token, new_password } : { token };
            const result = await accountApi(path, { body });
            if (!result.ok) return result.error;
            setDone(true);
            return null;
        });
    }

    return (
        <div className="account-form">
            <ErrorNotice error={error} />
            {error?.code === "invalid_token" && kind === "reset" && <Link href={`/${locale}/forgot-password/`}>{a.newLink}</Link>}
            <form className="form" onSubmit={submit}>
                {kind === "reset" && (
                    <Field
                        label={a.newPassword}
                        hint={a.passwordHint}
                        name="new_password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        maxLength={128}
                    />
                )}
                <div className="btn-row">
                    <Submit busy={busy}>{submitLabel}</Submit>
                </div>
            </form>
        </div>
    );
}

/** Where the game's social buttons land. The hand-back to the client isn't wired up yet. */
export function GameLogin() {
    const { m, locale } = useSite();
    const config = useAccountConfig();
    const [error] = useState<AccountErrorCode | null>(() => {
        const code = new URLSearchParams(window.location.search).get("error");
        return isKnownCode(code) ? code : null;
    });
    useCleanAddress();
    return (
        <div className="account-form">
            {error && <ErrorNotice error={{ code: error }} />}
            {config?.discord === false ? (
                <Notice kind="info">{m.account.errors.not_configured}</Notice>
            ) : (
                <DiscordButton href={discordUrl(locale, "game")} label={m.account.gameButton} />
            )}
        </div>
    );
}
