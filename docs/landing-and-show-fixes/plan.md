# Landing and show page fixes: plan

This plan covers a batch of fixes to the landing page, the results page and the campsite show page, plus a seed script for the sandbox database. It also says how the work is split between implementer agents and separate reviewer agents. The npm to pnpm move and the Node 26 research have their own documents, listed under [Related documents](#related-documents).

- [Landing and show page fixes: plan](#landing-and-show-fixes-plan)
  - [Status](#status)
  - [What was found](#what-was-found)
  - [Decisions](#decisions)
  - [The pull requests](#the-pull-requests)
  - [How the work is delegated](#how-the-work-is-delegated)
  - [Order of work](#order-of-work)
  - [Follow-up, not in this batch](#follow-up-not-in-this-batch)
  - [Related documents](#related-documents)
  - [Done means](#done-means)

## Status

- Updated: 2026-12-31, after a question-and-answer session with the owner. Approved in chat. Nothing is built yet.
- Written from `main` at `e30314d`.
- The facts below come from the code at that commit, from RIDB responses fetched on 2026-12-31, and from one local run of the app.

## What was found

- **Activity Pass pages return a 500.** Activity Pass IDs contain letters, such as `AP25987`. `models/campsite.js` declares `id: Number`, so `Campsite.findOne({id: 'AP25987'})` throws a cast error. A local request to `/campsites/show/AP25987` returned 500, and `/campsites/show/257040` returned 200.
- **Map popups link to the wrong ID.** `views/partials/campsiteMap.ejs` calls `.toLowerCase()` on the whole map payload. A popup for `AP25987` links to `ap25987`. RIDB answers the lowercase ID with an empty record (`Enabled: false` and null fields), so that page would fail too.
- **Some results have no image.** In 150 live results on 2026-12-31, all 19 Activity Passes and 8 of the 19 Facility results had no image in `MEDIA`. The record has no other image. The parent rec area sometimes has one: rec area 272 has one image. BLM's catch-all rec area 70901 has none, and some byways have no rec area.
- **The flash message pushes the page down.** `.flash-list` sits in the normal flow at the top of `<main>`. The page jumps back up when the message is dismissed.
- **The gallery is 412px tall on desktop.** That is two 200px rows and a 12px gap. It is 240px tall on mobile.
- **No page has a max-width.** Content runs edge to edge with a 40px gutter.
- **The sandbox database is empty of people.** It holds 0 users, 0 comments and 6 campsites.
- **RIDB's size on 2026-12-31:** 15,506 facilities, 3,652 rec areas, 154 activities and 33 organizations.

## Decisions

| Topic | Decision |
| --- | --- |
| Activity Pass ID | `Campsite.id` becomes a String. A one-off script converts stored numeric IDs to strings. |
| Migration on prod | The owner runs the script against prod, after the agent confirms with the owner. No agent runs it against any database but an in-memory one in tests. |
| Map payload | Drop the whole-payload `.toLowerCase()`. |
| Missing images | Use the facility's own image first, then the parent rec area's first image, then today's "FACILITY PHOTO" placeholder. |
| Rec area images on the show page | Yes, with the caption "Photo from `<rec area name>`". |
| External links on the show page | Open in a new tab with `target="_blank" rel="noopener"` and a visually hidden "(opens in a new tab)". This covers **Open directions**, **More info & links** and the video links. |
| Back button | Removed from the show page. |
| Max-width | A `--content-max: 1440px` token in `wandur.css`. Nav, hero and footer backgrounds stay full width. Their content and everything between them sit in the centred column. Every page uses it. |
| Gallery height | Desktop rows go from 200px to 240px. Mobile goes from 240px to 280px. |
| Full-screen slideshow | A `<dialog>` lightbox. No Fullscreen API, because iPhone Safari supports it only for video. |
| Flash message | A fixed toast stack below the nav. Success messages close after 6s, and the timer pauses while the pointer is over the toast or focus is inside it. Errors stay until dismissed. |
| Hero copy | Eyebrow "Welcome to WANDUR.", heading "Find a new adventure.", lead "Search every recreational activity on US federal land.", then the RIDB intro. The pin hint is removed. |
| Nav tagline and title | The "PUBLIC LANDS FINDER" tagline is removed from the nav. The page title becomes "WANDUR · Find a new adventure". |
| Hero pins | A click sets the activity and submits the hero form with `form.requestSubmit()`. The pins lose their toggle state. Phones get no pins, as today. |
| Notes strip | The "Test login" and "Source" lines are removed from the index and results pages. The test login moves to the login page as a "Try the demo account" note. |
| Sandbox data | A seed script. No copy of live data, because a copy would bring real usernames and password hashes into the sandbox. |

## The pull requests

Each pull request is one branch from an up-to-date `main`. Each one passes the four CI steps before it opens: `format:check`, `lint`, `npm test` and `npm audit --audit-level=high`.

### PR 1: bug fixes

Branch: `fix/activity-pass-and-show-links`.

1. Change `id` in `models/campsite.js` to `String`.
2. Add `scripts/migrate-campsite-ids.js`. It runs `updateMany` with `[{ $set: { id: { $toString: '$id' } } }]` on documents whose `id` is a number. It prints how many documents it changed and lists any `id` that appears on two documents. Running it twice changes nothing the second time.
3. Remove `.toLowerCase()` from the map payload in `views/partials/campsiteMap.ejs`. Check that the map popup still reads well with names in their own case.
4. Add a fixture for an Activity Pass facility. Test that its show page returns 200 and that its map popup link keeps the uppercase ID.
5. Make the show page's external links open in a new tab, as the decisions table says.
6. Remove the back link, its `.detail-hero__back` CSS and the assertion in `tests/campsiteShowPage.test.js`.

The schema change and the migration have a window between them. Before the migration runs, a visit to an old numeric campsite finds nothing and creates a second document with a string ID, and that document has no comments. Run the migration right after the deploy. The script's duplicate list shows whether any visit landed in that window.

### PR 2: image fallbacks

Branch: `feat/rec-area-image-fallback`.

1. For each facility without an image, fetch `/recareas/{id}/media` once per rec area. Cache it for 30 minutes, the same as the index.
2. Use the rec area's first image on the card. If the fetch fails or finds no image, the card keeps its placeholder.
3. On the show page, use the rec area's images when the facility has none, with the "Photo from" caption.
4. Mock the new RIDB calls with nock. Cover these three cases: the facility has an image, the rec area has one, and neither has one.

### PR 3: gallery

Branch: `feat/gallery-lightbox`. It starts after PR 2 merges, so the lightbox includes rec area images.

1. Raise the gallery rows to the heights in the decisions table.
2. Add a **Full screen** button to the gallery controls. A click on the main photo opens the lightbox too. A gallery with one photo gets the button as well.
3. Build the lightbox as a `<dialog>` with previous and next buttons, arrow keys, Esc to close, the counter and the captions. Use the images already on the page.
4. Keep the button hidden until `gallery.js` runs, as the controls are now.

### PR 4: layout

Branch: `feat/content-max-width-and-toast`.

1. Add `--content-max` and apply it to every page.
2. Move the flash list into a fixed toast stack below the nav. Keep the dismiss button and the roles: `alert` for errors and `status` for success.
3. Add the 6s timer for success messages, with the pause on hover and focus.
4. Extend `tests/flash.test.js` for the markup. The timer runs in the browser, so the owner checks it by hand.

### PR 5: hero

Branch: `feat/hero-copy-and-pin-search`.

1. Apply the hero copy to `views/campsites/index.ejs` and `views/campsites/results.ejs`.
2. Remove the pin hint, the nav tagline and the notes strip.
3. Change the `<title>` in `views/partials/header.ejs`.
4. Change the pins: a click sets the activity and submits the form. Remove `aria-pressed`.
5. Add the demo account note to `views/login.ejs`.
6. Update `tests/heroScene.test.js` and `tests/layout.test.js` to match.

### PR 6: seed script

Branch: `chore/sandbox-seed-script`.

1. Add `scripts/seed.js` and an `npm run seed` script.
2. Create the demo user elmer with the password fudd, a few campsites from `tests/fixtures/`, and some comments and favorites.
3. Refuse to run unless `MONGO_URI` points at `localhost` or `127.0.0.1`.
4. Make a second run leave the same data as the first run.

## How the work is delegated

The main session directs the work. An implementer agent builds each pull request, and a separate reviewer agent, which did not write the code, reviews it. The main session is the only one that talks to the owner, pushes a branch or opens a pull request.

### Roles

| Role | Who | Does | Does not |
| --- | --- | --- | --- |
| Lead | The main session | Starts each agent with its section of this plan. Passes review findings back. Resolves merge conflicts. Runs the app on port 3335 for the owner's browser checks. Pushes and opens pull requests. | Write feature code itself, except to resolve a conflict. |
| Implementer | One `general-purpose` agent per pull request, in its own git worktree | Builds its section of this plan on its named branch. Writes the tests. Runs the four CI steps. Commits with Conventional Commits. | Push, open a pull request, start the app on port 3335, read or write `.env`, or run the migration against a real database. |
| Reviewer | One fresh `general-purpose` agent per pull request | Reads the diff against `main`, the plan section and `CLAUDE.md`. Runs the four CI steps itself. Reports findings, most severe first. | Change code. |
| Researcher | One agent for each research document | Writes its document from official sources, with a link beside each claim. | Change code. |
| Fact-checker | One fresh agent for each research document | Opens every cited link and marks each claim as confirmed, wrong or unsupported. | Rewrite the document. |

The owner still reviews and merges every pull request on the Mac. Agent review comes before the owner's review. It does not replace it.

### What the reviewer checks

1. The change does what its section of this plan says, and nothing beyond it.
2. The four CI steps pass.
3. Views carry no inline `<script>` and no `style="..."`. Any new external script is in `scriptSrcUrls`.
4. Tests load the app only through `tests/setup.js`, and RIDB calls are mocked with nock.
5. Correctness bugs: wrong output, a crash, or a case the tests miss.
6. For PR 1, the migration is idempotent and the window between deploy and migration is handled as described.

### The review loop

1. The implementer reports that its branch is ready.
2. The lead starts a reviewer on that branch.
3. The lead sends the reviewer's findings to the same implementer, which still has its context.
4. The implementer fixes them. The same reviewer checks the fixes.
5. After two rounds, the lead stops the loop. Any finding still open goes in the pull request body for the owner to decide.

### Limits on parallel agents

- Only the lead runs the app, and only on port 3335. A worktree has no `.env`, so implementers check their work with the tests.
- Only the PR 6 implementer writes to the sandbox's MongoDB. The other agents use the in-memory database in the tests.
- Agents that run at the same time work on pull requests that touch different files. The waves below keep them apart.

## Order of work

The waves group pull requests that touch different files. A wave starts when the owner has merged the wave before it, so each branch starts from a `main` that already holds the earlier work.

| Wave | Work | Why this order |
| --- | --- | --- |
| 1 | PR 1, PR 5, PR 6. The researchers and fact-checkers run at the same time. | PR 1 fixes a live 500. The three pull requests touch different files. |
| 2 | PR 2 and PR 4. | Both touch files that wave 1 changes: `show.ejs`, `show.css`, `campsites.css` and `wandur.css`. |
| 3 | PR 3. | It needs PR 2's rec area images and PR 4's `show.css`. |
| 4 | The pnpm migration. | It replaces `package-lock.json`, so it waits until no feature branch is open. |
| 5 | The Node 26 upgrade, if the research supports it. | pnpm goes first, and its plan pins pnpm without corepack. |

## Follow-up, not in this batch

- Move the map above the search on the landing page.
- Move the search into a dropdown opened by a search options control, with mockups for mobile and desktop.
- Add activity shortcuts on phones, where the scene and its pins are hidden.
- Show official agency logos on cards without an image, for FS, BLM, USACE and NPS. The NPS arrowhead is a registered trademark, and the other agencies restrict the use of their logos. Check each agency's terms first.

## Related documents

These two documents land on the same branch as this plan, in one docs pull request:

- `docs/pnpm-migration/plan.md`: the npm to pnpm move, with `pnpm@12.4.2`, `minimumReleaseAge: 1440`, a matching Dependabot `cooldown` and pnpm pinned without corepack.
- `docs/node-26/research.md`: the case for and against Node 26, from official sources only.

Each document lists the exact lines to change in the existing docs it affects, for the owner to apply: `docs/security-audit/audit-summary.md`, `CLAUDE.md` and `README.md`.

## Done means

- The six pull requests are merged, and each passed its agent review and the owner's review.
- `/campsites/show/AP25987` returns 200, in a test and on the live site.
- The owner ran the migration on prod, and its duplicate list was empty.
- The owner checked these in a browser: the toast timer, the lightbox on a phone and on desktop, the max-width on a wide screen, and the pins submitting a search.
