# Jordan A.F. — Design System

> A premium, e-commerce-inspired portfolio for **Jordan A.F.**, a Shopify & JS/TS
> developer. The product is a *luxury digital lookbook*: prospective clients and
> recruiters browse projects like premium goods and "checkout" via a Shopify-style
> cart-drawer contact form. Brand handle: **JordanAF-Dev**.

This design system captures the brand so that design agents can build new
interfaces, slides, and assets that look and feel like the real portfolio site.

---

## Sources

Everything here is derived from the developer's live portfolio repository. If you
have access, explore it further to build higher-fidelity work:

- **GitHub:** [`jordanaf808/portfolio-site`](https://github.com/jordanaf808/portfolio-site) — Astro + React + Tailwind v4. The authoritative source.
  - `DESIGN.md` — full design spec (screens, tokens, flows). The richest single document.
  - `src/styles/global.css` — the `@theme` token block (colors, fonts, radius=0).
  - `src/components/` — `LeftPanel.astro`, `ProjectCard.astro`, `CartDrawer.tsx`, `Accordion.astro`, `TopNav.astro`, `MasonryGallery.astro`, `ImageGallery.astro`.
  - `src/data/jobRoles.ts` — real project/role copy used throughout this system.
- The same developer's other repos are commerce-focused (Shopify apps, Next.js
  e-commerce, React stores) and reinforce the positioning — see
  [`jordanaf808`](https://github.com/jordanaf808) on GitHub.

**Brand history:** Originally scoped as *"The Commerce Boutique"*; rebranded toward
the personal identity **Jordan A.F.** during the build.

**Design lineage / inspiration (per DESIGN.md):** SSENSE, Aimé Leon Dore, and
minimal editorial fashion lookbooks. The goal is to translate the tactile, high-end
feel of luxury physical retail into a developer portfolio.

---

## The Product

**For:** Creative agencies, fashion / luxury brands, and high-growth eCommerce
companies seeking Shopify Plus architecture and CRO-driven feature work.

**Device:** Desktop-primary, fully responsive down to ~390px.

**Screens:**

| Screen | Route | Description |
| --- | --- | --- |
| **Lookbook (Home)** | `/` | Two-pane layout — a fixed 500px identity `LeftPanel` (bento nav) + a scrollable right-side project feed. |
| **Product Detail** | `/projects/[slug]` | Hero + accordion case study, styled like a luxury product page. Renders both `project` and `jobRole` entries. |
| **Archive** | `/archive` | Dense, text-heavy chronological directory of all past work. |
| **Cart Drawer (Contact)** | overlay | Slide-in Shopify-style cart drawer — the central contact UX. Your engagement is the "product"; getting in touch is "checkout". |

**Primary conversion flow:** hover a project card (grayscale → color) → open Product
Detail → click CTA → Cart Drawer slides in → fill Company / Details / Email → "Place
Order" → in-drawer "Message Sent" success state.

---

## CONTENT FUNDAMENTALS

The voice is **confident, precise, and quietly premium** — a craftsperson who lets
the work speak. It borrows the language of luxury retail and applies it to software
engagement.

**Voice & person.** Bio and case-study prose are **first person** ("I am a Shopify /
JavaScript developer…", "I shipped CRO-driven features…"). UI microcopy and system
messages shift to a discreet **first-person-plural** for the brand ("We'll be in
touch within 24 hours."). The reader is rarely addressed as "you" — the focus stays
on the work and the maker.

**The commerce metaphor is the whole joke — and it's played straight.** Contact is
framed as a purchase. Real examples from the build:
- Section label: **"Request Engagement"**
- Line item: **"Freelance Developer Engagement · Specialized Shopify & JS/TS Services · Qty 1×"**
- Submit button: **"Place Order"** (not "Send")
- Sub-microcopy: **"discounts applied at checkout"** (a wink — also signals rates are negotiable)
- Card overlay CTA: **"Learn More →"**; nav CTAs: **"Get In Touch"**, **"Contact Me →"**

**Casing.** Two registers, used consistently:
- **Editorial serif** for names and titles in sentence/title case: *Jordan A.F.*, *Selected Work*, *The Challenge*, *Contact*.
- **ALL-CAPS mono** for every label, tag, status, button, and metadatum: `SHOPIFY & JS/TS DEVELOPMENT`, `AVAILABLE Q3 2026`, `COMPLETE`, `PLACE ORDER`, `VIEW →`.

**Accordion / case-study headings** follow a "The ___" pattern for projects —
**The Challenge / The Architecture / The Results** — and a plainer **Overview /
Responsibilities / Technologies** for job roles.

**Tone specifics.** Technical and metrics-forward without bragging: "storefront
serving over 80,000 daily visitors across 190 global markets", "1M+ monthly
visitors", "measurable Lighthouse and Core Web Vitals improvements". Tech is listed
as terse pills (`Shopify Plus`, `Liquid`, `JS`, `TypeScript`, `React`, `Next`).
Availability is stated as a live quarter — **"Available Q3 2026"** — recomputed at
runtime.

**Punctuation & symbols.** Arrows (`→`, `←`) are the only decorative glyph and they
carry navigation/CTA intent. The `+` glyph rotates to `×` for accordion toggles.
Em-dashes and mid-sentence ampersands ("Shopify & JS/TS") are common. **No emoji,
ever.** No exclamation marks in UI copy. Numerals are used for counters (`001`–`004`)
and quantities (`1×`).

**The vibe:** an SSENSE product page that happens to be selling senior Shopify
engineering. Restrained, editorial, deadpan-witty, and meticulously typeset.

---

## VISUAL FOUNDATIONS

**The thesis: architectural, gridded, editorial.** Thin charcoal hairlines divide
every surface into bento cells. Off-white paper, crisp white panels, one warm taupe
accent. Big italic serif against tiny uppercase mono. **Zero border-radius
anywhere** — this is the single most defining rule.

**Color.** An 8-token, near-monochrome palette (see `colors_and_type.css`):
- **Charcoal `#111111`** — every border, primary text, solid buttons. Not pure black.
- **Alabaster `#F4F4F0`** — the main canvas / LeftPanel background (warm off-white).
- **White `#FFFFFF`** — the right panel, project cards, the cart drawer.
- **Text `#222222`** — body copy (softer than the charcoal borders).
- **Muted `#888888`** — all metadata, labels, tags, secondary text.
- **Taupe `#C8B6A6`** — the *only* chromatic accent: hover washes (at ~30% opacity),
  archive-row highlight, and `::selection`. Used sparingly.
- **Surface-container-high `#EFEFEB`** — active-page bento cell background.
- Status dots are the lone "real" colors: green `COMPLETE`/available, yellow
  `ACTIVE`, grey `ARCHIVED`. Errors are red-600.

**Typography.** A three-way editorial pairing:
- **Newsreader** (serif, 400, frequently *italic*) — display, brand wordmark, titles,
  section headers. 24–48px. Italic is the brand's signature gesture.
- **Work Sans** (sans, 400/500) — body copy, 15–16px, 150–160% line-height.
- **Space Grotesk** (mono, 400) — ALL labels, tags, buttons. 12px, uppercase,
  0.1–0.15em letter-spacing.
> Note: DESIGN.md records the original spec named Instrument Serif / Switzer /
> Switzer Mono, but the **shipped** stack is Newsreader / Work Sans / Space Grotesk,
> served from Google Fonts. This system follows the shipped stack.

**Spacing & layout.** A fixed `500px` LeftPanel + `1fr` scrollable feed at ≥1000px
(40/60 split); project detail bodies split 50/50 below the hero. Bento cells share
borders — **gap is 0**; the hairline *is* the gutter. Container padding ranges
24–48px. Stack rhythm: 12 / 24 / 48px. Below 1000px the LeftPanel collapses into a
slide-in drawer behind a "Menu" hamburger.

**Backgrounds.** Flat color only — alabaster or white. **No gradients, no textures,
no patterns, no background images.** Imagery lives strictly inside bordered cells.

**Imagery.** Real project screenshots and the profile photo, all `object-cover`
inside hard-bordered frames (`aspect-[16/10]` cards, `aspect-2/3` portrait, `4/5`
gallery tiles). Every image is **grayscale by default and animates to full color on
hover** (`filter: grayscale(100%)→0%`, 400ms) — the core interaction motif. A small
charcoal numeric counter (`001`) sits bottom-right of each card image.

**Borders.** `1px solid #111111` everywhere — bento cells, table rows, drawer header,
inputs, tag pills, spec blocks. Borders are *shared* between adjacent cells, never
doubled. This is the structural language of the whole system.

**Shadows.** Hard and offset, almost never blurred:
- `.hard-shadow` — `8px 8px 0 rgba(17,17,17,0.1)` (offset both axes; cards, cart line-item at 0.05).
- `.hard-shadow-canvas` — `8px 0 0 rgba(17,17,17,0.1)` (right panel's left edge — offset, no blur).
- The Cart Drawer is the **one** blurred shadow — `-8px 0 24px -4px rgba(17,17,17,0.18)` — because it floats *over* content rather than anchoring beside it.

**Corner radii.** `0` on everything — buttons, inputs, cards, pills, drawer, dialog.
Sharp corners are intentional and non-negotiable.

**Cards.** A card = a hairline-bordered cell, often with a hard offset shadow, never
rounded. Project cards = bordered header (title + status) over a bordered
`16:10` grayscale image with a counter chip and a hover "Learn More →" overlay
(white-on-charcoal pill, fades in over a 10%-charcoal scrim).

**Animation.** Restrained and slow. The signature durations are **400ms** (grayscale
→ color, marquee-fade, hover washes) and **300ms** (drawer slide, accordion grid-rows,
taupe row hover). Easing is plain `ease`/`ease-in-out`. The one playful motion: bento
nav cells reveal a giant (96px) low-opacity italic Newsreader **marquee** scrolling
horizontally on hover (9s linear loop). No bounces, no springs, no parallax.

**Hover states.** Images desaturate→saturate; bento cells wash taupe (`#c8b6a66e`)
and their text brightens toward white as the marquee fades in; archive rows wash
`taupe/30`; card headers tint warm grey (`#e7dfd6`); buttons drop to `opacity: 0.9`.

**Press states.** Buttons scale down — `active:scale-95` (nav) / `active:scale-[0.98]`
(primary CTAs). No color change on press.

**Form fields.** Underline-only: transparent background, single `1px` charcoal
*bottom* border, no box. Focus thickens that border to `2px`. Labels sit above each
input in muted uppercase mono.

**Scrollbars.** Custom, minimal — 4px wide, white track, charcoal thumb.

**Transparency / blur.** Used almost nowhere. Backdrops are flat `black/20`. The only
blur in the system is the cart drawer's float shadow. Taupe accents rely on low alpha
(`/30`, `6e`) rather than blur.

---

## ICONOGRAPHY

**There is effectively no icon set — and that's the point.** This brand is
deliberately icon-free. Navigation, actions, and status are communicated through
**typography, Unicode arrows, and colored dots** instead of an icon library.

- **No icon font, no SVG icon system, no Lucide/Heroicons/Feather.** The repo ships
  zero component icons.
- **Unicode glyphs do all the work:**
  - `→` / `←` — every CTA, nav link, and slideshow control ("Learn More →", "View →", "← Prev", "Next →", "Contact Me →").
  - `×` — close affordances ("Close ✕", "× Close").
  - `+` — accordion toggle; rotates 45° to become `×` when open (pure CSS `rotate-45`).
- **Status dots** — small filled circles (`w-1.5/w-2`, the only place corners are
  round) carry availability and project status: green = available / COMPLETE,
  yellow = ACTIVE, grey = ARCHIVED.
- **Numeric counters** — `001`–`004` chips, `01 / 04` slideshow counters, `1×`
  quantities. Numbers act as ornament.
- **The brand "logo" is a wordmark, not a mark:** *Jordan A.F.* set in Newsreader
  italic, 40px. There is no graphic logo. (`assets/favicon.svg` is the default Astro
  starter glyph, **not** a brand asset — do not treat it as a logo.)
- **No emoji.** Anywhere.

**When building new work in this system:** prefer Unicode arrows and dots over any
icon library. If a genuine icon is unavoidable, use a hairline, 1px-stroke,
sharp-cornered line icon (no fills, no rounded joins) in charcoal — but first ask
whether a mono text label would do the job instead. Never add emoji.

See `assets/` for the profile photo and real project screenshots.

---

## Index — what's in this system

Root files:
- **`README.md`** — this file. Brand context, content & visual foundations, iconography.
- **`colors_and_type.css`** — all design tokens (colors, fonts, type scale, shadows, spacing) as CSS variables + semantic classes. Import this into any new artifact.
- **`SKILL.md`** — Agent-Skills-compatible entry point.

Folders:
- **`assets/`** — `profile-pic.jpg`, `favicon.svg`, and real project screenshots under `assets/projects/`.
- **`preview/`** — small HTML cards that populate the Design System tab (colors, type, components, motifs).
- **`ui_kits/portfolio/`** — high-fidelity, interactive recreation of the portfolio site (Lookbook home, Product Detail, Archive, Cart Drawer). Start at `ui_kits/portfolio/index.html`. See its own `README.md`.

**Tip:** every visual decision traces back to two source files in the repo —
`DESIGN.md` (the spec) and `src/styles/global.css` (the tokens). When in doubt, those
win.
