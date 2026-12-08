import type { SwitchSystem, SystemId } from "@openshen/projects";

/** Starting choice of the system switch (section 6.16). Linux, Android aside, picks Linux. */
export function detectSystem(userAgent: string): SwitchSystem {
    return /Linux/.test(userAgent) && !/Android/.test(userAgent) ? "linux" : "windows";
}

/** The check command for a file, ready to paste (section 6.18). */
export function checkCommand(system: SystemId, file: string, hash: string): string {
    return system === "windows"
        ? `(Get-FileHash "${file}" -Algorithm SHA256).Hash -eq "${hash}"`
        : `echo "${hash}  ${file}" | sha256sum --check`;
}
