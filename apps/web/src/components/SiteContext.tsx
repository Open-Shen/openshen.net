"use client";

import type { SwitchSystem } from "@openshen/projects";
import {
    createContext,
    use,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import type { Messages } from "@/i18n/messages/en";
import type { Locale } from "@/i18n/locales";
import { detectSystem } from "@/lib/os";
import { isReleasesResponse, type ReleasesState } from "@/lib/release-view";

const RELEASES_URL = process.env.NEXT_PUBLIC_RELEASES_URL ?? "/api/releases";

interface Site {
    locale: Locale;
    m: Messages;
    /** The system switch's choice. Windows until script runs (section 6.16, "Scripts off"). */
    system: SwitchSystem;
    setSystem: (system: SwitchSystem) => void;
    /** True once script has run on the page. */
    scripted: boolean;
    releases: ReleasesState;
    /** Announce a copy result through the one persistent status region (section 6.18). */
    announce: (text: string) => void;
}

const SiteContext = createContext<Site | null>(null);

export function useSite(): Site {
    const site = use(SiteContext);
    if (!site) throw new Error("useSite outside SiteProvider");
    return site;
}

const noSubscription = () => () => {};

// Release details are fetched once per page load and shared by every page the reader visits.
let releasesPromise: Promise<ReleasesState> | undefined;
function fetchReleases(): Promise<ReleasesState> {
    releasesPromise ??= fetch(RELEASES_URL, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
    })
        .then(async (res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data: unknown = await res.json();
            if (!isReleasesResponse(data)) throw new Error("Unexpected answer");
            return { state: "loaded", data } as const;
        })
        .catch((error: unknown) => {
            console.warn("[openshen] release details failed to load:", error);
            return { state: "failed" } as const;
        });
    return releasesPromise;
}

export function SiteProvider({
    locale,
    messages,
    children,
}: {
    locale: Locale;
    messages: Messages;
    children: ReactNode;
}) {
    // The server-rendered page is the scripts-off page: no detection, Windows labels (6.16).
    const scripted = useSyncExternalStore(noSubscription, () => true, () => false);
    const detected = useSyncExternalStore(
        noSubscription,
        () => detectSystem(navigator.userAgent),
        () => "windows" as const,
    );
    const [choice, setChoice] = useState<SwitchSystem | null>(null);
    const system = choice ?? detected;
    const setSystem = useCallback((next: SwitchSystem) => setChoice(next), []);
    const [releases, setReleases] = useState<ReleasesState>({ state: "loading" });
    const [status, setStatus] = useState("");
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => {
        let live = true;
        void fetchReleases().then((state) => {
            if (live) setReleases(state);
        });
        return () => {
            live = false;
        };
    }, []);

    // Clear, then fill 100ms later, so a repeated message is announced again.
    const announce = useCallback((text: string) => {
        setStatus("");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setStatus(text), 100);
    }, []);

    const value = useMemo(
        () => ({ locale, m: messages, system, setSystem, scripted, releases, announce }),
        [locale, messages, system, setSystem, scripted, releases, announce],
    );

    return (
        <SiteContext value={value}>
            {children}
            <p className="visually-hidden" role="status">
                {status}
            </p>
        </SiteContext>
    );
}
