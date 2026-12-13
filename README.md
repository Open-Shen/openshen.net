# openshen.net

The website of Open Shen, the community successor to Grasscutter. Version 0.1.0.

The design is specified in [docs/design-plan.md](docs/design-plan.md), with a static visual reference
in [docs/design-preview.html](docs/design-preview.html). Comments in the code cite the plan's
section numbers.

## How it fits together

```
                 ┌────────────────────────── NGINX ──────────────────────────┐
 browser ──────▶ │ /                → 302 to /en/, /zh-hans/, /ja/, …        │
                 │ /{lang}/…        → static pages (Next.js export)          │
                 │ /_next/static/   → hashed build files, cached for a year  │
                 │ /resources/      → fonts, scenes, licences                │
                 │ /api/            → release API (60 s micro-cache) ────────┼──▶ Elysia on Bun ──▶ GitHub REST API
 installer ────▶ │ autopatch.…/     → /api/autopatch/ (installer updates)    │
                 └───────────────────────────────────────────────────────────┘     (10 min cache)
```

| Path | What it is |
| --- | --- |
| `apps/web` | The site. Next.js 16 (App Router), built as a static export to `apps/web/out`. No Node server runs in production. |
| `apps/api` | The release API. Elysia on Bun. Fetches the four projects' releases from GitHub and serves one normalised JSON document at `GET /api/releases`. It also answers the installer's update API: `autopatch.openshen.net` serves the spec's paths at its root, which NGINX rewrites onto `/api/autopatch/`, with manifests built from GitHub and GitLab releases and 302 redirects to the release assets. |
| `packages/projects` | The single source of truth for the four projects: repositories, file names, release status and community links. Shared by the site and the API. |
| `nginx` | NGINX configuration: language negotiation, caching, security headers, the localised 404, the API proxy. |
| `deploy` | Dockerfiles for the two images. |
| `resources` | Design assets: vendored fonts, the band scenes, icon licence and the social preview image. |

Pages are static, so they load instantly and can be cached by anyone. Release details (versions,
dates, sizes, SHA-256 hashes) are loaded by the browser from `/api/releases` after the page
loads. That gives the states the plan describes: placeholder bars while loading, one muted line if
loading fails, and Download buttons that work before any of it arrives, because file names carry
no version and point at GitHub's `releases/latest/download/` addresses.

The site ships in every text language the game supports (English, Simplified and Traditional
Chinese, Japanese, Korean, Spanish, French, Russian, Thai, Vietnamese, German, Indonesian,
Brazilian Portuguese, Turkish, Italian). Translations are drafts and need review by native
speakers before launch.

## Before going live: values to confirm

Everything below is a placeholder in
[`packages/projects/src/index.ts`](packages/projects/src/index.ts) or the copy files.

- Where each project publishes releases (`releases`: a GitHub repository or a GitLab path), and
  each project's source URL (`sourceUrl`, `sourceHost`). Org repositories live under the
  `Open-Shen` GitHub organisation, public mirrors under the `ys4e` GitLab group.
- Each project's `status`: `released`, `prerelease` or `unreleased`. It is known in advance, like
  the file names, so buttons work before release details load.
- The release file names (`files`). They must match the release assets exactly. `saveAs` renames
  a download; the API streams those files itself, since browsers ignore cross-origin renames.
- The contributing guide, code of conduct and "Other builds" links (`links`).

Release hashes come from GitHub's asset `digest` field. For older assets without one, the API reads
a `SHA256SUMS` (or `checksums.txt`) asset in the same release, or a `<file>.sha256` asset beside
each file. Without any of these the checksum control is not shown for that file.

## Accounts

The site is also the account website of the Open Shen public demo server (`sdk.openshen.net`,
`dispatch.openshen.net`): `/{lang}/login/`, `/register/`, `/account/`, `/forgot-password/`,
`/reset-password/`, `/verify-email/`, `/change-email/` and `/game-login/`. The game's social
sign-in buttons reach that last one through the account service's redirect: it signs the player in,
asks the service for a one-time ticket and hands it to the game's listener on `127.0.0.1`. The pages are static; the API service answers `/api/account/` and
`/api/auth/discord`, and calls the account service's `/api/v1` from the server.

- The web session lives in an `HttpOnly` cookie scoped to `/api/`; the browser never sees it, and
  never calls the account service itself.
- `SDK_API_KEY`, the Discord secret and the Resend key stay in the API service's environment
  (`.env.example` lists them all). Discord and the email flows switch off without their keys, and
  the pages hide them.
- Reset and verification links carry their token in the URL fragment, so it never reaches a server
  log. Each address gets at most three mails an hour.
- The API sends the account service the player's address (`CF-Connecting-IP`, else NGINX's
  `X-Real-IP`) as `X-Forwarded-For`. The service limits per address and trusts only its listed
  proxies, so `SDK_API_URL` must reach its listener directly with this API's address in
  `[sdk.http] trusted_proxies` and `trusted_proxy_count = 1`. Through the service's own Caddy or
  Cloudflare, every player shares this API's budget.

`GET /` and `GET /server.json` with the User-Agent `open-shen-client` (the client patch) or
`ys-compass/…` (YS Compass) answer the demo server's own server.json (`SERVER_JSON_URL`) with
status 200. The API fetches it live and keeps it 30 seconds, since its keys can rotate. Everyone
else gets the website.

## Development

Requirements: [Bun](https://bun.sh) 1.2 or later and Node.js 20.9 or later (Next.js runs on Node).

```bash
bun install
```

Run the three processes, each in its own terminal. The mock stands in for GitHub, so nothing needs
network access or a token:

```bash
bun run --cwd apps/api mock:github
```

```bash
GITHUB_API_URL=http://127.0.0.1:4010 GITLAB_API_URL=http://127.0.0.1:4010 bun run dev:api
```

```bash
bun run dev:web
```

Open http://localhost:3000. The dev server sends `/` to `/en/` and proxies `/api/` to the API on
port 3001 (`API_URL` changes that). Edit fonts and scenes in `/resources`; they are copied into
`apps/web/public/resources` on every `dev` and `build`.

For the account pages, run the account service mock as well and point the API at it.
`MAIL_DRY_RUN=1` prints reset and verification links to the API's log instead of mailing them:

```bash
bun run --cwd apps/api mock:sdk
```

```bash
SITE_URL=http://localhost:3000 SDK_API_URL=http://127.0.0.1:4020/api/v1 SDK_API_KEY=mock-key MAIL_DRY_RUN=1 bun run dev:api
```

To show the other release states, restart the mock with `MOCK_SCENARIO=empty` (no releases) or
`MOCK_SCENARIO=down` (GitHub failing).

Checks, all run in CI:

```bash
bun run typecheck
```

```bash
bun run lint
```

```bash
bun run test
```

```bash
bun run build
```

`bun run build` writes the static site to `apps/web/out` and then runs
`apps/web/scripts/check-export.mjs`, which fails the build if a page is missing or if CSS
processing dropped a feature the design depends on (`light-dark()`, scroll-driven animation,
logical properties, RTL selectors).

To regenerate the social preview image after changing the dark hero scene (needs Playwright with
Chromium; if Playwright is installed globally, run it with `NODE_PATH="$(npm root -g)"`):

```bash
node scripts/render-social-image.mjs
```

## Deployment

Two images: `openshen/api` (Bun) and `openshen/web` (NGINX with the static site baked in), both
defined in `compose.yaml`. Production runs on [Coolify](https://coolify.io), whose proxy terminates
TLS, issues and renews certificates, and redirects HTTP to HTTPS. NGINX listens on plain HTTP
port 80 inside the stack and publishes no ports of its own.

Try the whole stack locally over plain HTTP, with the GitHub mock, at http://localhost:8080:

```bash
docker compose -f compose.yaml -f compose.local.yaml up --build
```

### On Coolify

1. Point DNS for `openshen.net`, `www.openshen.net`, `autopatch.openshen.net` and
   `one.openshen.net` at the Coolify server.
2. Create a resource from this repository with the **Docker Compose** build pack and
   `/compose.yaml` as the compose file.
3. Give the `web` service the domains
   `https://openshen.net,https://www.openshen.net,https://autopatch.openshen.net,https://one.openshen.net`. Leave `api`
   without a domain; only `web` reaches it.
4. Set the environment variables from `.env.example` in the resource's Environment Variables.
   `SITE_URL` is a build argument, so change it before deploying, not after.
5. Deploy. NGINX sends `www` to the apex, maps `autopatch.` onto the API, and sends `one.` to the
   installer for the visitor's system (Windows, or Linux x86-64), else to the downloads page.
   `curl` and `wget` get `deploy/install.sh` instead, which sets up a server in Docker:
   `curl -fsSL https://one.openshen.net | sh`. It writes a Compose stack with one container per
   server, asks its questions on the terminal, or takes the defaults when there is none (or
   `OPEN_SHEN_YES=1`). `OPEN_SHEN_DIR`, `OPEN_SHEN_HOST`, `OPEN_SHEN_HTTP_PORT` and
   `OPEN_SHEN_GAME_PORT` preset the answers; `OPEN_SHEN_REGISTRY` (registry plus owner, default
   `ghcr.io/kingrainbow44`) and `OPEN_SHEN_TAG` pick the images
   (`<registry>/open-shen/<server>:<tag>`).

The site sits behind Cloudflare. Use SSL/TLS mode **Full (strict)**, since Coolify's certificates
are real. NGINX logs the visitor's address from `CF-Connecting-IP`, so only let Cloudflare's
addresses reach ports 80 and 443 on the server; anyone else could set that header themselves.

### Configuration

The release API reads these environment variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `HOST`, `PORT` | `127.0.0.1`, `3001` | Where the API listens. |
| `GITHUB_TOKEN` | none | Optional read-only token. Without it GitHub allows 60 requests an hour; the API needs about 6 every `RELEASES_TTL_SECONDS` (4 repositories for the site, plus the server and launcher again for autopatch's bin and compass streams), and conditional requests that answer 304 are free. |
| `GITHUB_API_URL` | `https://api.github.com` | Point at the mock for local work. |
| `GITLAB_TOKEN` | none | Optional token with `read_api`, sent only to the GitLab API. gitlab.com rate-limits anonymous calls per IP and answers the production server with 429 without one. |
| `GITLAB_API_URL` | `https://gitlab.com` | Where autopatch's client and resources streams are read. Point at the mock for local work. |
| `RELEASES_TTL_SECONDS` | `600` | How long a good result is served before asking GitHub again. |
| `RELEASES_PARTIAL_TTL_SECONDS` | `60` | The same, when one project failed to load. |
| `GITHUB_TIMEOUT_MS` | `8000` | Timeout of each GitHub request. Also applies to GitLab. |

If GitHub fails, the API keeps serving the last good result. It answers 502 only if it has never
loaded one; the site then shows "Could not load release details." and the buttons keep working.

The site build reads `SITE_URL` (default `https://openshen.net`) for canonical links, `hreflang`
alternates, the sitemap and social cards.

### Languages and addresses

Every page exists once per language: `/en/downloads/`, `/zh-hans/downloads/`, and so on. An
address without a language (`/`, `/downloads/`) redirects to the language in the `lang` cookie,
which the language list sets, or else to the first language of the browser's `Accept-Language`, or
else to English. A missing page answers 404 with the not-found page in the address's language.

To add a language: add it to `apps/web/src/i18n/locales.ts`, add a message file beside
`messages/en.ts` (the type checker and `src/test/i18n.test.ts` insist that every message and
placeholder is present) and register it in `apps/web/src/i18n/index.ts`, add it to the four `map`
blocks in `nginx/conf.d/00-maps.conf` and the list in `apps/web/scripts/check-export.mjs`, and, if
its script needs its own fonts, add a `--font-script` rule in `apps/web/src/app/globals.css`.

## Licences

Fonts: Inter and Rubik, SIL Open Font License 1.1 (`resources/fonts/OFL-*.txt`). Icons: Phosphor
Icons, MIT (`resources/icons/LICENSE`). The licence of the site's own code is to be confirmed by
the maintainers.
