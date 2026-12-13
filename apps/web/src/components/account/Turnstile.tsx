"use client";

import { useEffect, useRef, useState } from "react";
import { useSite } from "../SiteContext";

interface TurnstileApi {
    render(el: HTMLElement, options: Record<string, unknown>): string;
    reset(id: string): void;
    remove(id: string): void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | undefined;

function loadTurnstile(): Promise<TurnstileApi> {
    loading ??= new Promise<TurnstileApi>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = SCRIPT;
        script.async = true;
        script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")));
        script.onerror = () => {
            loading = undefined;
            script.remove();
            reject(new Error("turnstile blocked"));
        };
        document.head.append(script);
    });
    return loading;
}

/** Cloudflare's human check. Bump `resetKey` after a submit: each token works once. */
export function Turnstile({
    siteKey,
    resetKey,
    onToken,
}: {
    siteKey: string;
    resetKey: number;
    onToken: (token: string | null) => void;
}) {
    const { m } = useSite();
    const box = useRef<HTMLDivElement>(null);
    const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);
    const callback = useRef(onToken);
    const [failed, setFailed] = useState(false);
    const [verified, setVerified] = useState(false);

    useEffect(() => {
        callback.current = (token) => {
            setVerified(token !== null);
            onToken(token);
        };
    }, [onToken]);

    useEffect(() => {
        let live = true;
        loadTurnstile().then(
            (api) => {
                if (!live || !box.current) return;
                const id = api.render(box.current, {
                    sitekey: siteKey,
                    theme: "auto",
                    size: "flexible",
                    callback: (token: string) => callback.current(token),
                    "expired-callback": () => callback.current(null),
                    "error-callback": () => callback.current(null),
                });
                widget.current = { api, id };
            },
            () => live && setFailed(true),
        );
        return () => {
            live = false;
            if (widget.current) widget.current.api.remove(widget.current.id);
            widget.current = null;
        };
    }, [siteKey]);

    useEffect(() => {
        if (resetKey === 0 || !widget.current) return;
        widget.current.api.reset(widget.current.id);
        callback.current(null);
    }, [resetKey]);

    return (
        <div className="field" hidden={verified}>
            <div ref={box} className="turnstile" />
            {failed && <p className="field__hint field__hint--error">{m.account.captchaUnavailable}</p>}
        </div>
    );
}
