"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fmt } from "@/i18n/format";
import { accountApi, linkFromHash } from "@/lib/account";
import { useSite } from "../SiteContext";
import {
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


/** The redeem pages: reset asks for a password, verify and change redeem as soon as they load. */
export function RedeemForm({ kind }: { kind: "reset" | "verify" | "change" }) {
    const { m, locale } = useSite();
    const a = m.account;
    const [link] = useState(linkFromHash);
    const { busy, error, run } = useSubmit();
    const [done, setDone] = useState(false);
    const started = useRef(false);
    useCleanAddress();

    const path = { reset: "account/password-reset", verify: "account/email/verify", change: "account/email/change" }[kind];

    const redeem = useCallback(
        (body: Record<string, string>) =>
            run(async () => {
                const result = await accountApi(path, { body });
                if (!result.ok) return result.error;
                setDone(true);
                return null;
            }),
        [path, run],
    );

    useEffect(() => {
        // Strict mode runs effects twice in development, and a token only redeems once.
        if (kind === "reset" || !link || started.current) return;
        started.current = true;
        void Promise.resolve().then(() => redeem({ token: link.token }));
    }, [kind, link, redeem]);

    if (link === null) {
        return (
            <div className="account-form">
                <Notice kind="error">{a.missingToken}</Notice>
                {kind === "reset" && <Link href={`/${locale}/forgot-password/`}>{a.newLink}</Link>}
            </div>
        );
    }
    if (done) {
        // Older change links are a bare token, so there's no address to show.
        const changed = link.email ? fmt(a.changeEmailDone, { email: link.email }) : a.verifyDone;
        const text = { reset: a.resetDone, verify: a.verifyDone, change: changed }[kind];
        return (
            <div className="account-form">
                <Notice kind="success">{text}</Notice>
                <Link className="btn btn--primary" href={`/${locale}/login/`} ref={focusOnMount}>
                    {a.signInLink}
                </Link>
            </div>
        );
    }
    if (kind !== "reset") {
        return (
            <div className="account-form" aria-busy={busy}>
                {!error && <p className="muted">{a.loading}</p>}
                <ErrorNotice error={error} />
                {error?.code === "invalid_token" && <Link href={`/${locale}/login/`}>{a.signInLink}</Link>}
                {error && error.code !== "invalid_token" && (
                    <button type="button" className="btn btn--primary" onClick={() => void redeem({ token: link.token })}>
                        {a.retry}
                    </button>
                )}
            </div>
        );
    }

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { new_password = "" } = formValues(event);
        void redeem({ token: link!.token, new_password });
    }

    return (
        <div className="account-form">
            <ErrorNotice error={error} />
            {error?.code === "invalid_token" && <Link href={`/${locale}/forgot-password/`}>{a.newLink}</Link>}
            <form className="form" onSubmit={submit}>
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
                <div className="btn-row">
                    <Submit busy={busy}>{a.resetSubmit}</Submit>
                </div>
            </form>
        </div>
    );
}
