# Plan: WANDUR redesign, built by parallel agents

**Status: done.** Every page is redesigned. Bootstrap, jQuery, Popper and Font
Awesome are gone, and production runs `f34ce04` (2026-10-24). The lists under
Phase 3, "Out of scope, noted for later" and "Found in Phase 2", are what's left.

- [Plan: WANDUR redesign, built by parallel agents](#plan-wandur-redesign-built-by-parallel-agents)
  - [Context](#context)
  - [Phase 0: before any redesign PR](#phase-0-before-any-redesign-pr)
  - [The agent setup, and why it differs from the proposal](#the-agent-setup-and-why-it-differs-from-the-proposal)
    - [Rules every agent gets in its brief](#rules-every-agent-gets-in-its-brief)
  - [Phase 1a: Foundation (`feat/redesign-foundation`, Opus)](#phase-1a-foundation-featredesign-foundation-opus)
  - [Phase 1b: Textures (`feat/redesign-textures`, Sonnet, parallel with 1a)](#phase-1b-textures-featredesign-textures-sonnet-parallel-with-1a)
  - [Phase 2: pages (parallel, after P1a and P1b merge)](#phase-2-pages-parallel-after-p1a-and-p1b-merge)
    - [A: `/campsites` and Mapbox (`feat/redesign-campsites`, Opus)](#a-campsites-and-mapbox-featredesign-campsites-opus)
    - [B: campsite page and Google Maps (`feat/redesign-campsite-show`, Opus)](#b-campsite-page-and-google-maps-featredesign-campsite-show-opus)
    - [C: favorites, auth and comment pages (`feat/redesign-account`, Sonnet)](#c-favorites-auth-and-comment-pages-featredesign-account-sonnet)
  - [Phase 3: integration and deploy](#phase-3-integration-and-deploy)
  - [Verification](#verification)

## Context

The owner made a dark-woodland redesign in Claude Design. The bundle sits at
`/workspaces/local-docs/wandur-design-modernization/`, and the design itself is
`project/WANDUR Redesign.dc.html`. It covers three screens at 1280px desktop
width only:

| Design | Route | Repo files today |
| --- | --- | --- |
| 1c campsites landing (contour camo) | `/campsites`, `/campsites/search` | `views/campsites/index.ejs`, `results.ejs`, `public/js/map.js` |
| 1d campsite detail | `/campsites/show/:id` | `views/campsites/show.ejs`, `public/js/gmap.js`, `carousel.js` |
| 1e favorites | `/user/:id` | `views/users/show.ejs` |

The goal is to ship the new look and keep three integrations working:
- RIDB data: `routes/campsites.js`, `utils/mutateData.js`
- Mapbox clusters on `/campsites`
- The Google map on the campsite page

The work is split across agents, each on a suitable model, with a reviewer.
The owner merges.

**Owner decisions (2026-10-17):**
- Camo: 1c contour.
- Drop Bootstrap 4, jQuery, Popper and Font Awesome.
- `/` redirects to `/campsites`.
- Agents may run `npm test`, `npm run lint` and `npm run format:check` locally.
- Index and search ask RIDB for `full: true`. `Campsite` gets `state` and
  `recAreaName`.
- Agents derive the mobile layout. The owner reviews it on a phone.
- Maps are checked on the live site only. The keys stay URL-restricted.
- Styles are plain CSS, and the SCSS files are retired.
- (2026-10-20) Render PR deploy previews are on. A PR gets a preview only if
  its title contains `[render preview]`.
- (2026-10-21) No back link in the nav: "I want to get rid of the Go Back header
  button, it is not that useful." This replaces P1a's "← BACK" flag.
- (2026-10-21) A PR with nothing visible to check gets no `[render preview]`
  (P1b: "no").
- (2026-10-22) `safeBack`'s default fallback is `/campsites`, not `/`: "yes put
  the safeBack change in this PR". Nothing redirects to `/` any more.
- (2026-10-22) A page's own stylesheet is passed to the layout with
  `include("../partials/header", {stylesheets: [...]})` (#103), not linked from
  the page body (owner: "a").
- (2026-10-22) Package A defers mapbox-gl.js together with `map.js`, and may
  change only the `mapBox` block in `header.ejs` to do it (owner: "yes, defer
  mapbox").
- (2026-10-22) Text below AA is fixed, not kept for fidelity to the design:
  "fix the contrast issue for that label". `--faint` went from `#6f735c` to
  `#8b9074`.
- (2026-10-22) RIDB's `FacilityDirections` and `FacilityUseFeeDescription` are
  HTML. Both go through `sanitizeDescription` in the show route, as
  `FacilityDescription` does. This was B's exception to its file list (owner: "B
  sanitizes in route").
- (2026-10-22) The dark Google map is `colorScheme: DARK` in `gmap.js`, which
  picks the Map ID's dark-mode style, checked on the preview (owner: "Yes, verify
  on preview").
- (2026-10-23) Card text on the list pages is a plain-text `summary` built in
  `mutateData.js`, not the sanitized description with its links (owner:
  "Plain-text summary"). `inert` on the description was rejected, because screen
  readers would skip the teaser.

## Phase 0: before any redesign PR

Done. #96 and #98 merged on 2026-10-21.

1. **CI on `main`'s dependency tree: fixed.** #94 bumped `follow-redirects` to
   1.16.1, and #93 bumped `sanitize-html` to 2.18.0. `npm audit` on `main`:
   0 vulnerabilities.
2. **Previews: set up.**
   - **Database.** A preview copies every env var, so its `MONGO_URI` would be
     production. Render can't give a preview its own environment group, so the
     app switches instead. On a preview it reads `PREVIEW_MONGO_URI`, which points
     at the empty database `wandur_preview`, and it refuses to start without it
     (#96). A separate database user with access to that database only means a
     wrong URI can't reach `wandur`.
   - **Google map.** On a preview, `PREVIEW_MAPS_API_KEY` is used (#98).
   - **Mapbox.** One token, with each preview's hostname on its URL list.
   - **Map key restrictions:** the owner chose exact hostnames, one per preview,
     added when a preview opens and removed when it closes. A
     `*.onrender.com` wildcard was rejected because any Render site could then
     use the key. Partial wildcards aren't supported.

   `environment.md`, "Hosting and deploys", has the details.

## The agent setup, and why it differs from the proposal

```text
Phase 1   P1a FOUNDATION (opus)     P1b TEXTURES (sonnet)     parallel, disjoint
            shell, data, CSP, tests    generator script + PNGs
              └─ PR ─ review ─┐          └─ PR ─ review ─┐
                              └── owner merges both ─────┘
Phase 2   A /campsites+Mapbox   B show page+Google   C favorites+auth+comments
             (opus)                (opus)               (sonnet)
             worktree              worktree             worktree
          each: draft PR → reviewer (opus) → fixes → owner: ready + merge
          after each merge: lead runs `gh pr update-branch` on the others
Phase 3   owner deploys after A, then after B. Checks each map live.
          CLEANUP PR (sonnet): drop Bootstrap/jQuery/FA, old CSS, CSP hosts.
```

`main` stays deployable after every merge. Old pages keep Bootstrap until
the cleanup PR removes it, after A, B and C have merged.

- **No merge agent.** Conflicts come from agents editing shared files. Phase 1
  builds everything shared (layout, tokens, data shape, CSP, test fixtures)
  and merges first. Phase 2 agents own disjoint files. Integration is the lead
  session's job: update branches, wait for CI, hand the owner merge commands.
  If a conflict happens anyway, the lead uses `mattpocock-skills:resolving-merge-conflicts`.
- **The reviewer** is a fresh Opus agent per PR running `mattpocock-skills:code-review`.
  Its "spec" is this plan's package section plus the design file. It never sees
  the implementer's transcript.
- **Models.** Opus for work that touches several files or carries the most risk
  (the foundation, both map packages, reviews). Sonnet for self-contained
  translation work (textures, package C). The brief matters more than the
  model: every package below lists the files it owns, the files it must not
  touch, the tests it adds, and what "done" means.
- **The lead (this session)** writes each agent's brief from this plan, launches
  the agents with `isolation: "worktree"`, reads results, and keeps the owner
  informed.
- **The lead verifies every agent claim it can before relaying it:** commits,
  run IDs, changed files, and local test counts at the red and green commits.
  Phase 1's briefs are the template. Each one restates the rules, lists the
  owned files, records what the code shows that this plan doesn't, and ends with
  a "Report back" list.
- **Keep an implementer's worktree until its PR merges.** An agent can't be
  resumed once its worktree is gone. In Phase 1 that forced a fresh agent for
  #100's review fix. A reviewer's read-only worktree can go as soon as it
  reports.
- **The review loop:** draft PR → reviewer → the lead checks each blocking
  finding itself → the implementer fixes → the lead verifies → the owner merges.
  In Phase 1 the reviewer found two bugs that would have shipped, with CI green:
  a flash that couldn't be clicked, and invisible card titles. Neither can be
  seen in tests. In Phase 2 it found one more: hidden links in the card text
  that Tab still reached (#105).
- **The account's usage limit stops agents mid-task.** Their work and worktrees
  are kept. After the reset, check what each one pushed, then resume it with
  `SendMessage`, telling it where it stopped.
- **A test belongs to the PR whose code makes it pass.** In Phase 2, B owned
  `inlineScripts.test.js`, and C made the edit-comment page pass it. So B added
  that entry as `{todo}`, to be removed after C merged. That step was lost when
  the session ended, and the mark is still on `main`. When ownership splits a
  test from its code, give the test file to the code's package, or list the
  removal as a step the owner sees in the later PR's body.

### Rules every agent gets in its brief

1. Approving this plan lets agents commit and push to their own `feat/redesign-*`
   branch and open **draft** PRs. Nothing goes to `main`. Not covered: `gh pr
   ready`, `gh pr edit`, merging, deploying. The lead writes PR bodies to the
   scratchpad and gives the owner the commands.
2. Conventional commits, ending with `Co-Authored-By: Claude Opus 5.5
   <noreply@anthropic.com>` (or the agent's own model). PR bodies end with the
   Claude Code line.
3. Red first for new behaviour (`environment.md`, "How a fix is shipped"). Push
   the tests with `{todo}`, let CI's run finish, then push the code. Pure
   visual changes need no red run, but every existing test stays green.
4. Run `npm test`, `npm run lint` and `npm run format:check` locally before
   each push. Run `npm ci` once in the worktree. **Do not copy `.env` into a
   worktree.** Tests don't need it.
5. **Do not run `npm start`.** `.env`'s `MONGO_URI` is the sandbox database
   `jelpcamp_sandbox` (owner, 2026-10-28), and the campsite route writes to
   whatever it points at. The owner does visual checks.
6. Never `<%-` a RIDB field that has not been through `utils/sanitizeDescription.js`.
   Build map popups with DOM nodes and `textContent`, as `map.js` and `gmap.js` do now.
7. No inline `<script>` and no new CDN script. Page JS goes in `public/js/` with
   a `src`. A new external script needs its full URL in `scriptSrcUrls`.
8. Touch only the files your package owns. If you need a shared file changed,
   stop and report it to the lead.
9. Every redesign PR title contains `[render preview]`, for example
   `feat: redesign the campsites page [render preview]`, so the owner reviews it
   on a preview, phone included, instead of running it locally.
10. Cut the branch from `origin/main` after `git fetch --prune`, never from a
    local `main`. A preview runs the branch's own code, so a branch without #96
    connects its preview to the production database.

## Phase 1a: Foundation (`feat/redesign-foundation`, Opus)

**Done: #101, merged 2026-10-22.** #101's PR body is the contract for A, B and
C: tokens, shared classes, fixture items, and the map contract. What shipped
differently from the spec below:
- `headerBack.ejs` is a one-line wrapper around `header.ejs`, with no back link
  and no flag.
- `back.js` still loads from the layout, because `comments/edit.ejs` has its own
  "Go Back." link.
- `index.ejs`'s own Mapbox tags were deleted (owner exception). Mapbox now loads
  from `<head>`, render-blocking, on the two list pages only.
- The flash container is `.flash-list`. `main.css` styles `.flash-stack`, and
  `tests/wandurCss.test.js` fails if the two stylesheets share a class name.
- `wandur.css` has a "Legacy" block that keeps old Bootstrap cards' text,
  headings and links dark. The cleanup PR removes it.
- `.camo` is `max(1400px, 100%) auto no-repeat` on `--deep`. The topo overlay is
  fixed and `cover`. The textures don't tile.
- `photo` is the primary image, else the first image, else `null`. Videos are
  skipped.
- `nav.js` sets `aria-current` in the browser: `"page"` for an exact match,
  `"true"` for a section match.
- `safeBack` falls back to `/campsites` (owner decision above).

**Owns:** `views/partials/header.ejs`, `headerBack.ejs`, `footer.ejs`, new
`public/stylesheets/wandur.css`, new `public/js/nav.js` and `flash.js`,
`routes/index.js`, `routes/campsites.js`,
`routes/users.js`, `utils/mutateData.js`, `models/campsite.js`, `tests/**`.

**Shell**
- One `<head>`, nav and footer for every page, matching the design's nav.
  - Logged out: Campsites, Login, Register (orange button).
  - Logged in: Campsites, "<user>'s favorites", Logout.
  - Active-link state as in 1e.
- `header.ejs` and `headerBack.ejs` become one layout. A flag passed with
  `include` adds the "← BACK" link and `back.js`. That also fixes the stray
  `</body></html>` both partials emit today.
- Load Google Fonts with `display=swap`: Barlow Condensed 500/600/700, Barlow
  400/500/600, JetBrains Mono 400/500.
- **Keep** the Bootstrap, jQuery, Popper, Font Awesome and `main.css` links for
  now. Pages not yet redesigned still depend on them, and `main` must stay
  deployable between PRs. Load `wandur.css` after them. The cleanup PR
  (Phase 3) removes them.
- Load Mapbox only on pages that set `mapBox: true`; the routes already pass it.
  Today `headerBack.ejs` loads it on every page that uses it, including the
  Google-map campsite page.
- `nav.js`: a vanilla mobile menu for the new nav. It needs `aria-expanded`,
  Escape to close, and focus back on the toggle.
- `flash.js`: vanilla dismiss for alerts. Style the flash stack to the design.

**Tokens and base CSS (`wandur.css`)**
- Copy the design's values as custom properties:
  - Colors: bg `#101309`, surface `#161a10` / `#181c12`, deep `#0c0f08`, text
    `#e9e7da`, muted `#a3a58c`, body `#d6d4c4`, sage `#c9d4a0`, olive
    `#8a9a4b`, orange `#e8792b` / hover `#f08a40`, danger `#d9674a`.
  - Line: `rgba(201,212,160,.14)`.
  - Type scale: as in the design.
- Base elements, buttons (primary orange, outline, danger), form fields and
  labels.
- Validation states that replace Bootstrap's `.was-validated` (keep
  `validateForms.js` working).
- The topo overlay (`body::before`, opacity .07) and a `.camo` class that
  uses the P1b images.
- Visible focus styles. A skip link.
- The responsive rule all packages follow: one column below 900px, nav
  becomes the menu, 16px gutters.
- Retire `landing.scss/.css/.map` here, along with `landing.ejs`.
- New views in A, B and C use no Bootstrap classes, so the cleanup PR can drop
  Bootstrap without touching them.

**CSP (`app.js`):** no change in this PR. Google Fonts is already allowed.

**Data (red first)**
- `/` → `302 /campsites`. `landing.ejs` is retired. `models/campground.js` is
  then unused: flag it in the PR and don't delete it.
- The index and search requests send `full: true`.
- `mutateData` adds `photo` (primary `MEDIA` URL, else the first), `state`
  (`FACILITYADDRESS[0].AddressStateCode`) and `recAreaName`
  (`RECAREA[0].RecAreaName`) to each item, plus `lat`/`lng` for popups.
- `Campsite` schema gets `state: String` and `recAreaName: String`. The show
  route sets both on create, and sets them on an existing doc that lacks them.
- `GET /user/:id` also passes `commentCount`, from
  `Comment.countDocuments({'author.id': user._id})`.

**Tests**
- Update for the redirect: `csp.test.js` and `favicon.test.js` both list `/`
  as `landing.ejs`. Point them at `/campsites` with RIDB mocked.
- New `tests/fixtures/ridb-facilities-list-full.json`: a `RECDATA` list built
  from the existing facility fixture. A, B and C reuse it.
- New `tests/mapContract.test.js`. It pins the data-attribute contract the map
  scripts read:
  - `/campsites`: `#map[data-token]` exists and `data-campsites` parses to
    `{features: [...]}`.
  - Campsite page: `#map` has `data-lat`, `data-lng`, `data-name`,
    `data-map-id` and `data-maps-key`, and `gmapLoader.js` comes before
    `gmap.js`.

  It is green on day one. Its job is to go red if A or B breaks the contract,
  since no one can see the maps before deploy.
- Red-first tests for each Data bullet above.

**Done:** CI green. The existing views still render, old-styled but working,
inside the new shell. `main` is deployable.

## Phase 1b: Textures (`feat/redesign-textures`, Sonnet, parallel with 1a)

**Done: #100, merged 2026-10-22.** Both PNGs are 1400×900, written unfiltered
(filter 0): 179,046 and 195,248 bytes. Adaptive filtering made them about 22%
bigger. The output is byte-identical only on the pinned Node version, because
zlib's bytes can change between releases.

**Owns:** new `scripts/generate-textures.js`, `public/images/camo-contour.png`,
`public/images/topo.png`.

- Port the design's `mk()` noise and `smooth()` function (script lines
  259–318) to Node. Encode the RGBA buffer as PNG with `node:zlib`, with no
  dependency. Contour and topo use no canvas blur, so this is pure math.
- Output 1400×900, matching the design's `background-size`. Budget: under
  300 KB each. If it's over, generate at 700×450 and let CSS scale it.
- Generating textures at runtime in the browser, as the prototype does, is ruled
  out. Its 1.26M-pixel loop would block the main thread on every page load.

**Done:** both PNGs committed, the script reproduces them byte for byte, lint
passes.

## Phase 2: pages (parallel, after P1a and P1b merge)

**Done: #104, #105 and #106 merged on 2026-10-23, and deployed as `1d5a315`.** Each
PR body records its tests, contrast ratios and judgement calls. The notes under
each package below say what shipped differently from its spec.

### A: `/campsites` and Mapbox (`feat/redesign-campsites`, Opus)

**Done: #105.** What shipped differently:
- Cards show `summary`, a plain-text copy of the description made in
  `mutateData.js` (owner decision above). Headings are dropped with their text,
  so most cards don't open with "Overview". The card has no `<%-`.
- The facility name is the card's link, and its `::after` covers the card. The
  card isn't wrapped in an `<a>`.
- mapbox-gl.js and `map.js` are both deferred. The only change to `header.ejs`
  is that `defer`.
- The legend sits 44px from the bottom, so it doesn't cover the Mapbox logo.
- A Mapbox circle has one stroke, so clusters get only the light ring.
- The hero's camo is `auto max(900px, 100%)`, so it never ends in a hard edge.
- From 900px to 1099px, the search button wraps to its own row.
- Search pre-fill now selects the existing option. It used to add an extra one
  showing the raw value, such as `100047`.
- `index.ejs` and `results.ejs` share `searchForm.ejs`, `campsiteMap.ejs` and
  `facilityCard.ejs`. `badges.ejs` is deleted.

**Owns:** `views/campsites/index.ejs`, `results.ejs`, new
`views/partials/searchForm.ejs`, `facilityCard.ejs`, `campsiteMap.ejs`,
`public/js/map.js`, new `public/stylesheets/campsites.css`. Removes the
`badges.ejs` include and the file.

- Hero on `.camo`: "WELCOME TO WANDUR.", the H1, the intro.
- Search bar as the design's 5-column grid. Keep every field `name`, all
  option values and the `GET /campsites/search` action. Results pre-fill from
  `searchParams`, as now.
- The test-login line and the RIDB source line.
- Map panel with two HTML overlays: "MAP · N FACILITIES" (from
  `mapData.length`) and the legend (FACILITY / 2–9 / 10+).
- "Latest facilities" heading with a meta line, then a 3-column card grid.
  - Photo: lazy `<img>`, with a placeholder when there's no photo.
  - Type and state badges, rec area, name.
  - Description clamped to 3 lines.
  - "More information →".
- `map.js`: style changes only.
  - Cluster colors: `#c9d4a0` single, `#8a9a4b` 2–9, `#e8792b` 10+. Radii
    18/23. Dark count text.
  - Unclustered point: `#c9d4a0` with a `#0c0f08` stroke.
  - `NavigationControl({showCompass: false})` top-right.
  - Popup content restyled to the design's card: name, "TYPE · lat° lng°",
    link. Keep the DOM-node build.
  - Override `.mapboxgl-popup-content` in CSS.
  - **Do not change:** source and layer ids, the style URL, the data
    attributes, the script version, the click handlers' logic.
- **Defer mapbox-gl.js and `map.js` together.** Since #101, mapbox-gl.js is a
  render-blocking script in `<head>` on the list pages. The `mapBox` block in
  `header.ejs` is shared, so tell the lead before changing it.
  `mapContract.test.js` allows both plain or both deferred, and nothing else.
- **A tall hero shows the texture's hard edge.** On `.camo` areas taller than
  900px and narrower than 1400px, the texture ends in a hard line. Keep the hero
  shorter than that, or choose the sizing on purpose.
- Tests: `/campsites` and `/campsites/search` render with the list fixture, and
  every facility name and link appears. `mapContract.test.js` stays green.

### B: campsite page and Google Maps (`feat/redesign-campsite-show`, Opus)

**Done: #106.** What shipped differently:
- DIRECTIONS and FEES are sanitized HTML, not escaped (owner decision above).
- RIDB links and videos are rendered only if they start with `http:` or
  `https:`. The old page linked whatever RIDB sent. A test pins it.
- Videos are listed as links, not shown in the gallery.
- PREV/NEXT use `--text`, and the "+N more" overlay is 0.75, not 0.6, for AA.
- A comment's date is `createdAt`. A missing, default or null one falls back
  to the ObjectId's time.
- "CAMP MAP" is a strip above the map, because Google's map-type control sits
  where the design puts the label.
- On a phone the aside comes after the sections and before the comments.
- The dark map draws on the preview and on production (owner).
- The edit-comment entry in `inlineScripts.test.js` is still `{todo}` on `main`,
  although it passes. The cleanup PR removes the mark.

**Owns:** `views/campsites/show.ejs`, new `public/js/gallery.js`, new
`public/stylesheets/show.css`, `public/js/gmap.js`. Deletes `carousel.js`.

- Header on `.camo`:
  - "← BACK TO CAMPSITES".
  - Type and state badges, the H1, "Located in <rec area>".
  - "+ Add favorite": the existing POST form, shown under the same condition as
    now.
  - "Comments (n)" anchor.
- Gallery: one large image plus two small ones, then a "+N more" tile.
  - Prev/next and an "01 / 05" counter in `gallery.js`, with keyboard support.
  - **Every `MEDIA` URL must stay in the HTML.** `campsiteShow.test.js`
    asserts it. Off-screen images use `loading="lazy"`.
  - With no media, the gallery doesn't render.
- Labeled sections, each shown only when non-empty:
  - OVERVIEW: `FacilityDescription`, sanitized, as now.
  - DIRECTIONS: `FacilityDirections`, escaped.
  - FEES: `FacilityUseFeeDescription`, escaped.
  - Splitting the description on its own `<h2>`s is out of scope. Style those
    headings instead.
- Comments inline:
  - The list shows initial, username, date (`createdAt`, replacing the
    hard-coded `<10 days ago>`) and text, with EDIT and DELETE for the author.
  - Logged in: a `textarea name="comment[text]"` form posting to the existing
    `POST /campsites/:id/comments`. Class `validated-form`, loads
    `validateForms.js`.
  - Logged out: a "Log in to comment" link.
  - Add the campsite page to the paths in `inlineScripts.test.js`.
- Sticky aside, three parts:
  1. The map card: the existing `#map` with its data attributes unchanged, then
     lat/lng in mono, then "Open directions →" linking to
     `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.
  2. "MORE INFO & LINKS" from `LINK`.
  3. Keep the Flickr script tag as it is.
- `gmap.js`: add a dark color scheme. Check Google's current docs for
  `MapOptions.colorScheme` (`google.maps.ColorScheme.DARK`) and whether it
  works with a cloud `mapId`. If it doesn't, the owner switches the Map ID's
  style in Cloud Console instead. Make no other change to the loader or the
  marker code.
- Tests (red first for the new behaviour):
  - Comment form present when logged in, absent when logged out.
  - Directions link has the right coordinates.
  - State and rec area shown.
  - `campsiteShow`, `csp` and `mapContract` stay green.

### C: favorites, auth and comment pages (`feat/redesign-account`, Sonnet)

**Done: #104.** What shipped differently:
- The favorites table uses 1e's columns, `56px 2fr 1.4fr 80px 220px`. On a phone
  each row becomes a block.
- Register's fields get `minlength` and `maxlength` matching the server's Joi
  rules. The comment textareas get 10 and 300.
- `comments/edit.ejs` gains `validated-form` and `validateForms.js`. Its "Go
  Back." link is gone. Both comment pages say "Cancel".
- No view includes `headerBack` any more, and no `data-back` is left.

**Owns:** `views/users/show.ejs`, `views/login.ejs`, `register.ejs`,
`views/comments/new.ejs`, `edit.ejs`, new `public/stylesheets/account.css`.

- Favorites (1e):
  - Profile header on `.camo`: initial tile, PROFILE label, username.
  - Stats: favorites count and `commentCount`.
  - Table with NO., FACILITY NAME, LOCATED IN, STATE and actions. Missing
    `recAreaName` or `state` shows "—".
  - Actions: "More info →" and "Remove", the existing DELETE form.
  - "Find more campsites →".
  - An empty state when there are no favorites.
- Login, register, new/edit comment: restyled to the tokens. Field names, form
  actions, `validated-form` and the exact `validateForms.js` tag that
  `inlineScripts.test.js` matches all stay.
- Remove the "Go Back." link (`data-back`) from `comments/edit.ejs`. It's the
  last user of `back.js`, and the owner dropped back links. Use a plain link to
  the campsite page if the design needs one.
- Tests: favorites page shows state and rec area, shows "—" when missing, and
  shows both counts. Existing `favorites`, `flash` and `inlineScripts` tests
  stay green.

## Phase 3: integration and deploy

1. Merge order: done. #104 merged at `8c2db84`, #105 at `e6f3e2b` and #106 at
   `1d5a315`, all on 2026-10-23. The owner merged all three before any deploy.
2. Deploy: done. The owner deployed `1d5a315` once, after #106's preview
   checked out, rather than once per map change. Mapbox works live and the
   Google map draws dark (owner, 2026-10-23). Rollback is a redeploy of the
   previous commit on Render. For a future deploy that holds two risky changes,
   Render's "Manual Deploy → Deploy a specific commit" can still ship them one at
   a time after both have merged.
3. **Cleanup PR** (`chore/redesign-cleanup`, Opus, owner: "sure use opus"):
   **Done: #107, merged 2026-10-24 at `bf337ef`, and deployed.** What shipped
   differently from the list below:
   - The base layer in `wandur.css` keeps `main.css`'s `box-sizing` model
     (`border-box` on `html`, inherited), `body`'s `min-width`, `overflow-x:
     hidden` and inset shadow, `ul { list-style: none }`, and Reboot's button,
     form-control, `img`/`svg`, `hr` and bare-`a` rules. The Google info
     window's `h5` is styled under `#map h5`. Each rule says why it's there.
   - 14 `.x, .x:focus` selectors that only beat `main.css`'s `button:focus` are
     gone. So are `#map`'s margin overrides.
   - `tests/wandurCss.test.js` is deleted. New `tests/legacyAssets.test.js`
     reads each page family's `src`/`href` and fails on Bootstrap, jQuery,
     Popper or Font Awesome from any host, or on `main.css`, `back.js` or
     `offcanvas.js`.
   - Expected differences, at widths below 990px only: the info window's `h5`
     is now 25px, an RIDB `<hr>`'s margins 20px, and the edge shadow 40px. These
     were `rem` values under `main.css`'s root size.
   - Screenshots of 12 page types at 1280px and 390px show no visible change
     (owner: "yes" to trying them). Maps aren't covered.

   The list as briefed:
   - First commit: remove the `{todo}` mark from the edit-comment entry in
     `tests/inlineScripts.test.js`. It passes on `main` already. It should be
     enforced before this PR changes what the layout loads.
   - Remove the Bootstrap CSS/JS, jQuery, Popper and Font Awesome links from
     the layout, along with `header.ejs`'s comment saying the cleanup PR removes
     them. No view uses a Bootstrap class or a Font Awesome icon (checked
     2026-10-23 on `1d5a315`).
   - Delete `offcanvas.js` and `main.scss/.css/.map`, and their `<link>` and
     `<script>` tags. Grep first so nothing still references them.
     `carousel.js` is already gone (#106).
   - Delete `back.js` and its `<script>` and comment in `header.ejs`. No
     `data-back` is left (#104).
   - Delete `headerBack.ejs`. Nothing includes it any more.
   - Delete `wandur.css`'s "Legacy" block (from line 568), including its dead
     `.favorites-list` rules. Update or retire `tests/wandurCss.test.js`, which
     reads `main.css`.
   - Remove the `console.log('map.js says hi!')` on line 1 of `map.js`.
   - **The main risk: the new pages inherit base styles from Bootstrap's Reboot
     and `main.css` without anyone having listed them.** No new stylesheet sets
     `box-sizing`, so Reboot's `border-box` is in use. Reboot's `rem` margins
     scale with `main.css`'s `!important` root font size (10px to 20px).
     `main.css` also sets `body { overflow-x: hidden }` and `ul { list-style:
     none }`. The PR adds a commented base layer to `wandur.css` that keeps
     today's look. The live site is the reference. Found 2026-10-23 on
     `1d5a315`.
   - CSP connect-src also lists `https://cdn.jsdelivr.net`, for Popper's source
     map. Remove it with Popper.
   - Update README line 23, which lists Bootstrap 4 as the front end.
   - CSP in `app.js`: remove `code.jquery.com`, the Popper URL,
     `stackpath.bootstrapcdn.com` (script, style, connect) and `cdnjs` (style,
     font, connect).
   - `csp.test.js` must stay green. It also pins that no public CDN is allowed
     as a whole host.
   - Keep `'unsafe-inline'` in `styleSrc`. Removing it is a later, separate
     change.
   - The owner deploys and re-checks both maps. This PR changes what loads on
     every page.
4. **Dependencies, found during the cleanup:** #108 bumped `body-parser` to 2.4.0
   (high advisory) and `ip-address` to 10.7.4 (moderate). `body-parser` 2.4.0 was
   under the 7-day release-age rule. The owner approved one exception ("Bump now,
   one exception"), after Claude read its diff. #108 is deployed (`e15c0a8`).
   Dependabot's #109 bumped `sanitize-html` to 2.18.1. `npm audit` on `main`:
   0 vulnerabilities.
5. **Done: the owner deployed `f34ce04`** (#107 and #109) on 2026-10-24: "works
   well and looks correct, even on phone".
6. Done: the lead's last `handoff.md` and `log.md` drafts, copied in by the
   owner.

**Out of scope, noted for later:** the `if (!madeCampsite)` dead branch; dropping
`'unsafe-inline'` from `styleSrc`; Mapbox `dark-v10` → `v11`; `DELETE` favorite
redirecting to the campsite page even when used from the favorites page;
deleting `models/campground.js` and README lines 105 and 107, which describe it;
setting `aria-current` on the server through `res.locals.path` in `app.js`; the
register route passing `error` as a string, not an array.

**Found in Phase 2, also for later:**
- A comment or password containing `&`, `<` or `>` is rejected with only
  "Invalid Comment.", with no warning in the browser first. This predates the
  redesign. Found in #104's review.
- The sanitizer allows `h1`, so a RIDB description with one gives the campsite
  page a second `<h1>`.
- RIDB descriptions often open with their own `<h2>Overview</h2>`, under the
  page's OVERVIEW label.
- The shared footer says "MAPS BY MAPBOX" on the campsite page, which uses
  Google.
- A RIDB link written as `//host/path` is dropped by B's http(s) filter, though
  it would be harmless over https.

## Verification

- **Per PR, by the agent:** `npm test`, `npm run lint`, `npm run format:check`
  locally. Then CI on the draft PR. Red-first PRs show the `todo` failure run,
  then the passing run, read from the log:
  `gh run view <id> --log | grep -E "ℹ (tests|pass|fail|todo) |⚠|✖"`. 
- If the Actions log host is unreachable from the container, the agent reports its local `todo` and `pass` counts and the run IDs, and the owner reads the logs in the browser.
- **Per PR, by the reviewer:** `mattpocock-skills:code-review` against this plan
  section and the design file. Check the "Do not change" lists and the rules
  above.
- **Per PR, by the owner, on its Render preview** (or locally on 3333):
  - Pages match the design at 1280px.
  - Phone width has one column with a working menu.
  - Keyboard tab order works, with visible focus.
  - The console shows no CSP errors.
  - Both maps draw once the preview's hostname is on the Google preview key and the Mapbox token. Its log says `database connected: wandur_preview`.
- **After each deploy, by the owner, on the live site:**
  - Mapbox: clusters draw in the new colors, clicking a cluster zooms, clicking
    a point opens the styled popup, and its link opens the campsite.
  - Google: the map draws dark, and the marker opens its InfoWindow on click.
  - No CSP errors in the console on `/campsites`, a campsite page, or
    `/user/:id`.
