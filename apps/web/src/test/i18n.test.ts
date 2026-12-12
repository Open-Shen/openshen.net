import { describe, expect, test } from "bun:test";
import { fmt, formatDate, formatSize, getMessages } from "@/i18n";
import { localizePath, locales } from "@/i18n/locales";

type Tree = { [key: string]: unknown };

function leaves(tree: unknown, prefix = ""): Map<string, string> {
    const out = new Map<string, string>();
    if (typeof tree === "string") out.set(prefix, tree);
    else if (Array.isArray(tree)) tree.forEach((v, i) => leaves(v, `${prefix}[${i}]`).forEach((s, k) => out.set(k, s)));
    else if (tree && typeof tree === "object")
        for (const [k, v] of Object.entries(tree as Tree)) leaves(v, prefix ? `${prefix}.${k}` : k).forEach((s, key) => out.set(key, s));
    return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("messages", () => {
    const en = leaves(getMessages("en"));
    for (const locale of locales) {
        test(`${locale} has every message, with the same placeholders`, () => {
            const other = leaves(getMessages(locale));
            expect([...other.keys()].sort()).toEqual([...en.keys()].sort());
            for (const [key, value] of en) {
                expect({ key, p: placeholders(other.get(key) ?? "") }).toEqual({ key, p: placeholders(value) });
                expect(other.get(key)?.trim().length).toBeGreaterThan(0);
            }
        });
    }
});

describe("format", () => {
    test("fmt fills placeholders and leaves unknown ones", () => {
        expect(fmt("Version {version}", { version: "1.0.0" })).toBe("Version 1.0.0");
        expect(fmt("{a} {b}", { a: 1 })).toBe("1 {b}");
    });
    test("formatSize uses decimal units", () => {
        expect(formatSize("en", 84_000_000)).toBe("84 MB");
        expect(formatSize("en", 2_100_000)).toBe("2.1 MB");
        expect(formatSize("en", 640_000)).toBe("640 kB");
    });
    test("formatDate is long and in UTC", () => {
        expect(formatDate("en", "2026-12-02T23:30:00Z")).toBe("December 2, 2026");
        expect(formatDate("ja", "2026-12-02T00:00:00Z")).toContain("2026");
    });
    test("localizePath swaps the language segment", () => {
        expect(localizePath("/en/downloads/", "ru")).toBe("/ru/downloads/");
        expect(localizePath("/ja/", "zh-hans")).toBe("/zh-hans/");
        expect(localizePath("/downloads", "en")).toBe("/en/downloads/");
    });
});
