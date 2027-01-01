# Mobile speed: implementation plan

This plan covers the slow first view of the homepage (`/campsites`) on phones. Nothing is built yet.

- [Mobile speed: implementation plan](#mobile-speed-implementation-plan)
  - [Goal](#goal)
  - [What is known](#what-is-known)
  - [Decisions](#decisions)
  - [Steps](#steps)
    - [0. Measure first](#0-measure-first)
    - [1. Hero background](#1-hero-background)
    - [2. Load the map after the page](#2-load-the-map-after-the-page)
    - [3. Smaller card photos](#3-smaller-card-photos)
    - [4. Fonts, only if needed](#4-fonts-only-if-needed)
  - [How to measure](#how-to-measure)
  - [Done means](#done-means)
  - [Not verified yet](#not-verified-yet)

## Goal

Bring mobile LCP on `/campsites` from 8.7 s to 2.5 s or less, and FCP from 3.1 s to 1.8 s or less, in Lighthouse's mobile test on the live site. These steps may not be enough to reach 2.5 s. Step 0 shows where the time goes.

## What is known

Lighthouse mobile on the live site, 2026-12-31, after #119, one run: FCP 3.1 s, LCP 8.7 s, Total Blocking Time 110 ms, CLS 0, 512 kB of JavaScript. The page transferred about 3,100 kB before #119.

The owner identified the LCP element as `header.landing-hero.camo`. Its image is a CSS background, so the browser finds it only after it reads the stylesheet.

| Download | Size | Where it comes from |
| --- | --- | --- |
| `10405539_….jpeg`, 2048px wide | 1,181 kB | Card photo, `views/partials/facilityCard.ejs` |
| `mapbox-gl.js` | 504 kB | `views/partials/header.ejs`, for the map below the hero |
| `10172175_…_1440.webp` | 344 kB | Card photo |
| `topo.png` | 196 kB | Behind every page at 7% opacity, `public/stylesheets/wandur.css` |
| `camo-contour.png` | 179 kB | The hero background, `.camo` in `wandur.css` |

Two stylesheets from other sites also block the first paint: Google Fonts and `mapbox-gl.css`.

## Decisions

| Topic | Decision (owner, 2026-12-31) |
| --- | --- |
| Map | Load it after the page's `load` event, without waiting for a scroll. Phones still download it, but not alongside the hero. |
| Fonts | Serve them from this site only if FCP is still over 1.8 s after steps 1 to 3. |
| Card photos | Use a 700px copy if the photo server has one. The owner will check. |

## Steps

Each step is its own branch and pull request, so its effect can be measured alone. All four CI checks pass before each one opens.

### 0. Measure first

1. Run the baseline as [How to measure](#how-to-measure) says.
2. Confirm the LCP element.
3. Record the four parts of LCP: time to first byte, load delay, load duration and render delay. A long load delay supports step 1. A long render delay points to the stylesheets, so do step 4 sooner. A long time to first byte points to the server or to Render's free instance waking up, which no step here fixes.

### 1. Hero background

**Preload it on phones.** `views/campsites/index.ejs` passes the image to `views/partials/header.ejs`, the way it already passes `stylesheets`. The header prints:

```html
<link rel="preload" as="image" href="/images/camo-contour.png" media="(max-width: 899px)" fetchpriority="high" />
```

The `media` limit matters. From 900px the hero shows the scene's still, so a preload there would compete with it.

**Shrink both textures.** `scripts/generate-textures.js` writes 24-bit and 32-bit PNGs, although the images have few colors. Change `encodePng` to write PNGs with a 16-color palette. This needs no new dependency, and the file names stay the same.

| File | Now | 16 colors, estimated |
| --- | --- | --- |
| `camo-contour.png` | 179 kB | about 64 kB |
| `topo.png` | 195 kB | about 73 kB |

Lines may look slightly less smooth. The owner compares the pages by eye. If the camo looks worse, use 64 colors (about 92 kB). Run the script on the Node version in `.nvmrc`, because its output can change between versions.

**Tests:** the homepage has the preload with its `media` limit, and the preloaded file is served as an image.

### 2. Load the map after the page

- Remove the `mapBox` block from `header.ejs`, and the `mapBox: true` values in `routes/campsites.js` that switch it on.
- Put the two Mapbox URLs in data attributes on `#map` in `views/partials/campsiteMap.ejs`.
- `public/js/map.js` waits for `load`, adds the stylesheet and the script, waits for both, then builds the map as it does now. Keep the version, the `crossorigin` attribute, and the source and layer ids.
- If Mapbox fails to load, the panel stays dark and the rest of the page works.
- The CSP doesn't change: `https://api.mapbox.com` is already allowed for scripts and styles.
- `/campsites/search` uses the same partial, so it changes too.

**Tests to change, not delete:** these look for a Mapbox `<script>` tag that will no longer exist.

- `tests/layout.test.js`: "Mapbox loads once on the list pages and nowhere else"
- `tests/mapContract.test.js`: the script order check
- `tests/campsitesPage.test.js`: "mapbox-gl.js and map.js are both deferred"
- `tests/csp.test.js`: must read the URLs from the data attributes. Otherwise nothing checks them against the CSP.

### 3. Smaller card photos

RIDB's file names end in `_1440` or `_700`. On 2026-12-31, 11 of the 12 homepage facilities with photos had a main photo ending in `_1440`. RIDB lists each photo at one size only, so a 700px copy may not exist.

**First, the owner opens this URL:** <https://cdn.recreation.gov/public/2025/07/18/21/42/10172175_46c1a665-3925-4568-b9ac-c342bf286be4_700.webp>. The sandbox can't reach that server.

- **If a photo loads,** try three more facilities. Then `utils/mutateData.js` adds the 700px URL, and `facilityCard.ejs` offers both sizes with `srcset` and `sizes`. A small script goes back to the original if the 700px copy fails to load. It can't be an inline `onerror`, because the CSP blocks inline scripts.
- **If it doesn't load,** skip this step.

Either way, a photo with no size in its name, such as the 1,181 kB JPEG, stays as it is. Resizing it would mean running an image service, which is a separate decision. Card photos are already lazy, but Chrome loads them well before they scroll into view.

### 4. Fonts, only if needed

Do this step only if FCP is still over 1.8 s after steps 1 to 3.

- Serve Barlow, Barlow Condensed and JetBrains Mono as WOFF2 files from `public/fonts/`, with `font-display: swap`. Include only the eight weights the site loads now.
- Remove the Google Fonts links from `header.ejs`.
- Check whether the Google map on the campsite page needs `fonts.googleapis.com` and `fonts.gstatic.com` before removing either from the CSP in `app.js`.

## How to measure

- Lighthouse, mobile mode, in an incognito window, on `/campsites`. Load the page once first, because Render's free instance sleeps.
- Run it three times and record the middle result: FCP, LCP, Total Blocking Time, CLS, JavaScript and total kB transferred.
- Before each merge, measure the pull request's Render preview (`[render preview]` in the title). For step 2, first add the preview's hostname to the Mapbox token. Remove it when the pull request closes.
- After each deploy, measure the live site. Compare live with live, and never with localhost or the Network tab.
- Check desktop once per step. Its LCP was 1.7 s and must not get worse.

| Live site, mobile, middle of three runs | FCP | LCP | TBT | CLS | JS | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline | | | | | | |
| After step 1 | | | | | | |
| After step 2 | | | | | | |
| After step 3 | | | | | | |
| After step 4 | | | | | | |

## Done means

- Mobile LCP is 2.5 s or less and FCP is 1.8 s or less. If they aren't after every step that applies, the results table and the LCP parts are recorded, and the owner decides what comes next.
- CLS stays under 0.1, and desktop LCP is no worse than 1.7 s.
- The map still works on `/campsites` and `/campsites/search`: clusters, popups and zoom.
- The page looks the same at 390px and 1280px.

## Not verified yet

- **What delays the hero image.** The late discovery and the competing downloads are likely causes. Nobody has measured the LCP parts.
- **The texture sizes.** They come from a trial encoding in memory. No file was written or viewed.
- **700px photos.** See step 3.
- **Time saved per step.** No estimate is given, because nothing has been tested.
