"use client";

import type { Account, AccountError } from "@openshen/projects";
import { useCallback, useEffect, useRef, useState } from "react";
import { fmt } from "@/i18n/format";
import { accountApi, deliverTicket, discordUrl, gameCallback } from "@/lib/account";
import { useSite } from "../SiteContext";
import {
    DeletedPanel,
    DiscordButton,
    ErrorNotice,
    Field,
    Notice,
    Or,
    Submit,
    focusOnMount,
    formValues,
    landingError,
    useAccountConfig,
    useCleanAddress,
    type Deleted,
} from "./Form";

const STORED = "openshen.game-callback";

type Stage =
    | { kind: "checking" }
    | { kind: "signed-out" }
    | { kind: "signed-in"; account: Account }
    | { kind: "sending" }
    | { kind: "done" }
    | { kind: "rejected" };

/** The game's callback survives the Discord round trip in this tab only. */
function readLanding(): { callback: string | null; error: AccountError | null; deleted: Deleted | null; resume: boolean } {
    const query = new URLSearchParams(window.location.search);
    const landed = landingError(query);
    if (query.has("callback")) {
        const callback = gameCallback(query.get("callback"));
        if (callback) sessionStorage.setItem(STORED, callback);
        else sessionStorage.removeItem(STORED);
        return { callback, ...landed, resume: false };
    }
    return { callback: gameCallback(sessionStorage.getItem(STORED)), ...landed, resume: query.has("continue") };
}

export function GameLogin() {
    const { m, locale } = useSite();
    const a = m.account;
    const config = useAccountConfig();
    const [landing] = useState(readLanding);
    // Back from Discord we send once on our own; after that only a click does.
    const resume = useRef(landing.resume);
    const [stage, setStage] = useState<Stage>({ kind: "checking" });
    const [error, setError] = useState<AccountError | null>(landing.error);
    const [deleted, setDeleted] = useState<Deleted | null>(landing.deleted);
    const [busy, setBusy] = useState(false);
    // Focus follows the player's own moves only, not the first render.
    const [acted, setActed] = useState(false);
    useCleanAddress();

    const send = useCallback(
        async (callback: string) => {
            setActed(true);
            setStage({ kind: "sending" });
            setError(null);
            const result = await accountApi<{ ticket: string }>("account/game-ticket");
            if (!result.ok) {
                setError(result.error);
                setStage({ kind: result.error.code === "invalid_session" ? "signed-out" : "checking" });
                return;
            }
            const accepted = await deliverTicket(`${callback}?token=${encodeURIComponent(result.data.ticket)}`);
            sessionStorage.removeItem(STORED);
            setStage({ kind: accepted ? "done" : "rejected" });
        },
        [],
    );

    const check = useCallback(async () => {
        const resuming = resume.current;
        resume.current = false;
        const me = await accountApi<{ account: Account }>("account/me", { method: "GET" });
        if (!me.ok) {
            if (me.error.code !== "invalid_session") setError(me.error);
            setStage({ kind: "signed-out" });
            return;
        }
        if (resuming && landing.callback) {
            void send(landing.callback);
        } else {
            setStage({ kind: "signed-in", account: me.data.account });
        }
    }, [landing, send]);

    useEffect(() => {
        if (landing.callback && stage.kind === "checking") void Promise.resolve().then(check);
    }, [landing.callback, stage.kind, check]);

    if (!landing.callback) return <Notice kind="error">{a.gameBadLink}</Notice>;
    const callback = landing.callback;

    function signIn(event: React.FormEvent<HTMLFormElement>) {
        const { identifier = "", password = "" } = formValues(event);
        setBusy(true);
        setError(null);
        void accountApi("account/login", { body: { identifier, password } }).then(async (result) => {
            setBusy(false);
            if (result.ok) await send(callback);
            else if (result.error.code === "account_deleted") {
                setDeleted({ purgeAfterMs: result.error.details?.purge_after_ms ?? null, via: "password", identifier, password });
            } else setError(result.error);
        });
    }

    function reactivate() {
        if (!deleted?.identifier || deleted.password === undefined) return;
        setBusy(true);
        setError(null);
        void accountApi("account/reactivate", { body: { identifier: deleted.identifier, password: deleted.password } }).then(async (result) => {
            setBusy(false);
            if (result.ok) {
                setDeleted(null);
                await send(callback);
            } else setError(result.error);
        });
    }

    function otherAccount() {
        void accountApi("account/logout").then(() => {
            setActed(true);
            setStage({ kind: "signed-out" });
        });
    }

    if (stage.kind === "done") return <Notice kind="success">{a.gameDone}</Notice>;
    if (stage.kind === "rejected") return <Notice kind="error">{a.gameRejected}</Notice>;
    if (stage.kind === "checking" || stage.kind === "sending") {
        return (
            <div className="account-form" aria-busy={stage.kind === "checking"}>
                <ErrorNotice error={error} />
                {stage.kind === "sending" ? (
                    <p className="muted" tabIndex={-1} ref={focusOnMount}>
                        {a.gameSending}
                    </p>
                ) : (
                    <p className="muted">{a.loading}</p>
                )}
            </div>
        );
    }

    if (deleted) return <DeletedPanel deleted={deleted} mode="game" busy={busy} error={error} onReactivate={reactivate} />;

    return (
        <div className="account-form">
            <ErrorNotice error={error} />
            <p className="muted small">{a.gameLocalNetwork}</p>
            {stage.kind === "signed-in" ? (
                <>
                    <p>{fmt(a.gameSignedInAs, { username: stage.account.username })}</p>
                    <div className="btn-row">
                        <button type="button" className="btn btn--primary" onClick={() => void send(callback)} ref={acted ? focusOnMount : undefined}>
                            {a.gameContinue}
                        </button>
                        <button type="button" className="btn btn--secondary" onClick={otherAccount}>
                            {a.gameOtherAccount}
                        </button>
                    </div>
                </>
            ) : (
                <>
                    {config?.discord && (
                        <>
                            <DiscordButton href={discordUrl(locale, "game")} label={a.continueWithDiscord} />
                            <Or />
                        </>
                    )}
                    <form className="form" onSubmit={signIn}>
                        <Field label={a.identifier} name="identifier" autoComplete="username" required maxLength={254} autoFocus={acted} />
                        <Field label={a.password} name="password" type="password" autoComplete="current-password" required />
                        <div className="btn-row">
                            <Submit busy={busy}>{a.signInSubmit}</Submit>
                        </div>
                    </form>
                </>
            )}
        </div>
    );
}
