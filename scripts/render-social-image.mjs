// Renders resources/social/openshen-social.png (1200 by 630): the dark hero scene with the
// wordmark (design plan, section 4.7). The one image with text baked in, because the format
// requires it. Run again after changing the scene or the wordmark:
//
//   node scripts/render-social-image.mjs
//
// Needs Playwright with Chromium (`npm i -g playwright && npx playwright install chromium`).
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Inlined as data URIs: a page set from a string cannot fetch file:// fonts or images.
const res = (p, type) =>
    `data:${type};base64,${readFileSync(resolve(root, "resources", p)).toString("base64")}`;
const out = resolve(root, "resources/social/openshen-social.png");

const html = `<!doctype html><html><head><style>
@font-face { font-family: Rubik; src: url("${res("fonts/Rubik-Variable.woff2", "font/woff2")}"); font-weight: 300 900; }
@font-face { font-family: Inter; src: url("${res("fonts/Inter-Variable.woff2", "font/woff2")}"); font-weight: 100 900; }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
body { position: relative; background: #0C2233 url("${res("scenes/hero-dark.svg", "image/svg+xml")}") 62% bottom / auto 100% no-repeat; }
.scrim { position: absolute; inset: 0; background: linear-gradient(to right, #102A3D 0 34%, rgb(16 42 61 / .9) 50%, rgb(16 42 61 / .3) 68%, transparent 82%); }
.text { position: absolute; left: 80px; top: 50%; transform: translateY(-50%); color: #EAF2F1; }
h1 { margin: 0; font: 700 112px/1 Rubik; letter-spacing: -0.02em; }
p { margin: 24px 0 0; font: 400 32px/1.35 Inter; color: #A9BDC6; max-width: 560px; }
</style></head><body><div class="scrim"></div><div class="text"><h1>Open Shen</h1><p>The open-source successor to Grasscutter</p></div></body></html>`;

mkdirSync(dirname(out), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, type: "png" });
await browser.close();
console.log(`[social] ${out}`);
