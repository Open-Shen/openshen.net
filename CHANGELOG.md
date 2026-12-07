# Changelog

## Unreleased

### Site (`apps/web`)

- Every text language the game ships in: Traditional Chinese, Japanese, Korean, Spanish, French,
  Thai, Vietnamese, German, Indonesian, Brazilian Portuguese, Turkish and Italian join English,
  Simplified Chinese and Russian. The language list shows two columns on wide screens.
- Removed Arabic, which the game doesn't ship in.
- `og:locale` is a valid language_TERRITORY value (`zh_TW`, `pt_BR`) instead of the page's
  language tag.
- Removed the disclaimer page. The footer now describes the project instead.
- The Discord invite points at the real server.

### Serving (`nginx`, `deploy`)

- Deploys on Coolify: its proxy handles TLS and certificates, so certbot, the TLS snippet and
  the published ports are gone. NGINX serves plain HTTP on port 80 and takes the visitor's
  address from Cloudflare's `CF-Connecting-IP`.
- One NGINX site configuration for production and local runs.
- Removed the bare-metal setup: the systemd unit and the localhost upstream.

## 0.1.0 (2026-12-06)

First production version of openshen.net, built from `docs/design-plan.md`.

### Site (`apps/web`)

- Next.js 16 static export with four languages: English, Simplified Chinese, Russian and Arabic
  (right to left). Each language has its own addresses and `hreflang` alternates.
- Home page: hero band with the pinned landscape, three steps, the four-project bundle, the about
  section with the latest releases, and the contribute band.
- Downloads page: system switch with detection, featured installer, "Which one do I need?" guide,
  project rows with "All files" tables, checksum control with copy actions, and "Other builds".
- Licence, disclaimer and localised not-found pages.
- Light and dark themes from one token set; vendored Rubik and Inter; Phosphor icon sprite.
- Release details load after the page: placeholder, failed and "No release yet" states, and
  download links that work before details arrive and with scripts off.
- Sitemap, robots.txt and a social preview image.

### Release API (`apps/api`)

- Elysia on Bun. `GET /api/releases` normalises the four projects' GitHub releases: version,
  date, file sizes, download addresses and SHA-256 hashes (from asset digests or checksum files).
- In-memory cache with stale-on-error, conditional GitHub requests, optional token.
- `GET /api/health`. A mock GitHub server for local work and testing.

### Serving (`nginx`, `deploy`)

- NGINX configuration: TLS, HTTP/2, www to apex, language negotiation by cookie and
  `Accept-Language`, localised 404s, cache headers per kind of file, security headers, gzip, and a
  micro-cache in front of the API.
- Docker images and Compose files for production and for a local HTTP run; a systemd unit for the
  API without Docker; CI workflow.

### Known placeholders

Repository owners, the Discord invite, release status, the licence and disclaimer wording, and
the translations need confirming by the maintainers. See "Before going live" in `README.md`.
