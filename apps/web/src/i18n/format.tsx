import { Fragment, type ReactNode } from "react";
import { localeInfo, type Locale } from "./locales";

type Params = Record<string, string | number>;

/** Fills `{name}` placeholders. Unknown placeholders are left as they are, so mistakes show. */
export function fmt(template: string, params: Params = {}): string {
    return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
        key in params ? String(params[key]) : whole,
    );
}

/** Like `fmt`, for placeholders that are elements (links inside one translated sentence). */
export function rich(template: string, parts: Record<string, ReactNode>): ReactNode {
    const out: ReactNode[] = [];
    let last = 0;
    for (const match of template.matchAll(/\{(\w+)\}/g)) {
        const key = match[1] ?? "";
        if (!(key in parts)) continue;
        out.push(template.slice(last, match.index));
        out.push(<Fragment key={`${key}-${match.index}`}>{parts[key]}</Fragment>);
        last = match.index + match[0].length;
    }
    out.push(template.slice(last));
    return out;
}

export function formatDate(locale: Locale, iso: string): string {
    return new Intl.DateTimeFormat(localeInfo[locale].intl, {
        dateStyle: "long",
        timeZone: "UTC",
    }).format(new Date(iso));
}

/** File sizes in decimal units: "84 MB", "2.4 MB", "640 kB". */
export function formatSize(locale: Locale, bytes: number): string {
    const intl = localeInfo[locale].intl;
    const unit = (value: number, u: "megabyte" | "kilobyte" | "byte") =>
        new Intl.NumberFormat(intl, {
            style: "unit",
            unit: u,
            unitDisplay: "short",
            maximumFractionDigits: value < 10 ? 1 : 0,
        }).format(value);
    if (bytes >= 1_000_000) return unit(bytes / 1_000_000, "megabyte");
    if (bytes >= 1_000) return unit(bytes / 1_000, "kilobyte");
    return unit(bytes, "byte");
}
