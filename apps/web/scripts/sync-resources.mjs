// Copies the repository's design assets (fonts, scenes, icon licence) into public/resources, so
// they are served at /resources/ in development and land in the static export. The repository
// copy in /resources is the one to edit.
import { cpSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(here, "../../../resources");
const to = resolve(here, "../public/resources");
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`[sync-resources] ${from} -> ${to}`);
