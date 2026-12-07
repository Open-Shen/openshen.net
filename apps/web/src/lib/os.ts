import type { SystemId } from "@openshen/projects";

/**
 * Starting choice of the system switch (section 6.16). Linux (not Android) on aarch64 or arm picks
 * Linux on ARM; other Linux picks Linux; everything else picks Windows. It is a guess, so the switch
 * is always shown and the reader's choice wins.
 */
export function detectSystem(userAgent: string): SystemId {
    if (/Linux/.test(userAgent) && !/Android/.test(userAgent)) {
        return /aarch64|arm/i.test(userAgent) ? "arm" : "linux";
    }
    return "windows";
}

/** The check command for a file, ready to paste (section 6.18). */
export function checkCommand(system: SystemId, file: string, hash: string): string {
    return system === "windows"
        ? `(Get-FileHash "${file}" -Algorithm SHA256).Hash -eq "${hash}"`
        : `echo "${hash}  ${file}" | sha256sum --check`;
}
