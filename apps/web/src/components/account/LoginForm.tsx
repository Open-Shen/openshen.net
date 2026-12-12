"use client";

import type { AccountError } from "@openshen/projects";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { rich } from "@/i18n/format";
import { accountApi, discordUrl } from "@/lib/account";
import { useSite } from "../SiteContext";
import {
    DeletedPanel,
    DiscordButton,
    ErrorNotice,
    Field,
    Notice,
    Or,
    Submit,
    formValues,
    landingError,
    useAccountConfig,
    useCleanAddress,
    useSubmit,
    type Deleted,
} from "./Form";

/** The Discord callback and sign-out land here with what happened in the query. */
function readLanding(): { error: AccountError | null; deleted: Deleted | null; signedOut: boolean } {
    const query = new URLSearchParams(window.location.search);
    return { ...landingError(query), signedOut: query.has("signed_out") };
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

    if (deleted) return <DeletedPanel deleted={deleted} mode="signin" busy={busy} error={error} onReactivate={reactivate} />;

    return (
        <div className="account-form">
            {signedOut && <Notice kind="info">{a.signedOut}</Notice>}
            <ErrorNotice error={error} />
            <form className="form" onSubmit={submit}>
                <Field label={a.identifier} name="identifier" autoComplete="username" required maxLength={254} />
                <Field label={a.password} name="password" type="password" autoComplete="current-password" required />
                <div className="btn-row">
                    <Submit busy={busy}>{a.signInSubmit}</Submit>
                    {config?.mail && <Link href={`/${locale}/forgot-password/`}>{a.forgotLink}</Link>}
                </div>
            </form>
            {config?.discord && (
                <>
                    <Or />
                    <DiscordButton href={discordUrl(locale, "signin")} label={a.continueWithDiscord} />
                </>
            )}
            <p className="muted">{rich(a.noAccount, { link: <Link href={`/${locale}/register/`}>{a.createOne}</Link> })}</p>
        </div>
    );
}
