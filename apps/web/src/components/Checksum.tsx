"use client";

import type { SystemId } from "@openshen/projects";
import { useEffect, useId, useRef, useState } from "react";
import { rich } from "@/i18n/format";
import { checkCommand } from "@/lib/os";
import { Icon } from "./Icon";
import { useSite } from "./SiteContext";

/**
 * 6.18 Checksum control. The hash sits in a hint behind a small trigger:
 * hover or keyboard focus shows it; a click or tap copies the hash and keeps it open; a double
 * click copies the check command; Escape, a press outside, or leaving closes it.
 */
export function Checksum({ file, hash, system }: { file: string; hash: string; system: SystemId | null }) {
    const { m, system: chosen, announce } = useSite();
    const id = useId();
    const hintId = `${id}hint`;
    const tipId = `${id}tip`;
    const root = useRef<HTMLSpanElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);

    const [hovered, setHovered] = useState(false);
    const [keyboardFocus, setKeyboardFocus] = useState(false);
    const [pinned, setPinned] = useState(false);
    // After Escape the hint stays shut until the next click, focus or pointer entry.
    const [dismissed, setDismissed] = useState(false);
    const [status, setStatus] = useState<{ text: string; failed: boolean } | null>(null);

    const open = !dismissed && (hovered || keyboardFocus || pinned);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            if (root.current?.querySelector(".checksum__hint")?.contains(document.activeElement)) {
                trigger.current?.focus();
            }
            setPinned(false);
            setDismissed(true);
        };
        const onPress = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setPinned(false);
                setHovered(false);
                setKeyboardFocus(false);
            }
        };
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPress);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPress);
        };
    }, [open]);

    // A file with no system (the client) takes its command from the system switch.
    const command = () => checkCommand(system ?? chosen, file, hash);

    const copy = async (text: string, done: string) => {
        let ok = false;
        try {
            await navigator.clipboard.writeText(text);
            ok = true;
        } catch {
            ok = false;
        }
        const said = ok ? done : m.checksum.failed;
        setStatus({ text: said, failed: !ok });
        announce(said);
    };

    return (
        <span
            className="checksum"
            ref={root}
            data-open={open ? "" : undefined}
            onPointerEnter={(e) => {
                if (e.pointerType === "touch") return;
                setDismissed(false);
                setHovered(true);
            }}
            onPointerLeave={(e) => {
                // A lifted finger fires pointerleave right after a tap; it must not close the hint.
                if (e.pointerType === "touch") return;
                setHovered(false);
                setPinned(false);
            }}
            onFocus={(e) => {
                setDismissed(false);
                if (e.target.matches(":focus-visible")) setKeyboardFocus(true);
            }}
            onBlur={(e) => {
                if (root.current?.contains(e.relatedTarget as Node | null)) return;
                setKeyboardFocus(false);
                setPinned(false);
            }}
        >
            <button
                ref={trigger}
                className="checksum__trigger"
                type="button"
                aria-controls={hintId}
                aria-expanded={open}
                aria-describedby={tipId}
                onClick={() => {
                    setDismissed(false);
                    setPinned(true);
                    void copy(hash, m.checksum.hashCopied);
                }}
                onDoubleClick={() => void copy(command(), m.checksum.commandCopied)}
            >
                <Icon name="fingerprint" />
                {m.checksum.trigger}
                <span className="visually-hidden">
                    {rich(m.checksum.triggerHidden, { file: <span translate="no">{file}</span> })}
                </span>
            </button>
            <span className="checksum__hint" id={hintId}>
                <code translate="no">{hash}</code>
                <span id={tipId}>{m.checksum.instruction}</span>
                <span className="checksum__actions">
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => void copy(hash, m.checksum.hashCopied)}>
                        {m.checksum.copyHash}
                    </button>
                    <button
                        className="btn btn--secondary btn--sm"
                        type="button"
                        onClick={() => void copy(command(), m.checksum.commandCopied)}
                    >
                        {m.checksum.copyCommand}
                    </button>
                </span>
                <span className="checksum__status" data-failed={status?.failed ? "" : undefined}>
                    {status?.text}
                </span>
            </span>
        </span>
    );
}
