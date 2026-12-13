// Sanity checks on the static export, run after `next build`. Fails the build if a page is
// missing or if CSS processing rewrote features the design depends on.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../out");
const locales = ["en", "zh-hans", "zh-hant", "ja", "ko", "es", "fr", "ru", "th", "vi", "de", "id", "pt", "tr", "it"];
const pages = ["", "downloads/", "licence/", "page-not-found/"];
const problems = [];

for (const locale of locales) {
    for (const page of pages) {
        const file = join(out, locale, page, "index.html");
        if (!existsSync(file)) problems.push(`missing ${file}`);
    }
}
for (const file of ["sitemap.xml", "robots.txt", "resources/fonts/Inter-Variable.woff2", "resources/scenes/celestia.webp"]) {
    if (!existsSync(join(out, file))) problems.push(`missing ${file}`);
}

const cssDir = join(out, "_next/static");
const css = [];
const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (entry.name.endsWith(".css")) css.push(readFileSync(path, "utf8"));
    }
};
walk(cssDir);
const all = css.join("\n");
for (const needle of ["light-dark(", "animation-timeline", "inset-inline", "/resources/scenes/celestia.webp"]) {
    if (!all.includes(needle)) problems.push(`built CSS lost "${needle}"`);
}
// Lightning CSS rewrites `:dir(rtl)` into `:lang()` lists for browsers before Chrome 120.
if (!all.includes(":dir(rtl)") && !all.includes(":lang(ar)")) problems.push('built CSS lost ":dir(rtl)"');
if (all.includes("@media not (")) problems.push('built CSS has a bare "@media not (", which Chromium 100 never matches');

if (problems.length) {
    console.error(`[check-export] ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
}
console.log(`[check-export] ok: ${locales.length * pages.length} pages, CSS intact`);
