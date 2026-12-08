import { describe, expect, test } from "bun:test";
import { checkCommand, detectSystem } from "@/lib/os";

describe("detectSystem", () => {
    test.each([
        ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140", "windows"],
        ["Mozilla/5.0 (X11; Linux x86_64) Firefox/140", "linux"],
        ["Mozilla/5.0 (X11; Linux aarch64) Chrome/140", "linux"],
        ["Mozilla/5.0 (X11; Linux armv7l) Chrome/140", "linux"],
        ["Mozilla/5.0 (Linux; Android 15; Pixel) Chrome/140", "windows"],
        ["Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) Safari/605", "windows"],
    ])("%s → %s", (ua, expected) => {
        expect(detectSystem(ua)).toBe(expected as never);
    });
});

describe("checkCommand", () => {
    test("PowerShell on Windows, sha256sum on Linux", () => {
        expect(checkCommand("windows", "a.exe", "ff")).toBe('(Get-FileHash "a.exe" -Algorithm SHA256).Hash -eq "ff"');
        expect(checkCommand("arm", "a.tar.gz", "ff")).toBe('echo "ff  a.tar.gz" | sha256sum --check');
    });
});
