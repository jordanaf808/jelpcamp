# Hero 3D model: implementation plan

This plan covers the homepage hero from design mockup 1c: a live 3D campsite scene whose pins set the activity search. Nothing is built yet. This file records the plan, the problems found in the design and repo, the corrections to the first draft, and the questions still open.

- [Hero 3D model: implementation plan](#hero-3d-model-implementation-plan)
  - [Status](#status)
  - [What 1c is](#what-1c-is)
  - [Problems and corrections](#problems-and-corrections)
  - [Steps](#steps)
  - [Open questions](#open-questions)
  - [Done means](#done-means)
  - [Not verified yet](#not-verified-yet)

## Status

- Written: 2026-11-10. Plan only. No code, no branch, no commits.
- Source: Claude Design mockup "1c" (`Homepage Hero Options.dc.html`, artifact `MvL9YYLTjpVYXw1umJ7xGQ`). I read its published code. I did not run it in a browser.
- Repo: local `main` was 74 commits behind `origin/main` (`e0214e0`) when this was checked. The plan is written against `origin/main`.
- Waiting on: answers to the questions under [Open questions](#open-questions).

## What 1c is

1c is a live WebGL scene, not a picture. A low-poly isometric campsite, drawn with three.js, fills the hero behind the headline. It is packaged as a custom element, `<wandur-campsite>`. Five pins sit in the scene. Each pin maps to an Activity value that already exists in the search form:

| Pin | Activity value |
| --- | --- |
| Camping | `9` |
| Auto touring | `4` |
| Fishing | `11` |
| Hiking | `14` |
| Climbing | `7` |

The two controls stay in sync in both directions:

```
Pin clicked in the scene
  → <wandur-campsite> fires "wandur-activity" {value}
  → heroSearch.js sets #search-activities to that value

Activity dropdown changed
  → heroSearch.js sets the scene's active attribute
  → the matching pin turns orange
```

## Problems and corrections

### Problems in the design and repo

1. **The local clone is behind.** `git pull` will refuse until `.nvmrc` is settled. Local has `24`; `origin/main` has `24.22.1`.
2. **The mockup loads three.js from unpkg, and production blocks it.** The `script-src` list in `app.js` (lines 56-65) does not include unpkg. The policy's own comment says to allow single files, never whole CDN hosts. Without a fix, the scene would fail silently.
3. **`results.ejs` uses the same hero** (`landing-hero camo`). The mockup shows only the homepage.
4. **The mockup is drawn at 1280px only.** There is no phone layout.
5. **The mockup code is built for the design tool, not production.**
   - `preserveDrawingBuffer: true` is not needed to display the scene.
   - The `tile` and `wide` layouts and drag-to-rotate are unused.
   - Mouse-follow movement ignores the reduced-motion setting.

### Corrections to the first draft

- **Phones:** hiding the scene with CSS does not stop it from loading. The element starts importing three.js as soon as it is connected to the page (mockup file, `connectedCallback`, line 94). Step 2 fixes this: below 900px the element never imports three.js.
- **Dependency type:** three.js goes in `dependencies`, not `devDependencies`. A production install may skip dev dependencies. Render's install command has not been checked.
- **Numbers:** I removed the size estimates I had not measured ("about 30% smaller", "several hundred KB"). Step 6 measures them.
- **LCP:** I expected the headline to stay the largest contentful paint. That is not measured. Step 6 records a baseline.

## Steps

Commit one step group at a time. Running tests, lint, or a local server needs your OK first (project `CLAUDE.md`).

### 0. Sync

- Settle `.nvmrc` (question 4), then pull `main`.
- Create branch `feat/hero-scene` from the updated `main`.
- Check: `git status` shows only the docs folders that were already untracked.

### 1. Serve three.js from this app

- `npm install three@0.184.0` into `dependencies`. That is the version the mockup uses.
- In `app.js`, serve `node_modules/three/build` at `/vendor/three` with `express.static`, next to the existing `/public` static line.
- It is same-origin, so `script-src 'self'` already allows it. No CSP change.
- Check: `GET /vendor/three/three.module.js` returns 200 with a JavaScript content type.

### 2. Port the scene element

File: `public/js/wandur-campsite.js`. Changes from the mockup file (`project/wandur-campsite.js`):

- Load three.js from `/vendor/three/three.module.js` instead of unpkg (line 6).
- Remove `preserveDrawingBuffer: true` (line 121).
- Keep only the `full` layout. Remove the `tile` and `wide` presets, and the drag-to-rotate code.
- Phone gate: do not import three.js unless `matchMedia('(min-width: 900px)')` matches. Listen for changes, so a resize to desktop loads it.
- Mouse-follow runs only when motion is on and `prefers-reduced-motion` is not set.
- Set `data-ready` after the first frame renders. CSS uses it to show the "Pick a spot" hint.
- The canvas gets `aria-hidden="true"`. Pins stay as buttons, so they remain keyboard-reachable. The host gets `role="group"` and an `aria-label`.
- Keep it a classic script (the existing IIFE). `public/js/` is linted as browser scripts, not modules.
- Format with Prettier.

### 3. Glue script

File: `public/js/heroSearch.js`, about 15 lines.

- On load: read the Activity select's value and set the scene's `active` attribute to match.
- Listen on `document` for `wandur-activity` and set the select's value from `e.detail.value`. The event bubbles and is composed, so `document` receives it.
- Listen for the select's `change` event and set the scene's `active` attribute.
- No loop: setting a value in code does not fire `change`.

### 4. Markup and CSS

- `views/campsites/index.ejs`: the header becomes `landing-hero landing-hero--scene`. Its layers, in DOM order:
  1. topo texture at opacity 0.12
  2. `<wandur-campsite layout="full" time="night" pins>`, absolutely filling the header
  3. dark left-side gradient
  4. text block: eyebrow, headline, intro, and the "Pick a spot" hint
  5. the existing `searchForm` partial, unchanged
- The text block gets `pointer-events: none`, so clicks reach the scene behind it. Trade-off: the headline cannot be selected with the mouse.
- Tab order follows the DOM: headline, then pins, then the search form.
- CSS: `.landing-hero--scene` gets `min-height: 700px`, matching the mockup.
- Below 900px: the scene layer is hidden and the header falls back to the existing camo hero (question 1).
- `results.ejs` stays as it is unless question 2 says otherwise.

### 5. Tests

- Before editing, read `tests/campsitesPage.test.js`, `tests/layout.test.js`, and `tests/layoutStylesheets.test.js`. I have not read them yet, and they may pin the homepage markup.
- New tests:
  - the homepage contains `<wandur-campsite` with `pins`
  - both new scripts load with `defer` from the same origin
  - `/vendor/three/three.module.js` serves JavaScript
- Existing `csp.test.js` and `inlineScripts.test.js` must pass without edits.

### 6. Browser check

- **Before any code change:** record LCP, CLS, and JavaScript transfer size on the current homepage at 1280px and 390px.
- **After:** the same measurements. three.js loads on desktop and not on phones.
- **WebGL unavailable:** override `canvas.getContext` to return `null` in DevTools. Expect the dark hero, no hint, and no broken layout.
- **Reduced motion on:** no idle drift and no mouse tilt.
- **Pins:** each pin sets the dropdown; the dropdown sets the pin; clearing the dropdown clears the pin.
- **Keyboard:** tab order is headline, pins, form. Pins show a focus ring.
- **Console:** no errors.

## Open questions

| # | Question | My recommendation |
| --- | --- | --- |
| 1 | Phones under 900px: no scene (camo hero), a shorter scene with pins, or a still image? | No scene. Pins would crowd a 390px screen, and phones skip the download. |
| 2 | Results page: keep the camo hero, or use the scene? | Keep camo. The user has already searched. |
| 3 | three.js delivery: npm plus a static route, or copy the files into `public/vendor/`? | npm. Dependabot keeps it updated, and about 1MB of vendored code stays out of git. |
| 4 | `.nvmrc`: discard local `24` and take `24.22.1`, then pull? | Yes. This discards a local change, so it needs your OK. |
| 5 | Compression: does Render gzip JavaScript responses? Express has no compression middleware. | Check the production response headers before merging. This is a request to the live site, so it needs your OK. |
| 6 | Commit this `docs/hero-3d-model/` folder, or keep it local? | Your call. The repo is public. |

## Done means

- All existing tests pass, along with the new ones.
- `npm run lint` and `npm run format:check` pass.
- On a phone-width viewport, the page makes no request for three.js.
- On desktop, the pins and the dropdown stay in sync.
- With WebGL unavailable, the hero still renders correctly.
- LCP and CLS are no worse than the baseline.

## Not verified yet

- **three.js package contents.** I expect `three.module.js` to import `three.core.js` from the same folder (true for three r171 and later). I have not checked this against the package. Check after install.
- **Render's install command.** Not checked, so I do not know whether dev dependencies are skipped.
- **Compression.** Not checked. See question 5.
- **Existing tests.** Not read. See step 5.
- **Mockup behavior.** I read the code only. I have not run it in a browser.
- **Performance.** GPU cost on low-end laptops and phones is unknown.
- **Copy and layout.** The mockup is a design draft. The final text may change.
