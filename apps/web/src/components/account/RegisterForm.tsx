"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { rich } from "@/i18n/format";
import { accountApi, discordUrl } from "@/lib/account";
import { useSite } from "../SiteContext";
import { DiscordButton, ErrorNotice, Field, Notice, Or, Submit, formValues, useAccountConfig, useSubmit } from "./Form";
import { Turnstile } from "./Turnstile";

export function RegisterForm() {
    const { m, locale } = useSite();
    const a = m.account;
    const router = useRouter();
    const config = useAccountConfig();
    const { busy, error, run } = useSubmit();
    const [captcha, setCaptcha] = useState<string | null>(null);
    const [captchaMissing, setCaptchaMissing] = useState(false);
    const [resetKey, setResetKey] = useState(0);
    const siteKey = config?.turnstileSiteKey ?? null;
    const onToken = useCallback((token: string | null) => {
        setCaptcha(token);
        if (token) setCaptchaMissing(false);
    }, []);

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { username = "", email = "", password = "" } = formValues(event);
        if (siteKey && !captcha) {
            setCaptchaMissing(true);
            return;
        }
        void run(async () => {
            const body = { username: username.trim(), password, ...(email.trim() ? { email: email.trim() } : {}), ...(captcha ? { captcha } : {}) };
            const result = await accountApi("account/register", { body });
            if (result.ok) {
                router.push(`/${locale}/account/`);
                return null;
            }
            // Turnstile tokens are single use, so any refusal needs a fresh check.
            if (siteKey) setResetKey((k) => k + 1);
            return result.error;
        });
    }

    return (
        <div className="account-form">
            <ErrorNotice error={error} />
            {captchaMissing && <Notice kind="error">{a.captchaMissing}</Notice>}
            <form className="form" onSubmit={submit}>
                <Field
                    label={a.username}
                    hint={a.usernameHint}
                    name="username"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={64}
                    autoCapitalize="none"
                    spellCheck={false}
                />
                <Field label={a.emailOptional} hint={config?.mail ? a.emailHint : undefined} name="email" type="email" autoComplete="email" maxLength={254} />
                <Field
                    label={a.password}
                    hint={a.passwordHint}
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                />
                {siteKey && <Turnstile siteKey={siteKey} resetKey={resetKey} onToken={onToken} />}
                <div className="btn-row">
                    <Submit busy={busy}>{a.registerSubmit}</Submit>
                </div>
            </form>
            {config?.discord && (
                <>
                    <Or />
                    <DiscordButton href={discordUrl(locale, "signin")} label={a.continueWithDiscord} />
                </>
            )}
            <p className="muted">{rich(a.haveAccount, { link: <Link href={`/${locale}/login/`}>{a.signInLink}</Link> })}</p>
        </div>
    );
}
