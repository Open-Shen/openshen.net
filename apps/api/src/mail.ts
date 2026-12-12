import type { AccountSettings } from "./config";
import type { Fetch } from "./sdk";

export type MailKind = "password-reset" | "verify-email" | "change-email";

export interface Mail {
    kind: MailKind;
    to: string;
    /** Page the link opens, with the token in the fragment so it never reaches a server log. */
    link: string;
    expiresAtMs: number;
}

export type SendMail = (mail: Mail) => Promise<boolean>;

const subjects: Record<MailKind, string> = {
    "password-reset": "Reset Your Open Shen Password",
    "verify-email": "Verify Your Open Shen Email Address",
    "change-email": "Confirm Your New Open Shen Email Address",
};

const intros: Record<MailKind, string> = {
    "password-reset": "A password reset was requested for the Open Shen account with this email address.",
    "verify-email": "Verify this email address for your Open Shen account.",
    "change-email": "A request was made to use this email address for an Open Shen account.",
};

export function mailText({ kind, link, expiresAtMs }: Mail, now = Date.now()): string {
    const minutes = Math.max(1, Math.round((expiresAtMs - now) / 60_000));
    const lifetime = minutes >= 120 ? `${Math.round(minutes / 60)} hours` : `${minutes} minutes`;
    return [
        intros[kind],
        "",
        `This single-use link expires in ${lifetime}:`,
        link,
        "",
        "If you did not request this, ignore this email.",
        "",
        "Open Shen",
    ].join("\n");
}

/** Resend's HTTP API: one call, no SMTP client to ship. */
export function createMailer(settings: AccountSettings, fetchImpl: Fetch = fetch): SendMail | undefined {
    const mail = settings.mail;
    if (!mail && settings.mailDryRun) {
        return async ({ kind, link }) => {
            console.log(`[mail] dry run, ${kind}: ${link}`);
            return true;
        };
    }
    if (!mail) return undefined;
    return async (message) => {
        try {
            const res = await fetchImpl("https://api.resend.com/emails", {
                method: "POST",
                headers: { authorization: `Bearer ${mail.resendApiKey}`, "content-type": "application/json" },
                body: JSON.stringify({
                    from: mail.from,
                    to: [message.to],
                    subject: subjects[message.kind],
                    text: mailText(message),
                }),
                signal: AbortSignal.timeout(settings.timeoutMs),
            });
            if (!res.ok) console.error(`[mail] ${message.kind}: Resend answered HTTP ${res.status}`);
            return res.ok;
        } catch (error) {
            console.error(`[mail] ${message.kind}: Resend unreachable:`, (error as Error).name);
            return false;
        }
    };
}

// ponytail: in-memory and per process, a shared store if the API ever runs more than one replica.
export function createLimiter(limit: number, windowMs: number) {
    const hits = new Map<string, number[]>();
    return {
        /** Seconds to wait, or 0 if this hit is allowed and now counted. */
        take(key: string, now = Date.now()): number {
            const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
            if (recent.length >= limit) {
                hits.set(key, recent);
                return Math.ceil((recent[0]! + windowMs - now) / 1000);
            }
            recent.push(now);
            // Re-inserted so the stalest key is first in line once we pass 10k.
            hits.delete(key);
            hits.set(key, recent);
            if (hits.size > 10_000) hits.delete(hits.keys().next().value!);
            return 0;
        },
    };
}
