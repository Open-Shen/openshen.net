# openshen.net design plan

This document specifies the visual design of openshen.net: tokens, imagery, icons, components, and
the layout of each page. It covers design only. Data fetching, routing, build tooling and the
release pipeline are out of scope, except where a design decision depends on them.

A static visual reference lives next to this file: [design-preview.html](design-preview.html).
Open it in a browser. It shows the home page, the downloads page (`#downloads`) and a token sheet
(`#tokens`), in light and dark themes. Its copy, version numbers, file sizes, hashes and source
hosts are placeholders. The token sheet, the "Tokens" navigation link and the theme button in the
footer exist only in the preview.

## 1. Direction

Open Shen is the successor to Grasscutter, and the site is the successor to grasscutter.io. The
Grasscutter site works because it is short and direct: a full-width band with a landscape behind
it, one paragraph, a Download button and a Source Code button. This plan keeps that structure and
replaces the parts that cannot or should not carry over.

| grasscutter.io | openshen.net |
| --- | --- |
| Game screenshots as band backgrounds | An original vector landscape, shipped as plain SVG files that can be swapped at any time (section 4) |
| `background-attachment: fixed` reveal | The same pinned-image feel on the first band of each page, done with a scroll-driven transform (section 4.4) |
| Fixed 600px bands | Bands sized by content and viewport (sections 6.6 and 8) |
| Dark theme only | Light and dark themes from one token set; each background has a morning file and a night file |
| Poppins loaded from Google Fonts | Rubik and Inter, vendored (section 3.2) |
| Mixed icon sets (`react-icons` bs + fi) | One pack: Phosphor (section 5) |
| Two downloads (server, launcher) | Four projects, with the installer as the default path (section 7.2) |
| Centred body text, all-caps stat labels | Start-aligned text, sentence case, no all-caps (helps localisation) |

A few layout ideas are adapted from cachyos.org, tabby.sh and hypr.land. Their designs are not
copied. The ideas are: a Download button that is always in the header (Tabby, Hyprland), a
three-step get-started strip (Hyprland's install section), a nested bundle layout (Hyprland's bento
grid), a dated list of recent releases (Hyprland's news), and one system switch on the downloads
page (CachyOS editions, Hyprland's distribution tabs).

### 1.1 Principles

1. **One memorable thing.** The landscape is the identity. Everything else is quiet: flat
   surfaces, hairline borders, no drop shadows, no gradients outside the scene and its scrim.
2. **Two clicks to a file.** Every project tile and project row has a Download link and a Source
   link. The header's and the hero's Download buttons lead to the downloads page, where the
   installer comes first.
3. **Nothing moves unless the reader scrolls or acts.** The only motion tied to scroll is the
   pinned background and the header turning solid. Reduced-motion readers get a still image and a
   solid header.
4. **Text is never part of an image.** All words are live text, so they translate, reflow and
   scale.

### 1.2 Assumptions and open questions

These were not in the brief. The design holds either way, but each one changes a detail.

| Assumption | Affects | If wrong |
| --- | --- | --- |
| The site lives at the root of this repository and static assets go in `resources/` | File paths in sections 3.2, 4 and 5 | Rename the directory; nothing else changes |
| Every project ships for all supported systems, except the client, which is one DLL file | System switch, chips, file tables, download button labels | Chips, tables and labels are data-driven (sections 6.10, 6.16 and 6.17) |
| Installer and server source are on GitHub; client and launcher source are on GitLab | Which logo each Source link shows | Each project carries a `sourceHost` value; the link reads it |
| The "Source code" links in the header, hero and footer point to the server repository | Those three links | Point them at another repository |
| Release file names carry no version number (`openshen-server-linux-x64.tar.gz`), and a project's pre-release and unreleased status are known in advance, like file names | Download links that work before release details load (section 7.2) | Buttons wait for release details instead |
| Most visitors want to play on their own computer | The installer is featured first; the downloads page lead | Reorder the downloads page |
| A Discord server exists, and the contribution guide and code of conduct live in the server repository | Header, contribute band, footer | Remove the slot; layouts close up without gaps |
| No documentation site exists yet | Header navigation | A "Docs" item slots in after "Downloads" |
| No logo exists yet | Header, footer, favicon | The wordmark (section 6.1) stands in on the header and footer; the favicon waits for the logo |
| The licence and legal disclaimer text come from the maintainers | About section, footer | Placeholder copy marks the spot |

Given by the maintainers, not assumed:

- Supported systems are Windows and Linux. There is no macOS build.
- Windows builds are 64-bit x86 only. Linux builds are 64-bit x86 and 64-bit ARM.
- Releases are published on GitHub.
- Band backgrounds are plain SVG files that can be replaced later (section 4).
- The full SHA-256 is not printed on the page. It sits in a hint the reader can glance at; a click
  copies the hash and a double click copies the check command (section 6.18).

## 2. Colour

### 2.1 Palette

The palette comes from mineral blue-green landscape painting: azurite blue, malachite green and
gold on pale ground. It suits a project named Shen and gives the landscape a reason to look the
way it does. The execution is flat and modern. Do not add brush textures, seals, calligraphy or
paper grain.

| Name | Hex | Role |
| --- | --- | --- |
| Azurite 950 | `#0C2233` | Dark theme sunk surface |
| Azurite 900 | `#102A3D` | Dark theme canvas |
| Azurite 800 | `#17384F` | Dark theme raised surface |
| Azurite 700 | `#1F4A66` | Dark theme border |
| Azurite 600 | `#1F5F86` | Light theme link and focus ring |
| Azurite 400 | `#6A8DA3` | Dark theme strong border |
| Azurite 300 | `#8FC4E4` | Dark theme link and focus ring |
| Malachite 700 | `#17604F` | Light theme success |
| Malachite 400 | `#6CC7AB` | Dark theme success |
| Gold 700 | `#8A5A00` | Light theme primary button outline |
| Gold 500 | `#E5A823` | Primary button fill |
| Gold 400 | `#F2BC45` | Primary button hover |
| Cinnabar 600 | `#B93A26` | Light theme danger |
| Cinnabar 300 | `#F08A75` | Dark theme danger |
| Mist 0 | `#FFFFFF` | Light theme raised surface |
| Mist 50 | `#F4F8F7` | Light theme canvas |
| Mist 100 | `#E8F0EE` | Light theme sunk surface |
| Mist 200 | `#D3E0DD` | Light theme border |
| Mist 300 | `#A9BDC6` | Dark theme muted text |
| Mist 500 | `#647C88` | Light theme strong border |
| Ink 900 | `#0F2230` | Light theme text; text on gold |
| Ink 600 | `#44596A` | Light theme muted text |
| Snow | `#EAF2F1` | Dark theme text |

Gold is the only loud colour and it is spent on one thing: the primary action. It echoes the
amber Download button on Grasscutter's launcher band.

### 2.2 Semantic tokens

Components use these names only. Raw palette names never appear in component styles.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--canvas` | Mist 50 | Azurite 900 | Page background, scrim and header backdrop, text of the checked system option |
| `--surface` | Mist 0 | Azurite 800 | Bundle, featured panel, releases panel, callout, menus, checksum hint |
| `--sunk` | Mist 100 | Azurite 950 | Alternate section background, part tiles, scene colour while the file loads |
| `--text` | Ink 900 | Snow | Headings and body, fill of the checked system option |
| `--text-muted` | Ink 600 | Mist 300 | Descriptions, chips, meta, footer |
| `--border` | Mist 200 | Azurite 700 | Dividers, panel outlines |
| `--border-strong` | Mist 500 | Azurite 400 | Secondary button outline, system switch outline, step rules, floating-layer outlines |
| `--link` | Azurite 600 | Azurite 300 | Text links, checksum trigger, step numerals |
| `--accent` | Gold 500 | Gold 500 | Primary button fill |
| `--accent-hover` | Gold 400 | Gold 400 | Primary button hover |
| `--accent-border` | Gold 700 | transparent | Primary button outline |
| `--accent-line` | `--text` | `--text` | Current-page underline in the header |
| `--on-accent` | Ink 900 | Ink 900 | Text and icons on gold |
| `--focus` | Azurite 600 | Azurite 300 | Focus ring |
| `--success` | Malachite 700 | Malachite 400 | Recommended badge, "Hash copied" |
| `--caution` | `--text` | `--text` | Pre-release badge, caution callout; the label and icon carry the meaning |
| `--danger` | Cinnabar 600 | Cinnabar 300 | "Could not copy" |

Implementation:

- Declare `color-scheme: light dark` on `:root` and a matching `<meta name="color-scheme">`.
- Define each token with `light-dark()`. Browsers without it get a fallback: inside
  `@supports not (color: light-dark(#000, #fff))`, the light values on `:root` and the dark values
  under `@media (prefers-color-scheme: dark)`.
- The scene addresses (section 4.2) switch on the same signal as the tokens, so artwork and
  colours never disagree.
- The theme follows the operating system. There is no theme switch in the first version.

### 2.3 Contrast

Measured WCAG 2 ratios. Text needs 4.5:1; large text and interface boundaries need 3:1.

| Pair | Light | Dark |
| --- | --- | --- |
| `--text` on `--canvas` (and `--canvas` on `--text`) | 15.2 | 13.0 |
| `--text` on `--surface` | 16.3 | 10.8 |
| `--text` on `--sunk` | 14.0 | 14.3 |
| `--text-muted` on `--canvas` | 6.8 | 7.6 |
| `--text-muted` on `--surface` | 7.3 | 6.3 |
| `--text-muted` on `--sunk` | 6.3 | 8.3 |
| `--link` on `--canvas` | 6.5 | 7.9 |
| `--link` on `--surface` | 6.9 | 6.5 |
| `--link` on `--sunk` | 6.0 | 8.7 |
| `--border-strong` on `--canvas` | 4.1 | 4.2 |
| `--border-strong` on `--surface` | 4.4 | 3.5 |
| `--border-strong` on `--sunk` | 3.8 | 4.6 |
| `--success` on `--canvas` | 7.0 | 7.3 |
| `--success` on `--surface` | 7.4 | 6.1 |
| `--caution` on `--canvas` | 15.2 | 13.0 |
| `--danger` on `--surface` | 5.7 | 5.0 |
| `--on-accent` on `--accent` | 7.7 | 7.7 |
| `--on-accent` on `--accent-hover` | 9.3 | 9.3 |
| `--accent` fill against `--canvas` | 2.0, so the button carries a Gold 700 outline (5.5) | 7.0 |
| `--accent-line` on `--canvas` | 15.2 | 13.0 |
| `--focus` on `--canvas` | 6.5 | 7.9 |
| `--focus` on `--surface` | 6.9 | 6.5 |

Text over a background always sits on at least 90% canvas: the band scrim (section 4.5) or the
header backdrop (section 6.2). Measured over the worst possible artwork (pure black under the
light theme, pure white under the dark theme), 90% canvas gives:

| Over 90% canvas | Light | Dark |
| --- | --- | --- |
| `--text` | 12.1 | 9.6 |
| `--text-muted` | 5.4 | 5.6 |
| `--link` | 5.2 | 5.8 |
| `--border-strong` | 3.3 | 3.1 |
| `--accent-line` | 12.1 | 9.6 |
| `--focus` | 5.2 | 5.8 |

So any replacement background passes without a contrast check.

## 3. Typography

### 3.1 Families

The maintainers accepted Inter or Rubik. Using both is a stated decision: Rubik gives headings
character, and Inter reads better at small sizes and has tabular figures.

| Role | Family | Weights used | Why |
| --- | --- | --- | --- |
| Display: wordmark, h1 to h3, step numerals | Rubik | 600, 700 | Soft squared corners give headings a friendly, slightly game-like voice, close in spirit to Grasscutter's Poppins. Covers Latin, Cyrillic, Hebrew and Arabic. |
| Text: everything else | Inter | 400, 500, 600 | Reads well at 13 to 16px and has tabular figures for versions, dates and file sizes. Covers Latin, Cyrillic, Greek and Vietnamese. |
| Code: checksums | System monospace stack | 400 | Checksums need fixed-width characters. No file to ship. |

Stacks:

| Token | Value |
| --- | --- |
| `--font-display` | `"Rubik", "Inter", var(--font-script)` |
| `--font-text` | `"Inter", var(--font-script)` |
| `--font-code` | `ui-monospace, "SF Mono", "Cascadia Mono", "Roboto Mono", monospace` |
| `--font-script` | Chosen by page language (section 3.2) |

Inter sits in the display stack so Greek headings, which Rubik does not cover, fall back to Inter
before the system face. Fallback is per character and Rubik has basic Latin, so Vietnamese pages
set `:root:lang(vi) { --font-display: "Inter", var(--font-script); }` and their headings use Inter
throughout. Rubik lacks the Urdu letters, so Urdu pages set
`:root:lang(ur) { --font-display: var(--font-script); }`.

No italics, no all-caps. Letter-spacing is used only on h1, h2 and the wordmark (section 3.3).

### 3.2 Vendoring

Fonts ship with the site. Nothing loads from a third-party host at run time.

```
resources/fonts/
  Rubik-600.woff2, Rubik-700.woff2
  Inter-400.woff2, Inter-500.woff2, Inter-600.woff2, Inter-700.woff2
  Rubik-Variable.woff2      variable, wght 300 to 900; source of the static files
  Inter-Variable.woff2      variable, wght 100 to 900, opsz 14 to 32; source of the static files
  OFL-Rubik.txt
  OFL-Inter.txt
```

- Both families use the SIL Open Font License. Keep the licence files beside the fonts.
- The site serves one static file per weight it uses: Inter 400, 500, 600 and 700, Rubik 600 and
  700. The game's embedded browser runs under Wine, whose text stack ignores a variable font's
  axes and draws every weight at the font's default (Rubik Light, for instance). No
  `unicode-range` subsetting in the first version.
- `@font-face` uses `url()` sources only, with no `local()`: an installed face with the same name
  could stand in for ours. `font-display: swap`.
- Preload Inter 400 and Rubik 700 with
  `<link rel="preload" href="/resources/fonts/Inter-400.woff2" as="font" type="font/woff2" crossorigin>`
  (and the same for Rubik). Fonts are always fetched in CORS mode, so a preload without
  `crossorigin` is fetched twice.
- The files are in the repository. Where they came from, so an update can repeat it:
  - Inter 4.1 (font version 4.001): `docs/font-files/InterVariable.woff2` and `LICENSE.txt` at
    tag `v4.1` of github.com/rsms/inter, saved unchanged as `Inter-Variable.woff2` (352 KB) and
    `OFL-Inter.txt`.
  - Rubik 2.300: `fonts/variable/Rubik[wght].ttf` and `OFL.txt` from the `main` branch of
    github.com/googlefonts/rubik. Upstream ships no woff2, so the font is converted without
    subsetting:
    `python3 -m fontTools.ttLib.woff2 compress -o Rubik-Variable.woff2 "Rubik[wght].ttf"`
    (needs `fonttools` and `brotli`). The result is `Rubik-Variable.woff2` (112 KB); the licence
    is saved as `OFL-Rubik.txt`.
  - The static files are instances of the variable ones, Inter at its text optical size:
    `python3 -m fontTools.varLib.instancer -o Inter-500.woff2 Inter-Variable.woff2 wght=500 opsz=14`
    and `python3 -m fontTools.varLib.instancer -o Rubik-700.woff2 Rubik-Variable.woff2 wght=700`,
    once per weight.
- Chinese, Japanese and Korean use the reader's system fonts. A web font for those scripts is too
  large to justify. `--font-script` is chosen by page language, with the language's own families
  before `system-ui`:

| `lang` | `--font-script` |
| --- | --- |
| default | `system-ui, sans-serif` |
| `zh-Hans` | `"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif` |
| `zh-Hant` | `"PingFang TC", "Microsoft JhengHei", "Noto Sans CJK TC", system-ui, sans-serif` |
| `ja` | `"Hiragino Sans", "Yu Gothic UI", "Noto Sans CJK JP", system-ui, sans-serif` |
| `ko` | `"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", system-ui, sans-serif` |

### 3.3 Type scale

Sizes are in `rem` so they follow the reader's browser and operating system text size. Fluid sizes
use `clamp()` and grow linearly from a 375px to a 1280px viewport.

| Element | Family | Weight | Size | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Display (h1) | Rubik | 700 | `clamp(2.5rem, 1.671rem + 3.536vw, 4.5rem)` (40 to 72px) | 1.05 | -0.02em |
| Heading 2 | Rubik | 600 | `clamp(1.75rem, 1.439rem + 1.326vw, 2.5rem)` (28 to 40px) | 1.15 | -0.01em |
| Step numeral | Rubik | 600 | Same as heading 2 | 1 | 0 |
| Heading 3 | Rubik | 600 | 1.25rem (20px) | 1.3 | 0 |
| Wordmark | Rubik | 700 | 1.25rem (20px) | 1 | -0.01em |
| Lead | Inter | 400 | `clamp(1.0625rem, 0.985rem + 0.332vw, 1.25rem)` (17 to 20px) | 1.55 | 0 |
| Body | Inter | 400 | 1rem (16px) | 1.65 | 0 |
| Body, medium | Inter | 500 | 1rem | 1.65 | 0 |
| Small | Inter | 400 | 0.875rem (14px) | 1.5 | 0 |
| Small, in lists and tables (chips, facts, file table, hint text, footer) | Inter | 400 | 0.875rem | 1.65 | 0 |
| Caption, badge | Inter | 500 | 0.8125rem (13px) | 1.4 | 0 |
| Navigation link, language button | Inter | 500 | 0.9375rem (15px) | 1 | 0 |
| Button | Inter | 600 | 1rem | 1.25 | 0 |
| Button, large | Inter | 600 | 1.0625rem (17px) | 1.25 | 0 |
| Button, small | Inter | 600 | 0.875rem | 1.25 | 0 |
| System option, checksum trigger | Inter | 500 | 0.875rem | 1.25 | 0 |
| Table header | Inter | 500 | 0.875rem | 1.65 | 0 |
| Table cell, release date | Inter | 400, tabular figures | 0.875rem | 1.65 | 0 |
| Footer column heading | Inter | 600 | 0.875rem | 1.5 | 0 |
| Code, checksum | Monospace | 400 | 0.8125rem | 1.5 | 0 |

Body, medium is used for source links, menu rows, the "All files" summary, the switch legend,
release links and guide answers.

Rules:

- Headings use `text-wrap: balance`, except the featured installer heading, which wraps greedily
  so it never breaks inside "All-in-one". Paragraphs use `text-wrap: pretty`.
- Body text measures at most 40rem (about 70 characters).
- Nothing is smaller than 0.8125rem.
- Tracking is 0 on h1, h2 and the wordmark in Arabic, Persian, Urdu, Chinese, Japanese and Korean
  (`:lang(ar)`, `fa`, `ur`, `zh`, `ja`, `ko`). Negative tracking breaks Arabic joining and crowds
  CJK.
- For Chinese, Japanese and Korean pages: line height 1.8 for body, `line-break: strict` for
  Japanese and `word-break: keep-all` for Korean. File names already wrap anywhere (section
  6.17), so `keep-all` cannot push them out of their column.

## 4. Imagery: band backgrounds

### 4.1 Concept

Each band has a background slot. A slot is filled by one SVG file per theme, and the files can be
replaced at any time without touching layout or styles. The site ships with an original landscape
in those slots.

The shipped artwork is a landscape of five rolling ridge lines, drawn as flat vector silhouettes,
with a sun or moon and two bands of mist. It does the job that the game screenshots do on
grasscutter.io (a landscape behind the text, held still while the page scrolls over it) with art
that belongs to the project. The light theme file is morning: pale sky warming to gold at the
horizon, blue-grey ridges turning green toward the viewer. The dark theme file is night: the same
ridges in deep blue under a moon.

### 4.2 Slots and files

```
resources/scenes/
  hero-light.svg          home hero and every page title band, light theme
  hero-dark.svg           the same slot, dark theme
  contribute-light.svg    contribute band, light theme
  contribute-dark.svg     the same slot, dark theme
```

- A slot is a CSS custom property that holds the file's address (`--scene-hero`,
  `--scene-contribute`). The dark value is set under `prefers-color-scheme: dark`.
- Each band holds an empty `div.scene` with `aria-hidden="true"`. It fills the band
  (`position: absolute; inset: 0; z-index: -1`) and paints the file as its background:
  `var(--sunk) <file> center bottom / cover no-repeat`. `--sunk` shows while the file loads. A
  separate element is used so the pinned effect (section 4.4) can move it.
- In right-to-left pages the scene is mirrored with `scale: -1 1`, so the sun or moon stays on the
  side away from the text. The individual `scale` property composes with the pin transform.
- To replace a background, overwrite the two files for that slot. To use one image for both
  themes, save the same file under both names. Nothing else changes.
- The background is decorative. It is a CSS background, so assistive technology ignores it, and
  `.scene` is hidden in forced-colours mode.

### 4.3 Rules for artwork

These apply to the shipped files and to any replacement.

| Rule | Reason |
| --- | --- |
| Artboard 3200 by 900 units (32:9), with `width`, `height` and `viewBox` set | Gives the file an intrinsic size and a known aspect ratio for `cover` |
| The subject sits in the bottom 60% | The image is anchored to the bottom of the band and the top crops first on wide screens |
| The top quarter holds only sky, glow, and at most the top of the sun or moon | The header sits there, and on very wide bands it crops away |
| Nothing essential in the outer thirds | A portrait phone shows only the middle 400 to 500 units; the sides crop first |
| No text, logos or interface in the image | Text must be live so it translates and scales |
| No game screenshots, characters, logos or interface elements | No permission to use them |
| Flat fills and simple gradients; no embedded raster images, scripts or external references | Keeps each file small (the shipped ones are about 10 KB) and safe to load as an image |
| Any colours | Text always sits on at least 90% canvas (section 2.3) |

The shipped files follow one structure so they are easy to edit in a vector editor, painted in
this order:

- `sky`: a full-size rectangle with a vertical gradient.
- `glow`: a circle, radius 150, with a radial gradient at 25% opacity fading to nothing.
- `disc`: the sun or moon, a circle of radius 60 at the same centre. The centre is at y 250. It is
  at x 2080 in the hero files (inline-end, away from the text) and at x 1120 in the contribute
  files (inline-start, away from the mirrored text).
- `ridge-1` (farthest) and `ridge-2`, then `mist-1`, then `ridge-3` and `ridge-4`, then `mist-2`,
  then `ridge-5` (nearest). The ridge paths were generated from seeded noise for this project and
  have no third-party source.
- `mist-1` and `mist-2`: full-width rectangles, 180 units tall, at y 520 and y 690. Their colour
  fades from nothing to the stated opacity at the middle and back to nothing.

Palettes of the shipped files:

| Part | Hero light | Hero dark | Contribute light | Contribute dark |
| --- | --- | --- | --- | --- |
| Sky top | `#CFE4EA` | `#0A1C2C` | `#D9E8E4` | `#0C2030` |
| Sky middle (45%) | `#E6F0EC` | `#143449` | `#EDEFDC` | `#1C4050` |
| Sky horizon (78%) | `#F7EBCB` | `#2C5A72` | `#F6DDB5` | `#3B6A6A` |
| Sun / moon and glow | `#FBE3A0` | `#F4E7B8` | `#FBE3A0` | `#F4E7B8` |
| Ridge 1, farthest | `#B5D3D9` | `#2B5B76` | `#BFD9CF` | `#2A6468` |
| Ridge 2 | `#8DBAC4` | `#224C66` | `#93C2B2` | `#215558` |
| Ridge 3 | `#5E9AA6` | `#1A3F57` | `#62A592` | `#184548` |
| Ridge 4 | `#327B80` | `#133347` | `#37836F` | `#12373B` |
| Ridge 5, nearest | `#1F6B5C` | `#0D2738` | `#1E6654` | `#0C2A30` |
| Mist | white at 50% | `#A0C8DC` at 14% | white at 50% | `#A0C8DC` at 14% |

The hero files lean blue and the contribute files lean green, the way Grasscutter's two bands lean
navy and cyan.

### 4.4 Scroll behaviour

Grasscutter pins its wallpapers with `background-attachment: fixed`, which is unreliable on iOS.
Here the scene of the first band on each page (the hero or the page title band, marked
`band--top`) is moved with a scroll-driven CSS animation instead.

- The band declares `view-timeline: --band block` and `view-timeline-inset: 0`, because the
  default `auto` takes the 5rem `scroll-padding-top` and shifts the range. Its scene runs
  `animation: pin linear both; animation-timeline: --band; animation-range: exit-crossing`, with
  the keyframe `to { transform: translateY(calc(var(--scene-pin) * 100%)) }`.
- `exit-crossing` runs from scroll 0 (the band's top edge at the top of the viewport) until the
  band's bottom edge reaches the top of the viewport: exactly one band height of scroll. The
  scene is the band's size, so the image moves `--scene-pin` times as far as the page. This holds
  for bands taller than the viewport too.
- The default `--scene-pin` is 0.75: the image lags well behind the page, and the next section
  rises over it like a curtain. At 1 the image is fully pinned, exactly as on grasscutter.io. At
  0 it scrolls with the page.
- At scroll zero the image is framed exactly as designed, whatever the value.
- Bands further down the page are still. Their backgrounds scroll with the page.
- Only `transform` is animated, so the work stays on the compositor.
- Gate it behind `@supports ((animation-timeline: view()) and (animation-range: entry))` and
  `@media (prefers-reduced-motion: no-preference)`. Older browsers and reduced-motion readers get
  the still image, which scrolls normally. There is no fallback effect.

### 4.5 Scrim

Text over a background sits on a scrim made of the canvas colour, so it reads as mist rolling in
from the text side. The scrim belongs to the band, not to the image, so it survives a change of
artwork.

- It is drawn by the text column's `::before`, which reaches far past the column
  (`inset-block: -100vb`, `inset-inline: -100vi -16rem`) and is clipped by the band. The band sets
  `isolation: isolate` so the scene and the scrim (both `z-index: -1`) stack inside it.
- The `::before` is filled with solid `--canvas` and faded with a `mask-image` gradient. The stops
  below are mask opacities. A background gradient that mixes canvas with `transparent` is not
  used: Chromium draws its last step unevenly, which leaves a hard edge on dark artwork.
- Wide: solid canvas from the band's inline-start edge to 14rem short of the column's end, 90%
  canvas at the column's end, 30% canvas 9rem past it, and fully clear 16rem past it. The middle
  stop slows the end of the fade, so it leaves no visible edge on a dark ridge. The gradient
  mask stops are `#000 calc(100% - 30rem)`, `rgb(0 0 0 / 0.9) calc(100% - 16rem)`,
  `rgb(0 0 0 / 0.3) calc(100% - 7rem)` and `transparent`.
- Gradient directions are physical even though the insets are logical, so the direction comes
  from a `--scrim-dir` property: `to right` by default, `to left` in right-to-left pages and in
  the mirrored band, and `to right` again for the mirrored band in a right-to-left page. Only the
  direction changes; the logical insets flip by themselves. The mirrored band uses
  `inset-inline: -16rem -100vi`.
- Below 53.75rem the scrim runs top to bottom over the full width: solid from the top of the band
  to 8rem above the bottom of the text, 90% at the bottom of the text, and clear 10rem below it.
  The band's bottom padding is `max(10rem, 35vw)`, so the fade always ends inside the band and the
  ridges show beneath the text.
- In page title bands below 53.75rem the fade is shorter: solid to 4rem above the bottom of the
  text, 90% at the bottom of the text, clear 5rem below it.
- No text may sit where the scrim is weaker than 90%.

### 4.6 Sizing across aspect ratios

`cover` with a bottom-centre anchor handles every shape with one rule:

- A band narrower than 32:9 scales the image to the band's height and crops the sides evenly.
  A portrait phone sees the middle of the image at full height.
- A band wider than 32:9 scales the image to the band's width and crops the top.
- Page title bands are short, so they are usually wider than 32:9. They show the full width of
  the image and its lower part.
- The hero is 46rem tall at most unless its content needs more, so on screens wider than about
  2617px it is wider than 32:9 and its top crops. On a 3440px screen the sun or moon moves up behind the header; on a 5120px screen
  it crops away. The header backdrop keeps everything readable, so this is accepted.

### 4.7 Other imagery

- No stock photography and no generated raster images.
- Social preview image (1200 by 630): the dark hero background with the wordmark. This is the one
  place where text is baked into an image, because the format requires it.

## 5. Icons

One pack: **Phosphor Icons** (MIT licence), Regular weight throughout. It has interface icons and
the brand marks this site needs (GitHub, GitLab, Discord, Windows, Linux) in one consistent
style, so no second pack is needed.

- Ship as an inline SVG sprite containing only the icons in use. Keep the licence in
  `resources/icons/`.
- Icons take `currentColor` and are sized in `em`: 1.25em beside text, 2rem for project icons,
  0.9em for the language button's caret.
- Every icon that stands alone has an accessible name on its link or button. Icons beside a text
  label are `aria-hidden`.
- Brand marks appear only as a pointer to that service, never as decoration.
- `arrow-square-out` and `caret-down` keep their orientation in right-to-left layouts.
  `caret-down` rotates 180 degrees when the "All files" disclosure is open.

| Use | Icon |
| --- | --- |
| Download | `download-simple` |
| Source on GitHub | `github-logo` |
| Source on GitLab | `gitlab-logo-simple` |
| Discord | `discord-logo` |
| Windows, Linux | `windows-logo`, `linux-logo` |
| All-in-one installer | `package` |
| Server | `hard-drives` |
| Client | `puzzle-piece` |
| Launcher | `rocket-launch` |
| Language menu | `translate` |
| Current language | `check` |
| Menu open, close | `list`, `x` |
| Disclosure | `caret-down` |
| Checksum | `fingerprint` |
| Recommended | `seal-check` |
| Pre-release | `flask` |
| Caution | `warning` |
| Leaves the site | `arrow-square-out` |

## 6. Layout tokens and components

### 6.0 Layout tokens

| Token | Value |
| --- | --- |
| Spacing scale | 4, 8, 12, 16, 24, 32, 48, 64, 96px (`--space-1` to `--space-9`: 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6rem) |
| Container | 75rem (1200px) maximum, centred |
| Gutter | `clamp(1rem, 4vw, 2.5rem)` on each side |
| Section padding | `clamp(3rem, 8vw, 6rem)` top and bottom |
| Section head | Heading and optional muted sentence, 0.75rem apart, at most 40rem wide, 2rem above the content |
| Downloads page blocks | 2rem apart |
| Text measure | 40rem maximum |
| Band text column | 36rem maximum |
| Header height | 4rem |
| Control radius | 6px (buttons, callouts, menus and their items, part tiles, checksum hint, outer corners of the system switch) |
| Panel radius | 14px (bundle, featured download, releases panel) |
| Pill radius | 999px (badges only) |
| Border | 1px `--border`; 4px `--caution` (callout) on the inline-start edge |
| Elevation | None. Surfaces are separated by colour and border, not shadow. Floating layers (language list, checksum hint) use `--surface` with a 1px `--border-strong` outline. |
| Stacking | Skip link 200, header 100, checksum hint 10. Each band is its own stacking context. |
| Minimum target | 2.75rem (44px) in both directions for standalone controls; inline text links rely on the WCAG 2.5.8 inline exception |

Breakpoints, in rem so they respond to zoom. Base styles are the wide layout; narrower layouts
override them with range syntax (`@media (width < 53.75rem)`, `@media (width < 40rem)`), so a
viewport of exactly 53.75rem is wide.

| Name | Width | What changes |
| --- | --- | --- |
| Wide | 53.75rem (860px) and up | Full navigation; side scrim; two-column about section; three steps and three part tiles in a row; project actions on the row; four-column footer |
| Medium | below 53.75rem | Header shows wordmark, Download and menu button; vertical scrim with text at the top of each band; one column for steps, part tiles and the about section; project actions under the body; two-column footer |
| Narrow | below 40rem | File tables become stacked blocks; guide rows stack; the system switch becomes three equal columns without icons |
| Container cap | 75rem and up | Content stops growing; the scene keeps filling the width |

All spacing and positioning uses logical properties (`margin-inline`, `inset-inline-start`,
`text-align: start`). The two physical exceptions are the scrim's gradient direction (section
4.5) and the scene mirror (section 4.2).

### 6.1 Wordmark

"Open Shen" in Rubik 700, 1.25rem, line height 1, tracking -0.01em, `--text`, no underline. In the
header it links to the home page, and the link is at least 2.75rem tall (inline-flex, centred);
in the footer it is plain text. When a logo exists it sits to
the inline-start of the wordmark at 1.75rem tall.

### 6.2 Header

```
wide     Open Shen        Downloads  About  [gh] [dc]  [tr English ▾]  [↓ Download]
medium   Open Shen                                            [↓ Download]  [≡]
```

- Fixed to the top, 4rem tall, full width, content inside the container. `html` sets
  `scroll-padding-top: calc(4rem + 1rem)` so anchored and focused content never lands under it
  (WCAG 2.4.11). It stays fixed at every viewport height.
- Wide contents, start to end: wordmark (pushes the rest to the inline end); navigation links
  (Downloads, Docs if it exists, About); icon links (Source code on GitHub, Discord); language
  button (section 6.5); Download button (section 6.3). Items are 1rem apart; navigation items are
  0.25rem apart.
- Below 53.75rem: wordmark, Download button, menu button (section 6.4), 0.5rem apart. The header
  `nav` is hidden.
- Source order is the visual order at every width: wordmark, `nav` (links, icon links, language
  button), Download button, menu button. No CSS `order`.
- Navigation links, icon links, the language button and the menu button share one style: at
  least 2.75rem in both directions, content centred, 0.75rem inline padding, Inter 500 0.9375rem,
  `--text`, no underline, control radius.
- Backdrop: the header is never clearer than 90% canvas. Its own background is `--canvas` at 90%.
  A `::before` layer behind the content is solid `--canvas` with a 1px `--border` bottom edge, and
  its opacity runs from 0 to 1 across the first 6rem of scroll
  (`animation-timeline: scroll(); animation-range: 0 6rem`). The animation sits behind
  `@supports ((animation-timeline: scroll()) and (animation-range: 0 1px))` and
  `prefers-reduced-motion: no-preference`. Otherwise the header is solid from the start.

| State | Navigation item |
| --- | --- |
| Rest | `--text` on the header backdrop |
| Hover | 9% `--text` tint behind the item, no transition |
| Current page | `aria-current="page"`, a 2px `--accent-line` bottom border, square corners. A border (not a shadow) so it survives forced-colours mode |
| Focus | Focus ring (section 6.23) |

- Accessibility: the navigation is a `nav` labelled "Main"; below 53.75rem, where it is hidden,
  the menu (section 6.4) is that `nav`. Icon links have the names "Source code on GitHub" and
  "Discord".
- Localisation: the 53.75rem breakpoint is fixed. Every locale's navigation labels are tested at
  that width. If they do not fit, the translation is shortened; the breakpoint does not move.

### 6.3 Header Download button

The gold button that is always in the header, at every width and on every page.

- Anatomy: `download-simple` icon and the label "Download". A link to the downloads page.
- A regular primary button (section 6.7) with tighter inline padding: at least 2.75rem tall,
  1rem inline padding.
- Wide: the last item in the header. Below 53.75rem: between the wordmark and the menu button.
- States: those of the primary button (section 6.7).
- Accessibility: its name is its visible label, "Download". It is a link, not a button element.
- Below 22.5rem the icon is hidden, so the wordmark, which never wraps, keeps its line at 320px.
- Localisation: the label is one word in English. Translations are tested in the header at
  53.75rem and at 320px.

### 6.4 Mobile menu

- A `nav` labelled "Main" with `popover`, opened by the menu button with `popovertarget`,
  directly under the header: full width, `--surface`, 1px `--border` bottom edge, padding 0.75rem
  block-start, 1.5rem block-end and the gutter inline.
- At most `calc(100dvh - 4rem)` tall, scrolling inside itself (`overflow-y: auto`), so every row
  stays reachable on a landscape phone or at 400% zoom.
- Rows: Downloads, Docs (if it exists), About, Source code on GitHub (with host logo), Discord,
  and "Language: English" (with the `translate` icon). Each row is at least 3rem tall, Inter 500
  1rem, `--text`, no underline, icon 0.75rem before the label, 1px `--border` line below.
- The language row is a `button` with `popovertarget="langs"`, so the language list (section
  6.5) opens as a nested popover.
- Behaviour: the menu appears with no transition. The first link carries `autofocus`, so focus
  moves into the menu when it opens; the browser returns focus to the menu button when it closes.
  It closes on Escape and on a press outside it (popover light dismiss). Following a link to
  another page closes it; a link to a place on the same page needs a click handler that hides
  the popover, because the browser does not.
- A `toggle` handler swaps the menu button's icon from `list` to `x` and its accessible name from
  "Menu" to "Close menu".

| State | Menu button |
| --- | --- |
| Closed | `list` icon, name "Menu" |
| Open | `x` icon, name "Close menu", `aria-expanded="true"` from `popovertarget` |

### 6.5 Language menu

- Trigger: a button with `popovertarget="langs"`: `translate` icon, the current language's own
  name ("English", "中文", "Русский"), and a 0.9em `caret-down`. It is a disclosure, not an ARIA
  menu: no `aria-haspopup` and no arrow-key handling. The browser supplies `aria-expanded`.
- List: a popover holding a plain `ul` of links. `--surface`, 1px `--border-strong` outline,
  control radius, 0.5rem padding, at least 12rem wide.
- Position: at 53.75rem and up, where anchor positioning is supported, the header trigger has
  `anchor-name: --lang` and the list sits under it with `position-area: block-end
  span-inline-start` and 0.5rem of space; the anchor rules sit inside `@media (width >= 53.75rem)`.
  Otherwise, and always below 53.75rem, where the trigger is the menu row, the list is fixed under
  the header, aligned to the container's inline-end edge.
- Items: at least 2.75rem tall, 0.75rem inline padding, control radius, `--text`, no underline,
  the language's own name at the start and a `check` icon at the end. The icon is visible only on
  the current language.
- Each link carries `lang` and `hreflang` for its language. A name in a right-to-left script is
  wrapped in an element with `dir="rtl"` (for example `<span dir="rtl">العربية</span>`).

| State | Language item |
| --- | --- |
| Rest | `--text`, check icon hidden |
| Hover | 9% `--text` tint |
| Current | `aria-current="true"`, check icon shown |
| Focus | Focus ring |

- No flags. Flags stand for countries, not languages.

### 6.6 Band

The full-width section that holds a scene (section 4), a scrim, and a text column.

| Variant | Minimum height | Text column | Bottom padding | Used for |
| --- | --- | --- | --- | --- |
| Hero | `min(46rem, 92svh)` | Inline-start, vertically centred | 4rem | Home hero |
| Mirrored | `min(34rem, 80svh)` | Inline-end, vertically centred; text stays start-aligned | 4rem | Contribute band |
| Page title | `clamp(15rem, 38svh, 21rem)` | Inline-start, bottom-aligned | 2rem | Top of Downloads and other inner pages |

- Top padding is the header height plus 2rem, so content never sits under the header.
- The text column is at most 36rem wide. Its children are 1.5rem apart; in the page title band
  they are 0.75rem apart. Buttons in a row are 0.75rem apart and wrap.
- Heights are minimums. A band grows to fit its content, so long translations and large text
  sizes never clip.
- Below 53.75rem the text column aligns to the top of every band and the mirrored column moves to
  the inline-start side. The bottom padding becomes `max(10rem, 35vw)`, or 5rem in page title
  bands, so the ridges show beneath the text (section 4.5).
- The band sets `position: relative`, `isolation: isolate` and `overflow: clip`.

### 6.7 Button

| Variant | Fill | Text | Border | Hover |
| --- | --- | --- | --- | --- |
| Primary | `--accent` | `--on-accent` | 1px `--accent-border` | `--accent-hover` |
| Secondary | `--canvas` at 80% | `--text` | 1px `--border-strong` | `--text` mixed 9% into `--canvas` |

| Size | Minimum height | Inline padding | Font | Used for |
| --- | --- | --- | --- | --- |
| Regular | 2.75rem | 1.25rem | Inter 600 1rem | Project rows, installer row, not-found page |
| Large | 3.25rem | 1.5rem | Inter 600 1.0625rem | Bands, featured download |
| Small | 2.75rem | 0.75rem | Inter 600 0.875rem | Copy buttons in the checksum hint |

- Block padding 0.5rem; control radius. Icon, when present, leads the label with a 0.5rem gap.
- At most one primary button per band or panel.
- Buttons that navigate are links styled as buttons.
- Labels are sentence case and say what happens: "Download", "Download for Windows", "Source
  code", "Contribute on GitHub". Labels wrap onto a second line before they truncate.

| State | Look |
| --- | --- |
| Hover | Fill changes as in the variant table, 120ms ease |
| Focus | Focus ring (section 6.23) |
| Pressed | Moves down 1px, no transition |
| Forced colours | Border becomes `ButtonText` |

There is no disabled state. A download that does not exist yet is replaced by text (section
7.2), never shown as a dead button.

### 6.8 Source link

A text link with the host's logo in front: "Source on GitHub" or "Source on GitLab". The logo and
the host name both come from the project's `sourceHost` value. In the header, where space is
tight, it is the logo alone with "Source code on GitHub" as its accessible name.

- At least 2.75rem tall, inline-flex, 0.5rem between icon and label, Inter 500, `--link`,
  underlined.
- The same style is used for the other standalone links that sit beside buttons or close a
  panel: "Release notes", "All downloads", and the Download link in a part tile (section 6.13).
- States: hover changes nothing but the cursor (the underline is always there); focus shows the
  focus ring.

### 6.9 Badge

Pill outline in its own colour, with icon and label: 1px `currentColor` border, pill radius,
padding 0.125rem 0.5rem, 0.25rem between icon and label, Inter 500 0.8125rem, line height 1.4.

| Badge | Colour | Icon | Used on |
| --- | --- | --- | --- |
| Recommended | `--success` | `seal-check` | The installer, everywhere it appears as a project |
| Pre-release | `--caution` | `flask` | A project whose latest release is a pre-release |

The label carries the meaning; colour and icon support it.

### 6.10 Chip

A small, `--text-muted` fact with an optional leading icon: a version ("Version 1.0.0"), a release
date ("Released 2 December 2026"), a system ("Windows", "Linux"), or a file ("EXE file, 64-bit,
84 MB").

- Inline-flex, Inter 400 0.875rem, 0.25rem between icon and text. Not interactive, not pills.
- Chips sit in a wrapping row, 0.5rem apart between lines and 1rem apart within a line.
- Each chip is one translatable message with placeholders (`Version {version}`,
  `{type} file, {arch}, {size}`). Code never builds a chip by joining translated fragments.

### 6.11 Steps

The "Playing in three steps" strip on the home page.

- Anatomy: an `ol` of three items. Each item has a numeral, a heading 3 and one muted sentence.
- The numeral comes from a CSS counter in `::before`: Rubik 600 at heading 2 size, line height 1,
  `--link`. It is not part of the translated text.
- Each item has a 1px `--border-strong` rule on its block-start edge and 1rem of padding below
  the rule. Its children are 0.5rem apart.
- Wide: three equal columns, 2rem apart. Below 53.75rem: one column, items 1.5rem apart.
- Accessibility: a real ordered list with `role="list"` (Safari drops list semantics when markers
  are removed), so screen readers announce the item count and position.
- Localisation: the numerals are decimal digits in every language. Step text is three short
  messages; nothing is joined.
- No states.

### 6.12 Bundle

The "Four projects, one install" panel on the home page: the installer, with the three projects
it contains nested inside it.

- Anatomy: a panel holding the installer row (section 6.14, with no padding and no rule) and then
  a list of three part tiles (section 6.13) in the order Launcher, Client, Server.
- `--surface`, 1px `--border`, panel radius, padding `clamp(1.25rem, 3vw, 2rem)`. Its children are
  1.5rem apart. It sits in a section with the `--sunk` background.
- The installer row has the Recommended badge, a regular secondary Download button that goes to
  the downloads page, and a Source link.
- Part tiles: three equal columns, 1rem apart. Below 53.75rem: one column.
- No states: the bundle shows no release data.
- Accessibility: the part tiles are a `ul` with `role="list"`. The installer's Download button has
  the name "Download, All-in-one installer" (visible label first, section 9).

### 6.13 Part tile

One of the three projects inside the bundle.

- Anatomy, top to bottom: project icon (2rem, `--text-muted`), heading 3 with the project name,
  one muted sentence, then a row with a Download link and a Source link.
- `--sunk` background, control radius, no border, 1.5rem padding, children 0.5rem apart. The link
  row is 0.5rem below the sentence; its links are 1rem apart and wrap 0.25rem apart.
- Both links use the source-link style (section 6.8), so the bundle keeps one gold button at most.
  Download goes to the project's row on the downloads page (`#launcher`, `#client`, `#server`).
- States: those of the source link.
- Accessibility: the Download link has the name "Download, Launcher" (and so on): the visible
  label first, then the project.
- Localisation: tiles grow in height with their text; all three in a row stretch to the tallest.

### 6.14 Project row

One project in the list on the downloads page. The bundle's installer row uses the same layout.

```
wide
┌──────┬────────────────────────────────────────────────┬──────────────────────────────┐
│ icon │ Name  [badge]                                  │ [↓ Download]  logo Source on │
│      │ One-line description                           │                              │
│      │ chips                                          │                              │
│      │ ▸ All files                                    │                              │
└──────┴────────────────────────────────────────────────┴──────────────────────────────┘
below 53.75rem
┌──────┬──────────────────────────────┐
│ icon │ Name  [badge]                │
│      │ One-line description         │
│      │ chips                        │
│      │ ▸ All files                  │
│      │ [↓ Download]  logo Source on │
└──────┴──────────────────────────────┘
```

- Grid of icon, body and actions: 0.5rem between lines, 1.5rem between columns, top-aligned.
  The actions column is at most 16rem wide and its items wrap inside it. Below 53.75rem the
  actions move under the body.
- Rows have 1.5rem of padding above and below and a 1px `--border` line below; the list has one
  line above the first row. No card background.
- Icon 2rem, `--text-muted`, 0.125rem down from the top. Name is a heading 3; a badge sits beside
  it, 0.75rem away. Description is `--text-muted`. Body items are 0.25rem apart.
- Actions wrap, 1.5rem apart in a line and 0.5rem between lines. Download is a regular secondary
  button. Only the installer in the featured panel gets a primary button.
- States: section 7.2.

### 6.15 Featured download panel

The installer on the downloads page.

- `--surface`, panel radius, 1px `--border`, padding `clamp(1.25rem, 3vw, 2rem)`, children 1.5rem
  apart.
- Contents top to bottom: heading 2 with the Recommended badge (1rem apart, wrapping); a
  description in body text; chips (version, release date, Windows, Linux); a row with the large
  primary Download button, the Source link and a "Release notes" link (0.75rem apart, wrapping);
  a chip row for the file the button downloads (type, architecture, size) and its checksum
  control; the "All files" disclosure.
- The button label, the file chip and the checksum follow the system switch (section 6.16).
- Anchor: `#installer`.
- States: section 7.2.

### 6.16 System switch

"Show downloads for", at the top of the downloads page: one choice of Windows or Linux that sets
every system-specific label and link on the page. ARM builds are listed only in "All files".

- Anatomy: a `fieldset` with the legend "Show downloads for" and two radio options: Windows
  (`windows-logo`) and Linux (`linux-logo`). The legend sits at the
  inline-start of the options, 1rem from them, Inter 500 1rem. The fieldset has no border,
  margin or padding.
- Options are joined into one segmented control: each is at least 2.75rem tall, 1rem inline
  padding, 0.5rem between icon and label, Inter 500 0.875rem, a 1px `--border-strong` outline
  that overlaps its neighbour's by 1px. The outer corners take the control radius.
- The real radio input covers its option (`position: absolute; inset: 0; opacity: 0`), so the
  whole option is the target.
- Below 40rem the options become one full-width row of two equal columns under the legend:
  centred labels, 0.5rem inline padding, no icons. Each stays 2.75rem tall.
- Starting choice: from the user agent. Linux (not Android, on any architecture) picks Linux;
  everything else (Windows, Windows on ARM, macOS, phones,
  unknown) picks Windows. Detection is a guess, so the switch is always shown and the reader's
  choice wins. The choice is not remembered.
- What it changes: the labels and links of the featured button and of every system-specific
  project button ("Download for Windows", "Download for Linux"), and
  the featured file chip and its checksum. "All files" tables always list every file. The
  client's button never changes.

| State | Option |
| --- | --- |
| Rest | `--text` on the page, `--border-strong` outline |
| Hover | No change except the pointer cursor |
| Checked | `--text` fill and border, `--canvas` label (15.2 light, 13.0 dark) |
| Focus | Focus ring around the option, raised above its neighbours |
| Forced colours | The checked option uses `Highlight` fill and `HighlightText` label with `forced-color-adjust: none`, because the forced palette would erase the `--text` fill |
| Scripts off | The fieldset carries `hidden`, which script removes, so the switch is not shown. Every label reads Windows and the "All files" tables still list every file |

- Accessibility: native radios in a `fieldset` with a `legend`, so arrow keys move the choice and
  the group is announced as "Show downloads for".
- Localisation: option labels are short nouns. Long translations wrap inside their column below
  40rem; the row never scrolls sideways.

### 6.17 File table

A disclosure labelled "All files" opens a table with the columns File, System, Size and
Checksum. It appears in the featured panel and in every project row that has more than one file.
It is closed by default (the preview opens the server's to show it).

- Disclosure: a native `details` with a 1px `--border` line above it. The `summary` is at least
  2.75rem tall, `--link`, Inter 500, with `caret-down` after the label 0.5rem away. The browser's
  own marker is hidden (`summary { display: inline-flex; list-style: none }` and
  `summary::-webkit-details-marker { display: none }`). The caret rotates
  180 degrees when open, over 150ms when reduced motion is not requested.
- Table: full width, Inter 0.875rem, tabular figures. Cells are start-aligned with 0.75rem block
  padding and 1rem inline-end padding, and a 1px `--border` line above each row. Header cells
  are Inter 500 `--text-muted`.
- Each file name is a direct download link, at least 2.75rem tall (inline-flex, centred). File
  names wrap anywhere (`overflow-wrap: anywhere`)
  at every width, so a long name never pushes the table wider than its panel.
- System is written out: "Windows, 64-bit", "Linux, 64-bit", "Linux, ARM 64-bit".
- Checksum holds the checksum control (section 6.18).
- Below 40rem each row becomes a stacked block, 0.75rem padding above and below, a 1px
  `--border` line above: file name on its own line, then system in `--text-muted`, then size and
  checksum side by side. The header row is visually hidden but stays in the accessibility tree.
- The table, its row groups, rows, header cells and cells carry explicit roles (`table`,
  `rowgroup`, `row`, `columnheader`, `cell`), because some browsers drop table semantics when
  table elements get a grid display.

| State | Summary |
| --- | --- |
| Closed | `caret-down` points down |
| Open | Caret rotated 180 degrees |
| Hover | No change except the pointer cursor |
| Focus | Focus ring |

A typical project has three files: Windows 64-bit, Linux 64-bit and Linux ARM 64-bit.

### 6.18 Checksum control

A file's SHA-256 hash is not printed in full on the page. It sits in a hint behind a small
control, so the page stays calm and the hash is one glance or one click away.

```
 ⌖ SHA-256                         trigger: fingerprint icon, dotted-underlined label
┌───────────────────────────────────────────┐
│ 9f2c41d07a6be85c0e3d1b7f64a2c9d85e10b3f7  │  full hash, code style, wraps anywhere
│ a4c6d2e8910fb35c7d4e6a12                  │
│ Click to copy the hash. Double-click to   │  instruction, small, muted
│ copy the check command.                   │
│ [Copy hash] [Copy check command]          │  the same two actions as small buttons
│ Hash copied                               │  status line, after a copy
└───────────────────────────────────────────┘
```

Trigger: a button with the `fingerprint` icon and the visible label "SHA-256", followed by
visually hidden text " checksum of <file>". At least 2.75rem tall, no padding, no border, `--link`,
Inter 500 0.875rem, dotted underline 0.25em below the text, 0.5rem between icon and label.

Hint: a floating layer (section 6.0) directly under the trigger, so the pointer can move into it
without it closing. `min(24rem, 86vw)` wide, 1rem padding, children 0.75rem apart, Inter
0.875rem `--text-muted`. The hash is monospace 0.8125rem, line height 1.5, `--text`, wraps
anywhere, `translate="no"`. The two buttons are small secondary buttons, 0.5rem apart. The status
line is Inter 500, hidden while empty.

- Placement: aligned to the trigger's start edge; in the last column of a file table, aligned to
  its end edge. Below 40rem, and below 53.75rem for a hint in a row of file chips, it spans the
  width of the enclosing panel or project row.
- The check command is ready to paste and matches the file's system:
  - Windows (PowerShell): `(Get-FileHash "<file>" -Algorithm SHA256).Hash -eq "<hash>"`
  - Linux: `echo "<hash>  <file>" | sha256sum --check`
- A file with no system (the client) takes its command from the system switch: PowerShell for
  Windows, `sha256sum` for Linux.

| Input | Result |
| --- | --- |
| Pointer hovers the control, or keyboard focus is inside it | The hint is open. |
| Click, tap, or Enter on the trigger | Copies the hash. The hint opens and stays open until dismissed. |
| Double-click the trigger | Copies the check command. The two clicks before it copy the hash, so the clipboard and the status end on the command. |
| "Copy hash" or "Copy check command" | The same two actions, for touch and keyboard, where double-click does not exist. |
| Escape while a hint is open, wherever focus is | Every open hint closes; focus returns to the trigger if it was in the hint. The next click, focus or pointer entry reopens it. |
| Focus leaves the control, a mouse or pen pointer leaves it, or a press lands outside it | The hint closes. A touch pointer leaving does not close it, because a lifted finger fires `pointerleave` right after a tap. |

| State | Status line and announcement |
| --- | --- |
| Before any copy | Status line hidden |
| Copied | "Hash copied" or "Check command copied", `--success` |
| Could not copy | "Could not copy", `--danger`. The clipboard is missing (an insecure origin) or refused. The hint stays open so the hash can be selected by hand |
| Release details loading | The control is not shown; the file chip shows a placeholder bar (section 7.2) |
| Release details failed | The control is not shown |

Accessibility:

- The hint is a disclosure, not a tooltip, because it holds buttons. The trigger has
  `aria-controls` pointing at the hint and `aria-expanded` kept in step with whether the hint is
  shown.
- `aria-describedby` on the trigger points only at the instruction line, not at the hash or the
  buttons.
- Status messages are announced by one persistent, visually hidden `role="status"` element outside
  every hint. Each copy clears it and fills it 100ms later, so a repeated message is announced
  again.
- Because the hint can be missed, the hashes are also reachable another way: each release
  publishes a checksum file, linked from "Other builds" on the downloads page.
- The hash and the file name are marked `translate="no"`.

### 6.19 Callout

`--surface`, control radius, 1px `--border`, 4px `--caution` edge on the inline-start side, 1rem
padding. A `warning` icon in `--caution` sits 0.75rem before the body text, nudged down 0.15em to
line up with the first line. One kind only: caution, used in "Other builds".

### 6.20 Facts list

A plain two-column description list in the about section: Licence, Runs on, Source.

- No panel. Terms in `--text-muted`, values in Inter 500 `--text`, both 0.875rem. Columns are
  1.5rem apart, rows 0.5rem apart. The term column is as wide as its longest term.
- Values may hold inline links ("GitHub and GitLab"); they use the inline target exception.
- Localisation: terms and values are separate messages. A long term widens its column; values
  wrap.
- No states.

### 6.21 Releases panel

"Latest releases", beside the about text on the home page: the three most recent releases across
all projects, newest first.

- `--surface`, 1px `--border`, panel radius, 1.5rem padding, children 0.75rem apart.
- Anatomy: heading 3 "Latest releases"; a `ul` of releases; an "All downloads" link
  (source-link style) to the downloads page.
- Each release is a row with a 1px `--border` line above it: a link with the project and version
  ("Server 1.0.0", Inter 500, at least 2.75rem tall) to that release's notes on GitHub, and its
  date at the inline end (`<time datetime>`, 0.875rem, `--text-muted`, tabular figures). Link and
  date are 1rem apart; a long name wraps and the date stays on the row.

| State | What the reader sees |
| --- | --- |
| Loaded | Up to three rows |
| Loading | Three rows of the same height, each with two placeholder bars (section 7.2) |
| Failed | The list is replaced by one muted line, "Could not load release details." The heading and "All downloads" stay |
| No releases yet | One muted line, "No releases yet." |
| Row hover, focus | As text links: no hover change; focus ring |

- Accessibility: a real list with `role="list"`. The date is plain text after the link, not part
  of its name.
- Localisation: dates are formatted for the page's language with `Intl.DateTimeFormat`. The
  project name and version are one message with a placeholder.

### 6.22 Footer

- 1px `--border` top edge, 3rem padding above and below, Inter 0.875rem in `--text-muted`.
- Wide: four columns (2:1:1:1), 2rem apart. The first holds the wordmark (0.75rem above the
  text) and the non-affiliation line. Then Project (Downloads, Release notes, Source code),
  Community (Discord, Contributing, Code of conduct) and Legal (Licence, Disclaimer). Release
  notes and Source code point to the server; Contributing and Code of conduct to the files in the
  server repository; Licence and Disclaimer to their inner pages (section 7.3).
- Below 53.75rem: the first column spans the width and the three link columns sit in a
  two-column grid.
- Column headings are h2 elements styled Inter 600 0.875rem, line height 1.5, no tracking,
  `--text`, 0.5rem above the links.
- Links are at least 2.75rem tall, `--text-muted`, underlined.

### 6.23 Shared behaviours

- **Focus ring**: 2px solid `--focus`, 2px offset, 2px radius, on `:focus-visible` for every
  interactive element.
- **Skip link**: "Skip to content", first in the tab order. It is fixed 0.5rem from the top and
  inline-start corner, at least 2.75rem tall (inline-flex, centred), 0.5rem by 1rem padding, `--surface`, `--text`, control radius, and moved
  out of view until it has focus.
- **Text links**: `--link`, always underlined, 0.2em underline offset. Header and menu items are
  navigation and are not underlined.
- **External links**: links in the "Other builds" list that leave the site carry
  `arrow-square-out`. Elsewhere the logo or the label names the destination (Source on GitHub,
  Discord, Contribute on GitHub), or the link downloads a file, so no icon is added. All links
  open in the same tab.
- **Marker-less lists**: every `ul` or `ol` styled without markers carries `role="list"`.

## 7. Pages

### 7.1 Home

```
wide (53.75rem and up)
┌────────────────────────────────────────────────────────────────────────────┐
│ Open Shen       Downloads  About  [gh] [dc]  [tr English ▾]  [↓ Download]  │ header
│                                                                            │
│  Open Shen                                              ◯                  │
│  An open-source server for a certain anime game …                          │ hero band
│  Install everything in one click, or take only …        ▲     ▲▲           │ hero scene
│  [↓ Download]  [gh Source code]                    ▲▲▲▲███▲▲▲████▲▲        │
│  Version 1.0.0 for Windows and Linux. Other downloads  ████████████        │
├────────────────────────────────────────────────────────────────────────────┤
│  Playing in three steps                                                    │ steps
│  ──────────────────────  ──────────────────────  ──────────────────────    │ canvas
│  1                       2                       3                         │
│  Download the installer  Run it                  Open the launcher         │
│  One file, for Windows … It installs the server… It prepares the game …    │
├────────────────────────────────────────────────────────────────────────────┤
│  Four projects, one install                                                │ bundle
│  The installer contains the other three. …                                 │ sunk
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ [▣] All-in-one installer [Recommended]  [↓ Download] gh Source on …  │  │ bundle panel
│  │     Installs the launcher, client and server on your computer …      │  │ surface
│  │ ┌──────────────────────┐ ┌──────────────────────┐ ┌────────────────┐ │  │
│  │ │ [➚] Launcher         │ │ [✚] Client           │ │ [▤] Server     │ │  │ part tiles
│  │ │ Manages game …       │ │ The client mod …     │ │ The server …   │ │  │ sunk
│  │ │ ↓ Download  gl Sour… │ │ ↓ Download  gl Sour… │ │ ↓ Download  gh │ │  │
│  │ └──────────────────────┘ └──────────────────────┘ └────────────────┘ │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
├────────────────────────────────────────────────────────────────────────────┤
│  About the project                       ┌────────────────────────────┐    │ about
│  Two short paragraphs.                   │ Latest releases            │    │ canvas
│  Licence   To be confirmed               │ Server 1.0.0    2 Dec 2026 │    │
│  Runs on   Windows and Linux             │ All-in-one …    2 Dec 2026 │    │
│  Source    GitHub and GitLab             │ Launcher 0.9.2 18 Nov 2026 │    │
│  Non-affiliation line, small and muted.  │ All downloads              │    │
│                                          └────────────────────────────┘    │
├────────────────────────────────────────────────────────────────────────────┤
│        ◯                               Built in the open                   │ contribute
│    ▲▲      ▲                           Report a bug, send a patch, …       │ band, mirrored
│ ▲▲████▲▲▲███▲▲                         [gh Contribute on GitHub] [dc Join] │ contribute scene
├────────────────────────────────────────────────────────────────────────────┤
│ Open Shen            Project          Community          Legal             │ footer
└────────────────────────────────────────────────────────────────────────────┘

narrow (375px)
┌──────────────────────────┐
│ Open Shen [↓ Download][≡]│
│ Open Shen                │
│ An open-source …         │
│ Install everything …     │
│ [↓ Download]             │
│ [gh Source code]         │
│ Version 1.0.0 for …      │
│    ▲      ▲▲             │
│ ▲▲███▲▲▲████▲            │
├──────────────────────────┤
│ Playing in three steps   │
│ ───────────────────────  │
│ 1                        │
│ Download the installer   │
│ ───────────────────────  │
│ 2 …                      │
│ ───────────────────────  │
│ 3 …                      │
├──────────────────────────┤
│ Four projects, …         │
│ ┌──────────────────────┐ │
│ │ [▣] All-in-one …     │ │
│ │     [↓ Download]     │ │
│ │     gh Source on …   │ │
│ │ ┌──────────────────┐ │ │
│ │ │ [➚] Launcher     │ │ │
│ │ │ ↓ Download       │ │ │
│ │ │ gl Source on …   │ │ │
│ │ └──────────────────┘ │ │
│ │ …Client, Server      │ │
│ └──────────────────────┘ │
├──────────────────────────┤
│ About the project        │
│ paragraphs, facts        │
│ ┌ Latest releases ─────┐ │
│ └──────────────────────┘ │
├──────────────────────────┤
│ Built in the open        │
│ [gh Contribute …]        │
│ [dc Join …]              │
│ ▲▲███▲▲▲████▲            │
├──────────────────────────┤
│ footer                   │
└──────────────────────────┘
```

Section by section:

1. **Hero.** Hero band over the hero scene. Display heading "Open Shen". A lead sentence that
   says what the project is. One body sentence that says how to get it. A large primary Download
   button that goes to the downloads page, and a large secondary "Source code" button with the
   host logo that goes to the server repository. Under the buttons, a small muted line with the
   current version and supported systems ("Version 1.0.0 for Windows and Linux.") and an "Other
   downloads" link. While release details load, or if they fail, the line reads "For Windows and
   Linux." with the same link.
2. **Playing in three steps.** Heading 2, then the steps (section 6.11): "Download the installer",
   "Run it", "Open the launcher", each with one muted sentence. Canvas background.
3. **Four projects, one install.** Heading 2 and one muted sentence, then the bundle (section
   6.12). Sunk background, which separates it from the sections above and below without a rule.
4. **About the project.** Heading 2, two short paragraphs, the facts list (section 6.20) and the
   non-affiliation line (small, muted) on the start side, 1rem apart and at most 40rem wide; the
   releases panel (section 6.21) on the end side, in a 3:2 split, 3rem apart. Below 53.75rem the
   panel follows the text. Canvas background.
5. **Contribute.** Mirrored band over the contribute scene. Heading 2 "Built in the open", a lead
   sentence, a large primary "Contribute on GitHub" button and a large secondary "Join the
   Discord" button.
6. **Footer.**

Draft copy is in the preview file. It names no game and no company, as Grasscutter's site does.
Final wording belongs to the maintainers.

### 7.2 Downloads

GitHub's release page lists files for one repository. This page answers the question a visitor
has first: which of four things do I want? It puts the answer for most people at the top, then
lists the rest.

```
wide
┌────────────────────────────────────────────────────────────────────────────┐
│ header                                                                     │ Download button always shown
│  Downloads                                               ◯   ▲▲            │ page title band
│  Most people only need the installer.                 ▲▲███▲▲███▲          │ hero scene
├────────────────────────────────────────────────────────────────────────────┤
│  Show downloads for  [● Windows | ○ Linux]                                 │ system switch
│                                                                            │
│   All-in-one installer  [Recommended]                                      │
│   Installs the server, client and launcher on your computer in one step.   │ featured
│   Version 1.0.0   Released 2 December 2026   Windows   Linux               │ panel
│   [↓ Download for Windows]   gh Source on GitHub   Release notes           │
│   EXE file, 64-bit, 84 MB   ⌖ SHA-256                                      │
│   ▸ All files                                                              │
│                                                                            │
│  Which one do I need?                                                      │ guide
│  I want to play on my own computer.        All-in-one installer            │
│  I host a server for other people.         Server                          │
│  I join a server that someone else hosts.  Launcher, or the client by …    │
│                                                                            │
│  Individual downloads                                                      │
│  For people who host a server for others, or who manage their own setup.   │
│  ────────────────────────────────────────────────────────────────────────  │
│  [▤] Server                               [↓ Download for Windows]  gh …   │
│      The server program by itself.                                         │
│      Version 1.0.0   Windows   Linux                                       │
│      ▾ All files                                                           │
│        File                               System            Size  Checksum │
│        openshen-server-windows-x64.zip    Windows, 64-bit   41 MB ⌖ SHA-256│
│        openshen-server-linux-x64.tar.gz   Linux, 64-bit     39 MB ⌖ SHA-256│
│        openshen-server-linux-arm64.tar.gz Linux, ARM 64-bit 38 MB ⌖ SHA-256│
│  ────────────────────────────────────────────────────────────────────────  │
│  [✚] Client                               [↓ Download]              gl …   │
│      Version 1.0.0   DLL file, 2 MB   ⌖ SHA-256                            │
│  ────────────────────────────────────────────────────────────────────────  │
│  [➚] Launcher  [Pre-release]              [↓ Download for Windows]  gl …   │
│      Version 0.9.2   Windows   Linux                                       │
│      ▸ All files                                                           │
│                                                                            │
│  Other builds                                                              │
│  ┃ ⚠ Pre-release builds can break or lose data. …                          │ caution callout
│  Pre-release builds ↗                                                      │
│  All server releases on GitHub ↗                                           │
│  Checksum files for every release ↗                                        │
├────────────────────────────────────────────────────────────────────────────┤
│ footer                                                                     │
└────────────────────────────────────────────────────────────────────────────┘

narrow (375px)
┌──────────────────────────┐
│ Open Shen [↓ Download][≡]│
│ Downloads                │
│ Most people only …       │
│ ▲▲███▲▲▲████▲            │
├──────────────────────────┤
│ Show downloads for       │
│ [Windows|Linux|Linux on…]│ three equal columns, no icons
│   All-in-one installer   │
│   [↓ Download for        │
│        Windows]          │
│   ▾ All files            │
│   openshen-installer-    │
│   windows-x64.exe        │ stacked file row:
│   Windows, 64-bit        │ name, system,
│   84 MB  ⌖ SHA-256       │ size and checksum
│ Which one do I need?     │
│ …                        │
└──────────────────────────┘
```

Everything below the title band sits in one section, blocks 2rem apart. Section by section:

1. **Page title band.** Display heading "Downloads" and one lead sentence, "Most people only need
   the installer."
2. **System switch.** Section 6.16.
3. **Featured download panel.** The installer (section 6.15).
4. **Which one do I need?** Heading 2, then a description list pairing a situation with a
   project. Each pair is two equal columns, 1rem apart, with 1rem of padding below and a 1px
   `--border` line under that; pairs are 1rem apart. The situation is body text; the answer is
   Inter 500 and links to the project's anchor (`#installer`, `#server`, `#launcher`, `#client`).
   An answer that is a single link is at least 2.75rem tall (inline-flex, centred); the mixed
   answer ("Launcher, or the client by itself") is a phrase and relies on the WCAG 2.5.8 inline
   exception, as the facts list does. Below 40rem each answer sits under its situation, 0.25rem
   apart.
5. **Individual downloads.** Heading 2, one muted sentence, then three project rows (section
   6.14): Server, Client, Launcher. Each has chips, a secondary Download button and a Source
   link. A project with several files has the "All files" disclosure. A project with one file
   (the client) shows that file's type, size and checksum control as chips instead. Each row has
   an anchor (`#server`, `#client`, `#launcher`) that the home page links to.
6. **Other builds.** Heading 2, a caution callout ("Pre-release builds can break or lose data.
   Use them to test, and keep a backup."), then, 0.75rem below it, a list of links, each at least
   2.75rem tall and 0.25rem apart: pre-release builds, all server releases on GitHub and the
   checksum files for every release. All three leave the site and carry `arrow-square-out`.

States the design must cover:

| State | What the reader sees |
| --- | --- |
| System detected | The switch starts on the detected system (section 6.16) and every system-specific button reads and links to match. |
| Reader picks another system | Buttons relabel ("Download for Windows", "Download for Linux") and link to that system's file. The featured file chip and checksum change to that file. Nothing else moves. |
| Scripts off | The system switch is hidden and every button reads "Download for Windows". The "All files" tables list the rest. |
| Project has one file for every system (the client) | Button reads "Download", with no system name, whatever the switch says. |
| Release details still loading | File names, systems, links, and whether a project is unreleased or its latest release is a pre-release are known in advance; versions, dates, sizes and hashes are not. Each unknown chip is a placeholder bar: `--border` fill, control radius, 1em tall, 6rem wide, no animation. Size cells hold the same bar; checksum controls are not shown. Buttons already work: they point at `https://github.com/<owner>/<repo>/releases/latest/download/<file>`. Nothing shifts when the details arrive. |
| Release details failed to load | The chips are replaced by one muted line: "Could not load release details." Size cells are empty and checksum controls are not shown. Buttons keep their `latest/download` links. |
| Project has no release yet | The Download button is replaced by the muted text "No release yet". The Source link stays. There is no "All files" disclosure. |
| Latest release is a pre-release | The Pre-release badge sits beside the name. GitHub's `latest` address skips pre-releases, so until details load the button links to the project's release list instead. |

A download button's accessible name starts with its visible label and adds the project:
"Download for Linux, Server". The project part is visually hidden text after the label (or an
`aria-label` of "Download, Client" where the label has no system). Speech users can say the
visible label, and screen reader users hear four different names, not four identical ones (WCAG
2.5.3 and 2.4.4).

### 7.3 Other pages

- **Not found.** A page title band with the heading "Page not found", one sentence, and a regular
  secondary "Go to the home page" button.
- **Future inner pages** (docs index, disclaimer, licence): page title band, then a single text
  column at the 40rem measure.

## 8. Responsive behaviour

- Base styles are the wide layout. Narrower layouts override them below 53.75rem and below 40rem,
  written with range syntax (section 6.0).
- Use `svh` for band heights so mobile browser toolbars do not cause jumps, and `dvh` for the
  mobile menu's maximum height.
- Short landscape viewports (a phone on its side): bands grow with their content, so nothing
  clips. The header stays fixed and 4rem tall; `scroll-padding-top` keeps anchored and focused
  content clear of it, and the mobile menu scrolls inside itself.
- Ultrawide: content stays in the 75rem container; the scene fills the full width (section 4.6).
- Zoom and large text: the layout holds at 200% text size and reflows to one column at 400% zoom
  (a 320px equivalent width) with no horizontal scrolling. Buttons wrap, chips wrap, rows stack,
  file names wrap anywhere, and the system switch becomes three equal columns.
- Targets: every standalone control is at least 44 by 44px (2.75rem). Inline text links (in
  sentences, in the facts list and in the mixed guide answer) rely on the WCAG 2.5.8 inline exception.
- No hover-only information. Hover changes a background tint and opens the checksum hint, which
  also opens on focus and tap.

## 9. Accessibility

Target: WCAG 2.2 level AA.

- One `h1` per page; headings descend without skipping. Landmarks: `header`, `nav`, `main`,
  `footer`. Sections are labelled by their headings.
- Colour contrast as measured in section 2.3. Colour never carries meaning alone: badges and the
  callout always have a label and an icon, and the copy status is a sentence.
- Full keyboard operation, visible focus on every control, logical tab order, skip link.
  `scroll-padding-top` keeps focused content out from under the fixed header.
- Forced-colours mode: band backgrounds are hidden, buttons keep a `ButtonText` border, the
  current-page marker is a border so it stays visible, and the checked system option uses
  `Highlight` (section 6.16).
- Motion respects `prefers-reduced-motion` (section 11). Nothing moves on its own, so there is
  nothing to pause.
- Lists are real lists, with `role="list"` where markers are removed. The file table is a real
  table with column headers and explicit roles. The facts list and the "Which one do I need?"
  guide are description lists. The steps are an ordered list.
- Disclosures use the native `details` element. The mobile menu and the language list use the
  Popover API with `popovertarget`, which supplies `aria-expanded`; neither uses the ARIA menu
  pattern. The mobile menu's first link has `autofocus`.
- The system switch is a native radio group in a `fieldset` with a `legend`.
- Nothing depends on hover or double-click alone. The checksum hint also opens on focus and on
  tap, and both of its copy actions exist as buttons (section 6.18).
- Copy results ("Hash copied", "Check command copied", "Could not copy") are announced through one
  persistent polite live region. Release-detail failures are shown in place while the page loads
  and are not announced.
- Accessible names start with the visible label (WCAG 2.5.3): "Download for Linux, Server",
  "Download, Launcher", "SHA-256 checksum of openshen-server-linux-x64.tar.gz".
- Each page sets `lang`; each language link carries its own `lang`, `hreflang` and, for
  right-to-left names, `dir`.

## 10. Localisation

- Every string is translatable. No text in images (except the social preview image). Each visible
  string is one message, with placeholders for numbers, names and dates; code never joins
  translated fragments, and no meaning is carried by word order.
- Allow for text 40% longer than English. Nothing has a fixed width: buttons wrap, bands grow,
  tiles grow. The header is the exception: it collapses at a fixed 53.75rem, so every locale's
  navigation labels are tested at that width and shortened if they do not fit.
- Sentence case everywhere and no all-caps, since many scripts have no case.
- Right-to-left: logical properties throughout; the scrim's gradient direction flips through
  `--scrim-dir`; the scene mirrors; the mirrored band flips back; Rubik covers Hebrew and Arabic
  headings, Arabic with tracking set to 0 (section 3.3), and body text falls back to the system face for those scripts.
- Chinese, Japanese and Korean: system font stacks chosen per `lang` and the line-height and
  line-breaking rules from section 3.
- Dates, numbers and file sizes are formatted for the page's language (`Intl.DateTimeFormat`,
  `Intl.NumberFormat`). Version numbers, file names and checksums are never translated and are
  marked `translate="no"`.
- Language names appear in their own language. No flags.
- Each language has its own URL and `hreflang` links; the language list links to the same page in
  the chosen language.

## 11. Motion

| Motion | Trigger | Detail |
| --- | --- | --- |
| First band's background lags the page | Scroll | `transform`, section 4.4 |
| Header turns solid | Scroll | Backdrop opacity across the first 6rem, section 6.2 |
| Button hover | Pointer | Background colour, 120ms ease |
| Other hovers (navigation, menu items) | Pointer | Background tint, instant |
| Button press | Press | 1px downward, no duration |
| Disclosure caret | Open or close | 180 degree rotation, 150ms ease |
| Mobile menu, language list | Open or close | Appear and disappear with no transition |
| Checksum hint | Hover, focus or tap | Appears with no transition |

With `prefers-reduced-motion: reduce`: the background does not move, the header is solid from the
start, and the caret turns instantly. Colour transitions stay.

There are no entrance animations on scroll, no hover lifts, and no looping animations.

## 12. Left out on purpose

| Item | Reason |
| --- | --- |
| GitHub star, fork and watcher counters | Large-number tiles are a template habit, and a new project's numbers do not flatter it. |
| Team portrait grid | Grasscutter has one; it can return once the team wants it. The contribute band covers the need for now. |
| Config generator band | Not in Open Shen's project list. |
| Theme switch | The theme follows the operating system. A switch can be added in the footer later without touching the tokens. |
| Screenshots or a carousel | No permitted game imagery exists, and the background carries the page. |
| Layers that move against each other inside a background | Each background is one replaceable file. Depth parallax would need a file per layer. |
| A `background-attachment: fixed` fallback for the pinned background | Without scroll-driven animation support the image scrolls normally (section 4.4). |
| A header that stops being fixed on short screens | The header stays fixed; `scroll-padding-top` and the scrolling mobile menu cover short screens (section 8). |
| Per-script font files (`unicode-range`) | One variable file per family in the first version (section 3.2). |
| Disabled buttons | A missing download is replaced by text (section 7.2). |
| Remembering the system switch choice | Detection picks a sensible start and one click changes it (section 6.16). |
| macOS downloads and an Apple icon | Not a supported system. |
| Full checksums printed on the page | They sit in the checksum hint (section 6.18). |
| Shadows, glass effects, gradient text | Section 1.1, principle 1. |

## 13. File layout for design assets

```
resources/
  fonts/     Rubik-{600,700}.woff2, Inter-{400,500,600,700}.woff2, the variable sources, OFL files
  icons/     LICENSE (Phosphor)  (not yet present)
  scenes/    hero-light.svg, hero-dark.svg, contribute-light.svg, contribute-dark.svg
docs/
  design-plan.md
  design-preview.html
```

The scene files, the font files and the font licences are in the repository; section 3.2 says
where the fonts come from. The Phosphor licence is added with the site build. The site, like the preview,
inlines the icon symbols it uses.
