"use client";

import type { Account, AccountConfig, AccountError, Identity } from "@openshen/projects";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { fmt } from "@/i18n/format";
import { accountApi, discordUrl, formatDateTime, isKnownCode, providerName } from "@/lib/account";
import { Icon } from "../Icon";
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

type Loaded = { account: Account; identities: Identity[] | AccountError };
type Banner = { kind: "success"; text: string } | { kind: "error"; error: AccountError };

/** The Discord link callback lands here with what happened in the query. */
function readBanner(linkedText: string): Banner | null {
    const query = new URLSearchParams(window.location.search);
    const code = query.get("error");
    if (query.get("linked") === "discord") return { kind: "success", text: linkedText };
    return isKnownCode(code) ? { kind: "error", error: { code } } : null;
}

async function fetchAccount(): Promise<Loaded | AccountError> {
    const [me, ids] = await Promise.all([
        accountApi<{ account: Account }>("account/me", { method: "GET" }),
        accountApi<{ identities: Identity[] }>("account/identities", { method: "GET" }),
    ]);
    if (!me.ok) return me.error;
    return { account: me.data.account, identities: ids.ok ? ids.data.identities : ids.error };
}

export function AccountView() {
    const { m, locale } = useSite();
    const a = m.account;
    const router = useRouter();
    const config = useAccountConfig();
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    const [loadError, setLoadError] = useState<AccountError | null>(null);
    const [banner] = useState(() => readBanner(a.linked));
    const [deletedUntil, setDeletedUntil] = useState<number | null>(null);
    useCleanAddress();

    const apply = useCallback(
        (result: Loaded | AccountError) => {
            if ("code" in result) {
                if (result.code === "invalid_session") router.replace(`/${locale}/login/`);
                else setLoadError(result);
                return;
            }
            setLoadError(null);
            setLoaded(result);
        },
        [locale, router],
    );
    const load = useCallback(() => fetchAccount().then(apply), [apply]);

    useEffect(() => {
        void fetchAccount().then(apply);
    }, [apply]);

    if (deletedUntil !== null) {
        return (
            <div className="account">
                <Notice kind="info">{fmt(a.deletedNow, { date: formatDateTime(locale, deletedUntil) })}</Notice>
                <p>
                    <Link className="btn btn--secondary" href={`/${locale}/login/`} ref={focusOnMount}>
                        {a.signInLink}
                    </Link>
                </p>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="account">
                <ErrorNotice error={loadError} />
                <p>
                    <button type="button" className="btn btn--secondary" onClick={() => void load()}>
                        {a.retry}
                    </button>
                </p>
            </div>
        );
    }

    if (!loaded) {
        return (
            <div className="account" aria-busy="true">
                <p className="muted">{a.loading}</p>
            </div>
        );
    }

    const { account, identities } = loaded;
    const autoNamed = account.username_chosen === false;
    return (
        <div className="account">
            {banner?.kind === "success" && <Notice kind="success">{banner.text}</Notice>}
            {banner?.kind === "error" && <ErrorNotice error={banner.error} />}
            <div className="account__grid">
                <Summary account={account} />
                <IdentitiesPanel account={account} identities={identities} config={config} onChanged={load} />
                <UsernamePanel account={account} autoNamed={autoNamed} onChanged={load} />
                {config?.mail && <EmailPanel account={account} />}
                <PasswordPanel account={account} onChanged={load} />
                <DeletePanel account={account} inline={autoNamed} onDeleted={setDeletedUntil} />
            </div>
        </div>
    );
}

function Summary({ account }: { account: Account }) {
    const { m, locale } = useSite();
    const a = m.account;
    const { busy, error, run } = useSubmit();
    const ban = account.ban;

    function signOut() {
        void run(async () => {
            await accountApi("account/logout");
            // A full load: the login page reads its query before a client push has updated it.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign(`/${locale}/login/?signed_out=1`);
            return null;
        });
    }

    return (
        <section className="panel" aria-labelledby="summary-h">
            <div className="panel__head">
                <h2 className="panel__title" id="summary-h">
                    <Icon name="user-circle" />
                    {account.username}
                </h2>
                <button type="button" className="btn btn--secondary btn--sm" onClick={signOut} disabled={busy}>
                    <Icon name="sign-out" />
                    {a.signOut}
                </button>
            </div>
            <ErrorNotice error={error} />
            <dl className="facts">
                <dt>{a.statusHeading}</dt>
                <dd>
                    {ban ? (
                        <span className="badge badge--danger">
                            {ban.permanent || !ban.until_ms ? a.bannedForever : fmt(a.bannedUntil, { date: formatDateTime(locale, ban.until_ms) })}
                        </span>
                    ) : (
                        <span className="badge badge--success">{a.statusActive}</span>
                    )}
                </dd>
                <dt>{a.email}</dt>
                <dd>
                    {account.email ?? a.noEmail}{" "}
                    {account.email && (
                        <span className={account.email_verified ? "badge badge--success" : "badge badge--caution"}>
                            {account.email_verified ? a.verified : a.unverified}
                        </span>
                    )}
                </dd>
                <dt>{a.created}</dt>
                <dd>{formatDateTime(locale, account.created_at_ms)}</dd>
            </dl>
            {ban && (
                <Notice kind="error">
                    {ban.reason && <p>{fmt(a.banReason, { reason: ban.reason })}</p>}
                    <p>{a.banNote}</p>
                </Notice>
            )}
            {account.deletion && (
                <Notice kind="info">{fmt(a.deletedNow, { date: formatDateTime(locale, account.deletion.purge_after_ms) })}</Notice>
            )}
        </section>
    );
}

function UsernamePanel({
    account,
    autoNamed,
    onChanged,
}: {
    account: Account;
    autoNamed: boolean;
    onChanged: () => Promise<void>;
}) {
    const { m } = useSite();
    const a = m.account;
    const { busy, error, run } = useSubmit();
    const [done, setDone] = useState(false);

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { username = "" } = formValues(event);
        setDone(false);
        void run(async () => {
            const result = await accountApi("account/username", { body: { username: username.trim() } });
            if (!result.ok) return result.error;
            setDone(true);
            await onChanged();
            return null;
        });
    }

    if (autoNamed) {
        return (
            <section className="panel panel--row panel--choose" aria-labelledby="username-h">
                <form className="choose" onSubmit={submit}>
                    <h2 className="panel__title" id="username-h">
                        {a.usernameChooseHeading}
                    </h2>
                    <div className="choose__input">
                        <input
                            name="username"
                            aria-labelledby="username-h"
                            autoComplete="username"
                            required
                            minLength={3}
                            maxLength={64}
                            autoCapitalize="none"
                            spellCheck={false}
                        />
                        <Submit busy={busy}>{a.saveUsername}</Submit>
                    </div>
                </form>
                <ErrorNotice error={error} />
            </section>
        );
    }

    return (
        <section className="panel" aria-labelledby="username-h">
            <h2 className="panel__title" id="username-h">
                {a.usernameHeading}
            </h2>
            {done && <Notice kind="success">{a.usernameChanged}</Notice>}
            <ErrorNotice error={error} />
            <form className="form" onSubmit={submit}>
                <Field
                    label={a.username}
                    hint={a.usernameHint}
                    name="username"
                    autoComplete="username"
                    defaultValue={account.username}
                    required
                    minLength={3}
                    maxLength={64}
                    autoCapitalize="none"
                    spellCheck={false}
                />
                <div className="btn-row">
                    <Submit busy={busy}>{a.changeUsername}</Submit>
                </div>
            </form>
        </section>
    );
}

function PasswordPanel({ account, onChanged }: { account: Account; onChanged: () => Promise<void> }) {
    const { m } = useSite();
    const a = m.account;
    const { busy, error, run } = useSubmit();
    const [done, setDone] = useState(false);

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const form = event.currentTarget;
        const { current_password, new_password = "" } = formValues(event);
        setDone(false);
        void run(async () => {
            const body = { new_password, ...(account.has_password ? { current_password: current_password ?? "" } : {}) };
            const result = await accountApi("account/password", { body });
            if (!result.ok) return result.error;
            form.reset();
            setDone(true);
            await onChanged();
            return null;
        });
    }

    return (
        <section className="panel" aria-labelledby="password-h">
            <h2 className="panel__title" id="password-h">
                {a.passwordHeading}
            </h2>
            {!account.has_password && <p className="muted">{a.setPasswordText}</p>}
            {done && <Notice kind="success">{a.passwordChanged}</Notice>}
            <ErrorNotice error={error} />
            <form className="form" onSubmit={submit}>
                {/* Password managers want the username beside a new password. */}
                <input type="text" name="username" autoComplete="username" value={account.username} readOnly hidden />
                {account.has_password && (
                    <Field label={a.currentPassword} name="current_password" type="password" autoComplete="current-password" required />
                )}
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
                    <Submit busy={busy}>{account.has_password ? a.changePassword : a.setPassword}</Submit>
                </div>
            </form>
        </section>
    );
}

function EmailPanel({ account }: { account: Account }) {
    const { m, locale } = useSite();
    const a = m.account;
    const verify = useSubmit();
    const change = useSubmit();
    const [sent, setSent] = useState<string | null>(null);

    function sendVerification() {
        setSent(null);
        void verify.run(async () => {
            const result = await accountApi<{ email: string }>("account/email/verification", { body: { locale } });
            if (!result.ok) return result.error;
            setSent(fmt(a.verificationSent, { email: result.data.email }));
            return null;
        });
    }

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const form = event.currentTarget;
        const { new_email = "", current_password } = formValues(event);
        setSent(null);
        void change.run(async () => {
            const body = { new_email, locale, ...(account.has_password ? { current_password: current_password ?? "" } : {}) };
            const result = await accountApi<{ email: string }>("account/email/change-request", { body });
            if (!result.ok) return result.error;
            form.reset();
            setSent(fmt(a.changeEmailSent, { email: result.data.email }));
            return null;
        });
    }

    return (
        <section className="panel" aria-labelledby="email-h">
            <h2 className="panel__title" id="email-h">
                {a.emailHeading}
            </h2>
            {sent && <Notice kind="success">{sent}</Notice>}
            {account.email && !account.email_verified && (
                <>
                    <ErrorNotice error={verify.error} />
                    <div className="btn-row">
                        <button type="button" className="btn btn--secondary" onClick={sendVerification} disabled={verify.busy}>
                            {verify.busy ? a.working : a.sendVerification}
                        </button>
                    </div>
                </>
            )}
            <ErrorNotice error={change.error} />
            <form className="form" onSubmit={submit}>
                <Field label={a.newEmail} name="new_email" type="email" autoComplete="email" required maxLength={254} />
                {account.has_password && (
                    <Field label={a.currentPassword} name="current_password" type="password" autoComplete="current-password" required />
                )}
                <div className="btn-row">
                    <Submit busy={change.busy}>{account.email ? a.changeEmail : a.addEmail}</Submit>
                </div>
            </form>
        </section>
    );
}

function IdentitiesPanel({
    account,
    identities,
    config,
    onChanged,
}: {
    account: Account;
    identities: Identity[] | AccountError;
    config: AccountConfig | null | undefined;
    onChanged: () => Promise<void>;
}) {
    const { m, locale } = useSite();
    const a = m.account;
    const { busy, error, run } = useSubmit();
    const [done, setDone] = useState<string | null>(null);

    if (!Array.isArray(identities)) {
        return (
            <section className="panel" aria-labelledby="identities-h">
                <h2 className="panel__title" id="identities-h">
                    {a.identitiesHeading}
                </h2>
                <ErrorNotice error={identities} />
            </section>
        );
    }

    const hasDiscord = identities.some((i) => i.provider === "discord");

    function unlink(identity: Identity) {
        setDone(null);
        void run(async () => {
            const path = `account/identities/${encodeURIComponent(identity.provider)}/${encodeURIComponent(identity.subject)}`;
            const result = await accountApi(path, { method: "DELETE" });
            if (!result.ok) return result.error;
            setDone(fmt(a.unlinked, { provider: providerName(m, identity.provider) }));
            await onChanged();
            return null;
        });
    }

    return (
        <section className="panel" aria-labelledby="identities-h">
            <h2 className="panel__title" id="identities-h">
                {a.identitiesHeading}
            </h2>
            {done && <Notice kind="success">{done}</Notice>}
            <ErrorNotice error={error} />
            {identities.length === 0 ? (
                <p className="muted">{a.noIdentities}</p>
            ) : (
                <ul className="identities" role="list">
                    {identities.map((identity) => {
                        const name = providerName(m, identity.provider);
                        // The service refuses this too; we just don't offer it.
                        const last = !account.has_password && identities.length === 1;
                        return (
                            <li key={`${identity.provider}/${identity.subject}`}>
                                <Icon name={identity.provider === "discord" ? "discord-logo" : "user-circle"} />
                                <span>
                                    <strong>{name}</strong>
                                    <span className="muted small"> {fmt(a.linkedOn, { date: formatDateTime(locale, identity.linked_at_ms) })}</span>
                                </span>
                                {!last && (
                                    <button
                                        type="button"
                                        className="btn btn--secondary btn--sm"
                                        onClick={() => unlink(identity)}
                                        disabled={busy}
                                        aria-label={fmt(a.unlinkLabel, { provider: name })}
                                    >
                                        <Icon name="link-break" />
                                        {a.unlink}
                                    </button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            {config?.discord && !hasDiscord && (
                <div className="btn-row">
                    <DiscordButton href={discordUrl(locale, "link")} label={a.linkDiscord} />
                </div>
            )}
        </section>
    );
}

function DeletePanel({
    account,
    inline,
    onDeleted,
}: {
    account: Account;
    inline: boolean;
    onDeleted: (purgeAfterMs: number) => void;
}) {
    const { m } = useSite();
    const a = m.account;
    const { busy, error, run } = useSubmit();

    function submit(event: React.FormEvent<HTMLFormElement>) {
        const { current_password } = formValues(event);
        void run(async () => {
            const body = account.has_password ? { current_password: current_password ?? "" } : {};
            const result = await accountApi<{ account: Account }>("account/delete", { body });
            if (!result.ok) return result.error;
            const purge = result.data.account.deletion?.purge_after_ms ?? Date.now();
            onDeleted(purge);
            return null;
        });
    }

    if (inline) {
        return (
            <section className="panel panel--danger panel--row" aria-labelledby="delete-h">
                <form className="choose" onSubmit={submit}>
                    <h2 className="panel__title" id="delete-h">
                        <Icon name="trash" />
                        {a.deleteHeading}
                    </h2>
                    <div className="choose__input">
                        {account.has_password && (
                            <input
                                name="current_password"
                                type="password"
                                aria-label={a.currentPassword}
                                placeholder={a.currentPassword}
                                autoComplete="current-password"
                                required
                            />
                        )}
                        <label className="check">
                            <input type="checkbox" name="confirm" required />
                            {a.deleteConfirm}
                        </label>
                        <Submit busy={busy} danger>
                            {a.deleteSubmit}
                        </Submit>
                    </div>
                </form>
                <ErrorNotice error={error} />
            </section>
        );
    }

    return (
        <section className="panel panel--danger" aria-labelledby="delete-h">
            <h2 className="panel__title" id="delete-h">
                <Icon name="trash" />
                {a.deleteHeading}
            </h2>
            <p className="muted">{a.deleteText}</p>
            <ErrorNotice error={error} />
            <form className="form" onSubmit={submit}>
                {account.has_password && (
                    <Field label={a.currentPassword} name="current_password" type="password" autoComplete="current-password" required />
                )}
                <label className="check">
                    <input type="checkbox" name="confirm" required />
                    {a.deleteConfirm}
                </label>
                <div className="btn-row">
                    <Submit busy={busy} danger>
                        {a.deleteSubmit}
                    </Submit>
                </div>
            </form>
        </section>
    );
}
