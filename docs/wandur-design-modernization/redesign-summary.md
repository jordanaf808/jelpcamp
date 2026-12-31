I have a summary of the WANDUR redesign below, and your guess about local is right. Your Mac clone is on `main` at `44985d9` (PR #88, Oct 15). GitHub's `main` is `e0214e0`, so the redesign isn't on your machine. The folders confirm it: `public/stylesheets/` still holds `main.scss` and `landing.scss`, and there's no `wandur.css`.

---

# WANDUR redesign: summary

**Dates:** 2026-10-17 (plan) to 2026-10-24 (last redesign deploy)
**Result:** Every page uses the dark-woodland design from Claude Design. Bootstrap 4, jQuery, Popper and Font Awesome are gone. Production has run it since `f34ce04`, and your check was "works well and looks correct, even on phone".

## What changed for users

| Page | Route | What's new |
| --- | --- | --- |
| Campsites list and search | `/campsites`, `/campsites/search` | Hero on a contour-camo texture, a 5-column search bar, a dark Mapbox map with new cluster colours and popups, and a 3-column card grid |
| Campsite page | `/campsites/show/:id` | Camo header with type and state badges, a gallery with keyboard prev/next, sections for Overview, Directions and Fees, comments on the page itself, and a sticky side panel with a dark Google map and an "Open directions" link |
| Favorites | `/user/:id` | Profile header, counts of favorites and comments, a table of favorites, and a message when the list is empty |
| Login, register, comment forms | various | Restyled with the new colour and type values. Browser length limits now match the server's Joi rules |
| `/` | n/a | Now redirects to `/campsites`. The landing page and its SCSS are deleted |

## How the work was organised

```text
Phase 0  CI fixed (#93, #94) + Render PR previews made safe (#96, #98)
            │
Phase 1  #101 FOUNDATION (Opus) ──┐   #100 TEXTURES (Sonnet)
         layout, tokens, data,    │   Node script → 2 PNGs
         CSP, test fixtures       │
            └──── both merged 10-22, + #103 (per-page stylesheets)
            │
Phase 2  #105 A: list + Mapbox   #106 B: show + Google   #104 C: account pages
         (Opus)                   (Opus)                   (Sonnet)
         each in its own worktree → draft PR → fresh Opus reviewer → fixes → you merge
            │
Phase 3  one deploy (1d5a315) → #107 cleanup (removed Bootstrap/jQuery/FA/old CSS)
         → #108 body-parser security bump → deploy f34ce04 ✓
```

The main design choice was to **drop the merge agent you proposed**. Phase 1 built everything the pages share (the layout, the colour and type values, the data shape, the CSP and the test fixtures) and merged first. After that, each Phase 2 agent owned its own files, so the three PRs merged without conflicts.

## Data and backend changes

- RIDB requests for the list and search pages ask for `full: true`. `mutateData.js` now adds `photo`, `state`, `recAreaName`, `lat`/`lng` and a plain-text `summary` to each facility.
- The `Campsite` schema gained `state` and `recAreaName`. The show route fills them in on older records that lack them.
- RIDB's directions and fees fields turned out to be HTML, so they go through `sanitizeDescription`. RIDB links are shown only if they start with `http:` or `https:`.
- Render previews use their own database (`wandur_preview`, with its own database user) and their own Maps key, so a preview can't write to production.

## What review caught that tests didn't

The reviewer read each PR cold, with no access to the implementer's transcript. It found three bugs that CI passed:
1. **#101:** A flash message couldn't be dismissed. An old `main.css` rule with `pointer-events: none` still applied to the class name.
2. **#101:** Card titles were nearly invisible, at a 1.24:1 contrast ratio on white.
3. **#105:** Card descriptions kept RIDB's links. The 3-line clamp hid them, but Tab still reached them.

Contrast was also fixed where the design fell below WCAG AA: `--faint` went from `#6f735c` to `#8b9074`.

## What isn't proven

- **The maps have no automated tests.** `mapContract.test.js` only checks the data attributes the map scripts read. Both maps were checked by hand on production. None of the five browser scripts (`gmap.js`, `map.js`, `gallery.js`, `nav.js`, `flash.js`) runs in any test.
- **No command shows which commit Render runs.** "Production runs `e0214e0`" is based on what you reported.
- **The plan's one-map-per-deploy rule was skipped.** #104, #105 and #106 went out in one deploy. It worked, but if it hadn't, you couldn't have told which map change broke it.
- **A planned step was lost between sessions.** A test marked `{todo}` was meant to be cleared after #104 merged. The session ended, nobody cleared it, and CI doesn't fail a todo test that passes. #107 cleared it.

## Still open (from the plan and the handoff)

- **Test gaps:** the most important is `checkCommentOwnership` rejecting a user who doesn't own the comment, which matters for security. Next come comment `PUT`, register errors, cookie flags, and CSP directives other than `script-src`.
- **Bugs from before the redesign:** input containing `&`, `<` or `>` is rejected with only "Invalid Comment.", with no warning in the browser first. A RIDB `<h1>` gives the campsite page a second `<h1>`. The footer says "MAPS BY MAPBOX" on the Google-map page.
- **Later items:** removing `'unsafe-inline'` from `styleSrc`, Mapbox `dark-v10` → `v11`, deleting `models/campground.js`, and setting `aria-current` on the server.

---

## Problems you may not have spotted

1. **Two documents disagree about your Mac's `.env`.** This repo's `CLAUDE.md` says it points at the live `wandur` database. `handoff.md` (2026-10-28) says it points at `jelpcamp_sandbox`. The handoff was written from the container, so both could be true: the container has one `.env` and your Mac has another. Please check which database your Mac's `.env` uses before anything runs locally. The campsite route writes to whichever database it points at.
2. **Two untracked folders could end up in your public repo.** `docs/wandur-design-modernization/` and `docs/archive/` show up as untracked in `git status`. Your other local-only docs are in `.git/info/exclude`, but these two aren't. One careless `git add .` would publish the design bundle and its design-system files. I'd add them to `.git/info/exclude` too.
3. **Updating local:** `git switch main && git pull` should fast-forward cleanly, since your working tree has no changes. Then run `npm ci`, because Express and Mongoose versions changed. `docs/record-68` and `fix/offcanvas-null-navbar` are old merged branches you can delete. I haven't run any of this because it changes your checkout.

`★ Insight ─────────────────────────────────────`
- **Every review catch was a CSS cascade bug.** All three happened because old `main.css` and Bootstrap rules were still active while the new styles loaded on top. That's why #107 added a commented "base layer" and `legacyAssets.test.js`. Before deleting a framework, list the global styles your new code quietly depends on, such as `box-sizing` and root font size.
- **The preview database switch is a good defensive pattern.** Render previews copy every env var from production. So the app checks `IS_PULL_REQUEST` and refuses to start without `PREVIEW_MONGO_URI`. It doesn't rely on someone remembering to set the right variable.
- **"Red first" worked even with agents.** Each PR pushed failing tests marked `{todo}` before the code that made them pass, so CI shows the test going from red to green. The lost `{todo}` step shows the weak spot: a cleanup step that depends on another PR needs to be written somewhere the owner will see it, such as the later PR's description.
`─────────────────────────────────────────────────`