# openshen.net

The website of Open Shen, the community successor to Grasscutter. Version 0.1.0.

The design is specified in [docs/design-plan.md](docs/design-plan.md), with a static visual reference
in [docs/design-preview.html](docs/design-preview.html). Comments in the code cite the plan's
section numbers.

## How it fits together

```
                 ┌────────────────────────── NGINX ──────────────────────────┐
 browser ──────▶ │ /                → 302 to /en/, /zh-hans/, /ru/ or /ar/   │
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
| `nginx` | NGINX configuration: TLS, language negotiation, caching, security headers, the localised 404, the API proxy. |
| `deploy` | Dockerfiles, the Compose upstream and a systemd unit for running the API without Docker. |
| `resources` | Design assets: vendored fonts, the band scenes, icon licence and the social preview image. |

Pages are static, so they load instantly and can be cached by anyone. Release details (versions,
dates, sizes, SHA-256 hashes) are loaded by the browser from `/api/releases` after the page
loads. That gives the states the plan describes: placeholder bars while loading, one muted line if
loading fails, and Download buttons that work before any of it arrives, because file names carry
no version and point at GitHub's `releases/latest/download/` addresses.

The site ships in English, Simplified Chinese, Russian and Arabic (right to left). Translations
are drafts and need review by native speakers before launch.

## Before going live: values to confirm

Everything below is a placeholder in
[`packages/projects/src/index.ts`](packages/projects/src/index.ts) or the copy files, and is
marked there.

- The GitHub owner and repository of each project (`releases`), and each project's source URL
  (`sourceUrl`, `sourceHost`). The defaults assume a `openshen` GitHub organisation and a
  `openshen` GitLab group.
- Each project's `status`: `released`, `prerelease` or `unreleased`. It is known in advance, like
  the file names, so buttons work before release details load.
- The release file names (`files`). They must match the assets on the GitHub releases exactly.
- The Discord invite, contributing guide, code of conduct and "Other builds" links (`links`).
- The disclaimer wording (`apps/web/src/i18n/messages/*.ts`, `disclaimer`).

Release hashes come from GitHub's asset `digest` field. For older assets without one, the API reads
a `SHA256SUMS` (or `checksums.txt`) asset in the same release, or a `<file>.sha256` asset beside
each file. Without any of these the checksum control is not shown for that file.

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

### With Docker Compose

Two images: `openshen/api` (Bun) and `openshen/web` (NGINX with the static site baked in).

Try the whole stack locally over plain HTTP, with the GitHub mock, at http://localhost:8080:

```bash
docker compose -f compose.yaml -f compose.local.yaml up --build
```

In production, copy `.env.example` to `.env` and fill it in. Then issue the first certificate
before NGINX starts, since its HTTPS server needs one (port 80 must be free):

```bash
docker run --rm -p 80:80 -v /etc/letsencrypt:/etc/letsencrypt certbot/certbot certonly --standalone -d openshen.net -d www.openshen.net -d autopatch.openshen.net
```

DNS for `autopatch.openshen.net` must point at the host. An existing certificate is expanded with
`--expand`, for example `certbot certonly --webroot -w /var/www/certbot --cert-name openshen.net --expand -d openshen.net -d www.openshen.net -d autopatch.openshen.net`.

```bash
docker compose up -d --build
```

Renew from a daily cron job. Renewal uses webroot mode through the running NGINX:

```bash
docker compose run --rm certbot renew --webroot -w /var/www/certbot && docker compose exec web nginx -s reload
```

### Without Docker

1. Build the site with `bun install && bun run build` and copy `apps/web/out/` to
   `/srv/openshen.net/web/`.
2. Copy `nginx/nginx.conf` to `/etc/nginx/nginx.conf`, `nginx/conf.d/*` to `/etc/nginx/conf.d/`
   and `nginx/snippets/*` to `/etc/nginx/snippets/`. On distributions whose NGINX runs as
   `www-data`, change the `user` line. If the host has IPv6, add the `[::]` listens noted at the
   top of `conf.d/openshen.net.conf`. Create `/var/www/certbot` and issue a certificate with
   `certbot certonly --webroot -w /var/www/certbot -d openshen.net -d www.openshen.net -d autopatch.openshen.net`.
3. Put the repository at `/srv/openshen.net/app`, run `bun install --production` there, and
   install `deploy/openshen-api.service` as a systemd unit. The API listens on 127.0.0.1:3001,
   which is what `nginx/conf.d/01-upstream.conf` expects.
4. `nginx -t && systemctl reload nginx`.

### Configuration

The release API reads these environment variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `HOST`, `PORT` | `127.0.0.1`, `3001` | Where the API listens. |
| `GITHUB_TOKEN` | none | Optional read-only token. Without it GitHub allows 60 requests an hour; the API needs about 6 every `RELEASES_TTL_SECONDS` (4 repositories for the site, plus the server and launcher again for autopatch's bin and compass streams), and conditional requests that answer 304 are free. |
| `GITHUB_API_URL` | `https://api.github.com` | Point at the mock for local work. |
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
placeholder is present), and add it to the three `map` blocks in `nginx/conf.d/00-maps.conf` and
the list in `apps/web/scripts/check-export.mjs`.

## Licences

Fonts: Inter and Rubik, SIL Open Font License 1.1 (`resources/fonts/OFL-*.txt`). Icons: Phosphor
Icons, MIT (`resources/icons/LICENSE`). The licence of the site's own code is to be confirmed by
the maintainers.
