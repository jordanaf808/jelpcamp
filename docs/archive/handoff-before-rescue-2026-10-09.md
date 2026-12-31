# Session Handoff — YelpCamp v12 security work

**As of 2026-10-05.** Ephemeral working state for picking this up in a fresh session.
The durable plan lives in [security-audit.md](security-audit.md) — read that for
*what* to do. This file covers *where things stand*, what is unproven, and the traps
that already cost time.

**Current status:** the audit is done, and so is most of its follow-up. **Phase 4 is
complete**: `connect-flash` was replaced in #61. From 2026-10-02 to 2026-10-05, PRs #60
to #73 merged and the owner checked each on the live site: dead views and a favicon,
`connect-flash`, Prettier, a README, the campsite page down to one RIDB request,
ESLint, a favorites access fix, and the Google Maps loader. #74 (profile page private)
and #75 (docs) merged later on 2026-10-05. **Open: #76**, which removes two unused
dependencies. **The plan is finished**: its last item, npm to pnpm, was deferred by the
owner. See Next up.

The plan this stretch followed is `~/.claude/plans/i-would-like-to-composed-lake.md`.

This file is **gitignored and local-only**. It was `HANDOFF.md` in the repo root until
2026-10-01. The other three files in `docs/` are public: `security-audit.md` (was
`SECURITY-FINDINGS.md`), `audit-summary.md` (new, the short version) and `notes.md`.

Methodology reference: `~/Dev/Notes/Security/node-dependency-audit-playbook.md`.

> **Don't transcribe state into the table below — derive it.** This warning has now
> earned its place four times: the 2026-09-05 version was wrong about three things
> within a day, the 2026-09-08 version was stale within hours, the 2026-09-09
> version missed that PR #20 had merged, and on 2026-10-01 the 2026-09-18 version's
> "Next up" #10 and #11 were reported to the owner as open, more than a week after PRs
> 43 and 44 had merged them. These answer most of it:
>
> ```bash
> gh pr list --state open
> git fetch --prune && git log --oneline -1 origin/main
> gh run list --workflow CI --limit 3        # --workflow CI hides Dependabot's own runs
> ```

## Where things stand

| | |
| --- | --- |
| Checked out | Derive it: `git status -sb`. On 2026-10-05 the checkout was on a feature branch and local `main` was 11 commits behind `origin/main`. `node_modules` was last changed by an `npm install` on the ESLint branch (2026-10-02). Run `npm ci` on `main` before trusting it |
| Open PRs | **#76** — removes `node-geocoder` and `numeral`, which nothing requires, and `GEOCODER_API_KEY` from `.env.example`. Tested locally with both gone: 43 tests pass and the server boots. Merged 2026-10-02 to 2026-10-05: **#60–#67, #72–#75** (table below). **#68–#71 are issues, not PRs**, all four open. #1 was closed on 2026-10-05 as a duplicate of #71 |
| CI | **Green on `main`** @ `f102c2b` (#75), 43 tests. Steps, all inside the one `test` job because the ruleset requires the check named `test`: `npm ci` → `format:check` (#63) → `lint` (#67) → `npm test` → `npm audit --audit-level=high`. **On 2026-10-05 GitHub Actions had an incident**: the runs for #74 and #75 twice ended as "failed" after 15 minutes with zero steps ("The job was not acquired by Runner"), and ran on the third attempt about 75 minutes after the first. That was GitHub, not this repo |
| `main` | **Protected** by ruleset *Protect Main*: PR required (0 approvals), `test` check required **and** up to date, no force-push, no deletion. Repo admin can bypass, on PRs only |
| `npm audit` | **0** on `main` (CI log, 2026-10-05). **The gate stays at `high`** — owner's decision, 2026-10-01 |
| `npm test` | **43 passing** in CI on `main` @ `f102c2b` (2026-10-05). Not run locally at any point in this stretch: CI was the runner every time, under the owner's ask-first rule |
| Dependabot | Alerts **on**, version updates **on**, security updates **on**. **#62 merged 2026-10-02**: mongoose 9.10.3, passport-local-mongoose 9.2.0 |
| Deployed | **Through #75, by the owner, 2026-10-05.** Every live check on #60, #61, #65, #67, #72, #73 and #74 is ticked in its PR with the owner's words. All of this is the owner's report; none of it was checked against Render |
| Render | Free instance, single instance, spins down after 15 min idle and takes ~1 min to wake. Start Command `npm start`; `MONGO_URI` → `wandur`. **Auto-deploy: Off** (owner, 2026-09-14, after briefly using "After CI Checks Pass"). Every deploy is manual, and nothing stops a manual deploy of a commit whose CI is red. **New env var since #46: `MAPS_MAP_ID`** (set by the owner) |
| Phases | 1, 1b, 2, 3 and **4 all complete** (4 on 2026-10-02, with #61). The Google Maps loader was migrated in #73 |

Locked versions on `origin/main` @ `51684bf`, read from `package-lock.json` on
2026-10-05. This laptop's `node_modules` was not compared against them:

```text
express 5.2.1     mongoose 9.10.3   helmet 8.3.0    ejs 6.0.1
passport-local-mongoose 9.2.0
connect-mongo 6.0.0   express-rate-limit 8.7.0   sanitize-html 2.17.7   joi 18.2.9
passport 0.7.0    axios 1.20.0    connect-flash: removed in #61
qs 6.16.0 (via express and body-parser 2.3.0; no override)
ip-address 10.7.2 (via express-rate-limit; patched from 10.5.0 in #57)
mongodb 7.6.0   bson 7.3.2  — one copy in production deps, shared by mongoose and
                              connect-mongo
(dev) nock 14.0.17   prettier 3.9.9   eslint 10.11.0   @eslint/js 10.0.1   globals 17.12.0
(dev) supertest 7.3.0   mongodb-memory-server 11.3.0, which since #53 nests its own
      mongodb 7.5.0 under mongodb-memory-server-core. The app never loads that copy
engines: node >=22.12.0 <25
```

Browser libraries are pinned in the templates, not in `package.json`: Mapbox GL JS
**v3.30.0** from the Mapbox CDN (`views/campsites/index.ejs`,
`views/partials/headerBack.ejs`).

**Runtime drift:** `.nvmrc` pins `24.14.1`, this machine runs `v24.20.0`. Both satisfy
`engines`. CI and Render both read `.nvmrc` — CI's log confirms `Resolved .nvmrc as 24.14.1`.

## Databases — separated 2026-09-09

Until this date, v12, v13 and NodeAppFromScratch all pointed at one Atlas database
called `storybooks`, sharing a `users` collection. That is fixed.

```text
one Atlas cluster (hostname is in .env; the repo is public, so it is not written here)

  wandur          ← v12, LOCAL AND PRODUCTION BOTH
  yelpcamp_v13    ← v13 (empty; nothing copied)
  storybooks      ← NodeAppFromScratch's own database. Also the frozen v12
                    rollback copy: intact as of 21:23 UTC 2026-09-09
```

`wandur` was seeded by copying `campgrounds` (3), `campsites` (437), `comments` (16)
and the 2 passport-local users out of `storybooks`, `_id`s preserved so every
`author.id` and embedded comment reference still resolves. The Google OAuth user was
left behind — it belongs to NodeAppFromScratch. **Sessions were deliberately not
copied**: they were written under three different `SESSION_STORE_SECRET`s, and an
undecryptable session 500s every request rather than logging the user out. They
regenerate for free.

**Nothing was deleted.** Rolling back is one word in Render's `MONGO_URI`.

Cutover verified by write activity, not by counts: after the redeploy, `wandur`'s
newest session was 75 seconds old while `storybooks`' newest was an hour old and
frozen at the moment of the switch.

## What happened from 2026-10-02 to 2026-10-05

The follow-up to `audit-summary.md`'s critique. Twelve PRs merged, four issues filed.
Dates are GitHub's merge dates, in UTC.

| PR | Merged | What |
| --- | --- | --- |
| #58 | 10-02 | Docs moved into `docs/`; `audit-summary.md` added |
| #60 | 10-02 | Deleted `views/campgrounds/` and `views/campsites/campsites.ejs`. `public/favicon.svg` plus a `<link>` in all three `<head>` blocks |
| #61 | 10-02 | `connect-flash` → `middleware/flash.js` (16 lines, same `req.flash` call shape). Mounted after `session()` |
| #62 | 10-02 | Dependabot: mongoose 9.10.3, passport-local-mongoose 9.2.0 |
| #63 | 10-02 | Prettier 3.9.9 pinned; `npm run format` over 24 `.js` files; `format:check` in CI. `.prettierignore` keeps it to JS and YAML |
| #64 | 10-02 | `README.md` |
| #65 | 10-02 | Show route sends `params: {full: true}` and reads `MEDIA`, `LINK`, `RECAREA[0]` from one response. `nock` added; first test that renders a campsite page |
| #66 | 10-02 | `.git-blame-ignore-revs` names the format commit `f180ff6` |
| #67 | 10-03 | ESLint 10.11.0, `eslint.config.js`, `lint` in CI. Fixed the 22 findings of its first run |
| #72 | 10-05 | `checkAccountOwnership`: only the logged-in user can add or remove their own favorites |
| #73 | 10-05 | Google Maps loads through `importLibrary`. New vendored `public/js/gmapLoader.js` |

Also merged, 2026-10-05: #74 (the same guard on `GET /user/:id`) and #75 (docs).

Issues filed 2026-10-03, read from code and **not reproduced**: #68 (`connectDB` never
awaits `mongoose.connect`), #69 (favorite routes throw a `ReferenceError` from `orFail`),
#70 (comment create: dead branch, and an orphaned comment), #71 (campsite routes'
`catch` blocks never respond). #71 shares its root cause with #1 from 2021.

### What was learned, by PR

- **#61 — `connect-flash` gave every visitor a session.** It assigned
  `session.flash = {}` even on a read, and `app.js` reads on every request, so
  `saveUninitialized: false` never applied. Proven in CI before the swap: a plain
  `GET /login` came back with a 7-day `connect.sid` cookie. The replacement does not
  write on a read. The `util.isArray` deprecation warning is gone from the test output.
- **#63 — the format commit was checked by syntax tree, not by eye.** `git diff -w`
  still showed 396 changed lines, because quotes and semicolons moved. Each of the 24
  files was parsed before and after with Prettier's own babel parser and the trees
  compared with position data removed: 24 of 24 identical. The first comparison said
  14 differed; the cause was `__contentEnd`, a position marker Prettier's parser adds
  to statements that end in a semicolon.
- **#65 — what RIDB really returns.** Two requests for facility 233115 on 2026-10-02.
  Without `full=true`: `MEDIA` has 6 items, `LINK` and `RECAREA` are empty. With it:
  `MEDIA` 6, `LINK` 4, `RECAREA` 1. So the route's separate `/media` request had never
  been needed. `RECAREA[0]` is a summary (`RecAreaID`, `RecAreaName`, `ResourceLink`),
  not the full rec area. The fixture `tests/fixtures/ridb-facility-233115-full.json` is
  that response, stored as received.
- **#67 — ESLint's first run: 22 errors, two real bugs.** `for (fav of …)` in the show
  route had no declaration and leaked onto the global object (server code is not in
  strict mode). `console.log(err)` in comment creation named a variable that does not
  exist, in a branch `Comment.create()` never reaches.
- **#72 and #74 — found by rereading a handler to write an issue about it.** The
  favorite routes and the profile page took the user from the URL and checked only
  `isLoggedIn`. Both were shown failing in CI first, with tests that check the
  database rather than the response.
- **#73 — the word "legacy" was wrong.** Google does not deprecate the script-tag
  loader. The migration was a cleanup. Google's bootstrap loader is an inline script,
  which this CSP blocks, so it is a file, copied by script and compared byte for byte
  with Google's page. No CSP change was needed. It worked on the first deploy.

### The red-first pattern used four times (#61, #65, #72, #74)

1. Commit the tests alone. Mark the ones expected to fail with node:test's
   `{todo: '…'}`: a todo test runs and prints its failure, but does not fail the suite.
2. Open a **draft** PR so CI runs them against the old code. Read the log, not the
   colour.
3. Commit the fix and remove the `todo` marks. Push. Read the log again.

Don't push step 3 before step 2's run finishes: `ci.yml` cancels an in-progress run
when a new commit arrives, and the record of the failure is lost.

## What happened from 2026-09-22 to 2026-10-01

Thirteen PRs merged. Dates are GitHub's merge dates, in UTC.

| PR | Merged | What |
| --- | --- | --- |
| #42 | 09-22 | Dependabot: joi 17.13.8, mongoose 9.10.1 |
| #43 | 09-22 | `POST /register`: the `catch` handles only `UserExistsError` and `MissingUsernameError`; anything else goes to `next(err)`. `req.login` replaces `passport.authenticate` after registering. Was Next up #10 |
| #44 | 09-23 | `.prettierrc`, config only. Prettier is not a dependency and nothing was reformatted. Was Next up #11 |
| #45 | 09-23 | Removed debug `console.log`s from `app.js` and `routes/campsites.js` |
| #46 | 09-23 | `google.maps.Marker` → `AdvancedMarkerElement`. New env var `MAPS_MAP_ID`. Deleted the dead map code in `views/campgrounds/show.ejs` |
| #47 | 09-25 | Mapbox GL JS CDN pin v1.12.0 → v3.30.0. `public/js/map.js` now passes `accessToken` to the `Map` constructor |
| #48 | 09-25 | helmet 7.2.0 → 8.3.0 |
| #49 | 09-25 | joi 17.13.8 → 18.2.9 |
| #50 | 09-25 | ejs 3.1.10 → 6.0.1 |
| #51 | 09-25 | CSP: `data:` in `connect-src`. Also removed conflict markers from `.env.example` |
| #53 | 09-28 | Dependabot: mongoose 9.10.2, mongodb-memory-server 11.3.0, supertest 7.3.0 |
| #54 | 10-01 | CSP: `'wasm-unsafe-eval'` in `script-src` |
| #55 | 10-01 | Marker click: `addEventListener('gmp-click')` plus `gmpClickable: true` |

Not in the table: #52 (closed unmerged by Dependabot) and #56 (this docs pass, open).

### The Google Maps chain: #46, then #51, #54 and #55

One migration took four PRs. The last three were each found by the owner reading the
live console after a deploy. No test could have found them.

| Reported | Console said | Fix |
| --- | --- | --- |
| 09-23 | `connect-src` blocked `shared-label-worker.js` fetching a `data:` image | #51 |
| 09-28 | `script-src` blocked `webgl.js` and `shared-label-worker.js` compiling WebAssembly | #54 |
| 09-28 | `<gmp-advanced-marker>: Please use addEventListener with 'gmp-' events instead of addListener` | #55 |

- **Confirmed live (owner, 2026-10-01, after deploying #54):** no CSP errors, and the
  `webgl.js` "Script error." line is gone. The `addListener` warning was still there,
  as expected before #55.
- **Confirmed live (owner, 2026-10-01, after deploying #55):** everything works, with
  no console errors found. The owner then checked the marker: it works, with no errors
  or warnings. The keyboard path was not mentioned.
- **Inferred, not checked:** that adding the Map ID is what switched Google Maps to its
  vector renderer. The errors came from that renderer's scripts and started after #46.
  Nobody looked at the Map ID's settings in Google Cloud Console.
- **The policy is narrower than Google's own example**, which uses `'unsafe-eval'` and
  also lists `blob:` in `connect-src`. Neither was needed.

security-audit.md has the full write-up of what each CSP entry allows.

### Found while writing this doc, 2026-10-01

- **`npm audit` reports 1 moderate.** `ip-address` 10.5.0, via `express-rate-limit`.
  Nobody noticed for two days because CI stayed green: the gate is
  `--audit-level=high`. Found by reading CI's log for the audit step, which this doc's
  own command list does not do.
- **The test count was 28, not 27**, in every place the docs gave a number.

## What happened on 2026-09-17

Mongoose 7.8.12 → 9.10.0 and passport-local-mongoose 8 → 9.1.0, merged as #41.

| Commit | What |
| --- | --- |
| `60a177c` | The bump. `models/user.js` now reads `const { default: passportLocalMongoose } = require(...)` |
| `c14294f` | `POST /register` awaits `User.register`. Also reformats `routes/index.js` (see Next up #11) |

**Skipping 8.x worked as planned.** `npm ls` shows one `mongodb@7.6.0` and one
`bson@7.3.2`, shared by mongoose and connect-mongo. Mongoose 7's private
`mongodb@5.9.2`/`bson@5.5.1` are gone.

### What broke, and how it was found

- **`User.register` lost its callback form.** passport-local-mongoose 9 declares it
  `async function (user, password)` (`node_modules/passport-local-mongoose/dist/index.js:186`).
  The route passed a third argument, a callback, which JavaScript silently ignores.
  Nothing responded, so the tests saw the registration redirect as `undefined`. Found by
  reading the installed source, not the changelog. The other call sites —
  `User.authenticate()`, `serializeUser()`, `deserializeUser()` in `app.js` — are
  still plain factory functions and were unaffected.
- **The branch was cut from `cdcf19e` (#38's merge), not `origin/main`.** That missed
  #39, so `routes/comments.js` had `findByIdAndRemove` again — a method Mongoose 8
  removed. `git status` could not show it: with no upstream set there is no
  ahead/behind. Fixed by rebasing onto `origin/main` before the PR.
- **`save-exact=true` in `~/.npmrc` stripped the carets** from both new versions, as it
  did to express in #35. **The owner removed `save-exact` from `~/.npmrc`** after this.
  The two carets were restored before merging.

### The `try` in `POST /register` is narrow on purpose

It surrounds only the `User.register` call, not the `passport.authenticate` block after
it. A `catch` around both could run `res.render` after `res.redirect` has already sent
a response — the `ERR_HTTP_HEADERS_SENT` case the comment in `app.js`'s error handler
describes. Error behavior did not change: any failure still re-renders the form with
`err.message`, as the callback did.

**Changed by #43 (2026-09-22).** The `try` is still narrow, but the `catch` now
re-renders the form only for `UserExistsError` and `MissingUsernameError` and passes
anything else to `next(err)`. The block after it is `req.login`, not
`passport.authenticate`.

## What happened on 2026-09-15 and 2026-09-16

Express 5, in three PRs. Every code change landed while production still ran Express 4;
the last PR was the version bump alone.

| PR | What | Verified |
| --- | --- | --- |
| #32 | `registerLimiter` window 60 → 15 min | `RateLimit-Policy: 5;w=900`; 13 passing |
| #33 | Express 5 prep: deleted dead routes and middleware, `middleware/sanitize.js`, path-less 404 catch-all, `utils/safeBack.js`, `Referrer-Policy: same-origin` | 23 passing; a Playwright browser landed back on the comment form after a rejected comment |
| #34 | The redirect loop #33 made reachable, plus three bugs found next to it | 27 passing (owner, locally); CI `35036510109` |
| #35 | `express` 5.2.1, `qs` override removed. No PR description | 27 passing (owner, locally); CI `35041627528`, `main` `35041668823` |

### How the loop was found

The owner merged #33 and reported a terminal warning:
`express deprecated res.location("back")` at `middleware/index.js:106`. **It was not a
bug in #33.** The running server was still on pre-#33 code (local `main` at `89a1bf1`).
After pulling, the warning was gone.

Reviewing #33's description against the merged code turned up the real problem.
helmet's default `Referrer-Policy` is `no-referrer`, so every "back" redirect had quietly
gone to `/` since PR #5. #33's `same-origin` made them work, and one of them,
`checkCommentOwnership`'s logged-out branch, could now point at the page that sent it. A
browser keeps the original `Referer` when it follows a redirect, so a logged-out edit page
redirects to itself forever. Two server hops were reproduced with supertest against merged
`main` in a scratch worktree. The browser loop itself is inferred.

The owner first asked for the fix in the version-bump PR, then reversed that to keep the
bump alone. The fix became #34.

### #34's four commits

| Commit | What |
| --- | --- |
| `b53f204` | `safeBack` falls back when a GET's referrer path equals `req.originalUrl`. Guards every call site |
| `7e399ca` | `checkCommentOwnership` sends a logged-out visitor to `/login`. `isLoggedIn` and it store `returnTo` for GET only, so logging in after a blocked POST lands on `/campsites`, not on a URL no GET route answers |
| `2a15926` | `validateComment` reads `req.body?.comment`. On Express 5 a bodyless POST would otherwise be a 500 |
| `bb6c4ee` | `routes/comments.js`: `updateComment` was an undeclared global |

### #35's compatibility checks, by reading, before the bump

- Express 5.2.1 was published 2025-12-01, well clear of `min-release-age=7`.
- Without the override, `qs` still resolves to 6.16.0 and `npm audit` is 0.
- The default `query parser` is now `simple` (`node_modules/express/lib/application.js:97`),
  which uses `node:querystring`. No form or link builds bracketed query strings. #35 kept
  the default; `app.set('query parser', 'extended')` would restore Express 4's behaviour.
- `method-override` parses the URL itself and never assigns `req.query`.
- No `res.sendfile`, `app.del`, `req.param()`, `res.send(status)`; route paths are plain
  `:param`.
- A bodyless `POST /register` or `/login` is safe on Express 5: `userSchema` is
  `.required()`, and `passport-local`'s `lookup` returns `null` for an undefined body.
  Checked by reading only.

`npm install express@^5.2.1` wrote `"express": "5.2.1"`, because `~/.npmrc` sets
`save-exact=true`. The caret was restored by hand to match the rest of `package.json`.

### Also recorded this session

- **Map API keys are URL-restricted, and `localhost` is not allowed.** Maps render in
  production and fail locally with a referrer error. Expected, not a bug. Production
  worked under helmet's default `no-referrer`, which sends Google no `Referer`, and
  `same-origin` sends none either. So the key check does not rely on the `Referer` header
  alone. How Google does check it is not verified.
- **Owner's working rules:** docs are edited only with approval, normally after a PR
  merges; ask before running any test or reproduction; reading code and CI needs no
  permission.

## What happened later on 2026-09-14

- **#29 merged** (20:03 UTC, docs only). The owner pulled and started deploying `8120746`.
- **Security updates were found already on** — see the table. Phase 3 is complete.
- **Deleted `refactor/export-app`** (remote and local, was `27f3e4f`) and local
  `docs/reconcile-prs-27-28` (was `4134922`), with the owner's OK. Guarded: re-fetched,
  `git cherry` still `-`, local tip equal to remote tip.
- **PR #30 merged** (`59fefeb`) — the mongod cache now saves; timings and run IDs under
  Next up #2. The mechanism is confirmed from the installed source, not inferred — see
  the mongod trap under Node / modules.
- **The owner deployed, checked live (good), deleted local `fix/ci-mongod-cache`, and set
  Render's auto-deploy to "After CI Checks Pass".**
- **PR #31 opened** — security-audit.md reconciled with all of the above.
- **PR #32 opened** — `registerLimiter` window 60 → 15 minutes, the owner's choice over
  keeping 60. Verified by the `RateLimit-Policy` header on a test `POST /register`.
- **The owner turned Render auto-deploy off**, then started Phase 4 with Express 5.

## What happened on 2026-09-11 and 2026-09-13

Three PRs merged, one deploy, one live bug found and fixed.

| PR | What | Note |
| --- | --- | --- |
| #26 | Docs: SECURITY-FINDINGS reconciled with Phase 3 step 5 | — |
| #27 | `stop()` closed the session store mid-TTL-index-build → `MongoExpiredSessionError` | Latent: 20/20 failures for any test file that loads the app and sends no request. Pinned by `tests/teardown.test.js` |
| #28 | CSP was blocking form validation on `/login`, `/register` and the comment form | Found on the live site after the 2026-09-11 deploy. Pinned by `tests/inlineScripts.test.js` |

**Deploy 2026-09-11:** `35bfd13` → `0535d79`. Seven PRs, but the only executable change
was #21's `require.main` guard. Both entry paths were checked locally before it shipped:
`node app.js` exits 1, `node server.js` binds.

**2026-09-14:** #25 merged (`2c82364`: `joi` 17.13.7, `passport` 0.7.0; CI green on
`main`), and the owner deployed and checked the live site — works. Which commit went live
is not recorded. It made no difference: `59fefeb`, `8120746` and `2c82364` are identical
at runtime (#29 is docs, #30 is CI and `package.json` `config`).

### #27 — the teardown race

connect-mongo starts `createIndex({expires: 1})` the moment its client connects — not
"lazily on first use", as two comments claimed — and `close()` waits on `clientP`, not
`collectionP`. Closing mid-build rejects with `MongoExpiredSessionError`. Deterministic,
not flaky: both callbacks hang off the same promise, index build first.
`rateLimit.test.js` never hit it because its requests write sessions, and every store
operation awaits `collectionP`. Fix: `await store.collectionP.catch(() => {})` before
`close()`.

### #28 — worse than the finding said

The 2026-09-09 finding named one page and one fix. In reality:

- **Three pages**, not one.
- **Dead twice** on login and register: the snippet queried `.needs-validation`; the forms
  were `.validated-form`.
- **The recorded fix alone would have shipped a regression.** Moved to a file, the script
  ran — and blocked empty submits on login and register with *nothing on screen*, because
  Bootstrap's `was-validated` styles only reach `.form-control` inputs. Caught only in a
  browser. `form.reportValidity()` closes it.

## What happened on 2026-09-10

Four PRs, three repo settings, one ruleset. Phase 3 step 5 landed.

| PR | What | Note |
| --- | --- | --- |
| #23 | The database guard **failed open** wherever `.env` was absent | Found by CI's first run. Not findable locally |
| #22 | CI: `npm ci` → `npm test` → `npm audit --audit-level=high` | Merged while its own PR check was still the red pre-#23 run; `main`'s run after merge was green. The ruleset now prevents this |
| #21 | `node app.js` exits 1 with a message instead of hanging | Re-landed commit `27f3e4f`, orphaned on `refactor/export-app` |
| #24 | `.github/dependabot.yml` — npm + github-actions | Dependabot opened #25 within minutes |

Settings: `deleteBranchOnMerge` **on** (was off — that's how branches piled up),
Dependabot alerts **on**, ruleset *Protect Main* **active**.

Branches: deleted 4 merged remote branches and 3 merged local ones. `originalYelpCamp`
kept deliberately (owner's call). `refactor/export-app` is now safe to delete — see
Next up.

### How `27f3e4f` got orphaned

```text
00:01:52Z  b51d086  pushed to refactor/export-app
00:06:37Z  PR #17 MERGED -> 62c9fb3 (contains b51d086 only)
00:11:23Z  27f3e4f  committed onto refactor/export-app — 5 minutes AFTER the merge
```

GitHub never reopens a merged PR, and with `deleteBranchOnMerge` off the branch stayed
alive and writable. `git status` said "up to date with origin" and was right: the
commit was pushed, just not reachable from `main`. Found with
`git branch -r --no-merged origin/main`.

### The guard bug (#23)

`assertNotTheEnvFileDatabase` held two checks with different preconditions:

```js
if (!fs.existsSync(envPath)) return        // ← early return
...
if (uri.startsWith('mongodb+srv://') || uri.includes('@')) fail(...)  // ← unreachable
```

Comparing against `.env` needs `.env`. Rejecting a remote or credentialed URI needs
nothing — an in-memory mongod is always `mongodb://127.0.0.1:<port>/…` with no user.
CI has no `.env` (gitignored), so the guard accepted an Atlas URI there. Split into
`assertNoRemoteHostOrCredentials`, which runs first and unconditionally.

## The test suite — what each test pins

`node:test`, `supertest`, `mongodb-memory-server`. Run with `npm test`. It needs no
`.env` and no network after the first run. **Its indifference to `.env` is a feature** —
if it ever starts caring, the guard has been bypassed.

**The guard is the load-bearing part.** `app.js` calls `require('dotenv').config()`,
and dotenv fills any variable that is not already set — so forgetting to set
`MONGO_URI` before requiring the app silently loads `.env`, which points at live Atlas.
[tests/helpers/assertEphemeralDb.js](../tests/helpers/assertEphemeralDb.js) checks the
**live mongoose connection**, not the env var: loopback host, the exact port
`MongoMemoryServer` allocated, and the database name.

| Test | Pins |
| --- | --- |
| Atlas URI refused outright | the guard, through the `.env`-reading wrapper |
| **remote URI refused through the unconditional check alone** | **the #23 fix — behaves the same with or without `.env`** |
| the URI `.env` actually contains is refused | the guard, against the real file (skips if no `.env`) |
| unregistered server refused | the guard's fail-closed default |
| real connection on the wrong port refused | env-said-one-thing-connection-did-another |
| wrong database name on the *right* server refused | layered checks catching what others miss |
| 11th `POST /login` is 429, rendering the login view | the rate limiter |
| `resetRateLimiters()` clears the counter | the explicit `MemoryStore` |
| `RateLimit-*` headers report the budget | `standardHeaders`, the thing that made the trust-proxy bug debuggable |
| `stop()` tears down an app that never served a request | #27 — `stop()` awaits the TTL index build. A regression fails the **file**, not the test: node:test blames the `before` hook |
| `/login`, `/register`, comment form ship no inline `<script>` | #28 — and each loads `validateForms.js`. Its setup registers a user and loads an authenticated route |
| `sanitize.test.js`: operator and dotted keys stripped from the body, nested fields kept | #33 — `middleware/sanitize.js` |
| `sanitize.test.js`: the same from the query string, read after the middleware | #33 — survives Express 5's re-parsing `req.query` getter |
| `safeBack.test.js`: a same-site referrer comes back as its path and query string | #33 |
| `safeBack.test.js`: no referrer, another site, `//evil.example`, a non-URL → `/` | #33 — four tests |
| `safeBack.test.js`: a GET referred by its own URL → `/` | #34 — the loop guard |
| `redirects.test.js`: a rejected comment returns to a same-site referrer | #33 — through the real app |
| `redirects.test.js`: a rejected comment from another site → `/` | #33 |
| `redirects.test.js`: pages send `Referrer-Policy: same-origin` | #33 — without it the browser sends no `Referer` and every "back" goes to `/` |
| `redirects.test.js`: the edit page sends a logged-out visitor to `/login` | #34 |
| `redirects.test.js`: logging in after a blocked POST lands on `/campsites` | #34 — also the suite's first test of the **`POST /login` success path** |
| `redirects.test.js`: a comment POST with no form body is a 302, not a 500 | #34 — Express 5's `undefined` `req.body` |
| `favicon.test.js`: `/favicon.svg` is served as `image/svg+xml` | #60 |
| `favicon.test.js`: `/`, `/login` and the comment form each link the favicon | #60 — one page per `<head>` block: `landing.ejs`, `header.ejs`, `headerBack.ejs` |
| `flash.test.js`: a failed login shows its message on the next page, and only once | #61 — passport's `failureFlash` calls `req.flash` by name |
| `flash.test.js`: a rejected registration shows its validation message | #61 — `validateUser` flashes an **array** |
| `flash.test.js`: a visitor who is not logged in gets no session cookie | #61 — a flash read must not write to the session |
| `campsiteShow.test.js`: the page shows the name, six photos, four links, the parent area | #65 — one `nock` mock, and unmocked requests are refused, so it also proves **one** RIDB request |
| `campsiteShow.test.js`: a facility with no parent rec area still gets a page | #65 — the real record with its parent removed, not a captured response |
| `campsiteShow.test.js`: the map loads from files, with no inline script | #73 — loader before `gmap.js`, `data-maps-key` present, no script tag for the API |
| `favorites.test.js`: a user can add to their own favorites | #72 |
| `favorites.test.js`: a user cannot add to, or remove from, another user's favorites | #72 — two tests; each checks the database, not the redirect |
| `favorites.test.js`: a user can open their own profile, not another user's | #74 — two tests |

**Not covered:** a valid comment saving or editing; `checkCommentOwnership` rejecting a
user who does not own the comment; search and the index page (`nock` could mock RIDB
for both now); register error paths; CSP headers; cookie flags; any browser code.
`campsiteShow.test.js` gives each test a 10-second timeout, because the route's `catch`
block sends no response (#71) and an error there would otherwise hang CI. **Never checked:** that #34's four new tests
fail without their fixes.

## Next up

1. **Owner confirmed the live checks pass** ("works well in my live tests", 2026-09-16,
   after #36). Which of the six specific checks below were covered is not recorded —
   asked, not yet answered. security-audit.md's three checkboxes for this
   (Render's `Host` header, the redirect loop in a real browser, search with two
   activities) are still unticked pending that answer.

   | Check | Expected | If it fails, suspect |
   | --- | --- | --- |
   | Post a comment under 10 characters | Back on the form, with the error | Render rewrites `Host`, so `safeBack` treats the site as foreign (#33) |
   | Open an edit page, log out in another tab, submit the edit | `/login` | The loop fix (#34) |
   | Log in, post a valid comment | Comment appears | Express 5 (#35) |
   | Search with two activities selected | Filtered by both | The `simple` query parser (#35) |
   | Register, then log out | Works | #32 / Express 5 |
   | Render logs after all of the above | No `deprecated` warnings, no errors | A removed Express 4 API still in use |

2. ~~Push `docs/reconcile-prs-32-35`~~ **Done — merged as #36** (2026-09-16 19:23 UTC).
3. ~~Delete six merged local branches~~ **Already done** — this checkout only had `main`
   locally when checked (2026-09-16); nothing to delete.
4. ~~Small follow-ups~~ **Done — merged as #37** (2026-09-16 21:02 UTC).
   - Corrected `utils/safeBack.js`'s and `tests/safeBack.test.js`'s wording — they
     called Express 4's `'back'` an open redirect; security-audit.md's #34 writeup
     says why that overstated it.
   - Deleted `utils/catchAsync.js` and unwrapped all 10 handlers that used it.
     Express 5 auto-forwards rejected promises, so the wrapper did nothing the
     framework doesn't already do.

5. ~~Phase 4 mongoose prep~~ **Done — merged as #38 and #39** (2026-09-16 21:10 UTC, 2026-09-17):
   - **PR #38**: replaced the one call to `findByIdAndRemove()` (removed in
     Mongoose 8) with `findByIdAndDelete()`, added `tests/comments.test.js` (comment
     deletion was previously untested), and recorded a full breaking-change scan in
     security-audit.md's new Mongoose subsection.
   - **Decided: skip 8.x, go straight to 9.x.** Mongoose 7 pins its own
     `mongodb@5.9.2`/`bson@5.5.1`, separate from the `mongodb@7.6.0`/`bson@7.3.2`
     already hoisted for connect-mongo and mongodb-memory-server. 8.x would pin
     `mongodb@~6.20.0` — a third driver version, temporarily. 9.x pins `mongodb@~7.0`,
     which dedupes with what the session store already runs. Full rationale and the
     usage-vs-breaking-change table are in security-audit.md.
   - **PR #39**: restored `findByIdAndDelete` lost in a merge conflict during the
     rebase of PR #38 into main.

6. ~~Phase 4, mongoose 7.8.12 → 9.x~~ **Done — merged as #41** (2026-09-18). Two
   commits: the bump (`60a177c`), then `c14294f`, the one call site it broke. Details
   under "What happened on 2026-09-17".

7. ~~Deploy #36–#41, then run the live checks in #1.~~ **Deployed.** On 2026-09-23 the
   owner deployed #46, which carried everything before it, and has deployed twice since.
   "Live site works great" (2026-09-28). The two checks this item added — register a
   new user, and log in with an *existing* account — are **not recorded as run**.

8. ~~#42 (Dependabot)~~ **Merged 2026-09-22.** joi 17.13.8, mongoose 9.10.1.

9. ~~Delete four merged local branches~~ **Done** — none of the four is in this checkout
   any more (2026-10-01). Six newer ones have taken their place; see #15.

10. ~~Follow-ups from #41~~ **Done — merged as #43** (2026-09-22). Both changes landed
    as described. No test was added for either error path.

11. ~~A `.prettierrc`~~ **Done — merged as #44** (2026-09-23), config only. Prettier is
    not installed and nothing was reformatted, so formatting is still mixed.
    Reformatting the repo is its own PR, not started.

12. ~~Merge #56 and #57~~ **Both merged 2026-10-01.** Local `main` is fast-forwarded.

13. ~~Check #55 on the live site~~ **Done by the owner, 2026-10-01:** deployed, and "I
    checked the marker and they worked, without errors or warnings". The Tab-then-Enter
    path was not mentioned.

14. ~~Patch `ip-address`~~ **Merged as #57 (2026-10-01).** `package-lock.json` only,
    10.5.0 → 10.7.2. CI on `main`: 28 passing, `found 0 vulnerabilities` (run
    `36913820267`). The owner ran `npm ci` locally. The box in security-audit.md is
    ticked in #58. **Left: deploy it.** Production runs 10.5.0 until then.
    - ~~Open question: should the CI gate be `--audit-level=moderate`?~~ **Answered:
      keep `high`.** See Decisions below.

15. ~~Delete eight merged local branches~~ **Those eight are gone** from this checkout
    (2026-10-05). Newer merged ones have taken their place: `chore/blame-ignore-format`,
    `chore/eslint`, `fix/favorites-owner-check`, `fix/show-route-full-facility`,
    `refactor/maps-dynamic-import`. Same check as before: `git fetch --prune`, confirm
    `[gone]` in `git branch -vv`, then `git cherry origin/main <branch>`.

16. ~~Optional: the legacy Google Maps loader~~ **Done — merged as #73** (2026-10-05)
    and checked live by the owner. "Legacy" was the wrong word: Google does not
    deprecate the script tag.

17. ~~Merge #58~~ **Merged 2026-10-02.**

18. ~~Pick from `audit-summary.md`~~ **Mostly done, #60–#74.** Critiques 5, 6 and 8 are
    closed; 3 is partly closed. Each critique in `audit-summary.md` now ends with a
    "Since" line. Not done: the dev Maps key, the Playwright smoke script, and separate
    secrets for v12 and v13.

19. ~~Finish #74~~ **Done 2026-10-05.** The test-only commit ran on its third attempt,
    after two that GitHub never gave a runner: 42 pass, the cross-user test failing as
    `todo`. The fix `5399a3c` is pushed: 43 pass. The PR is ready, with two live checks
    for the owner.

20. ~~Merge #74, then #75~~ **Both merged 2026-10-05**, in that order, and the owner
    reported #74's two live checks and #73's last two boxes the same day. All ticked.

21. ~~npm to pnpm~~ **Deferred by the owner, 2026-10-05**: "defer pnpm switch, use npm
    for now". Don't re-propose it. If it comes back: check Dependabot's supported pnpm
    versions first (GitHub listed 7 to 10 on 2026-10-01; this Mac has 12.4.2), and
    remember pnpm reads only auth and registry from `~/.npmrc`.

22. **Issues #68–#71.** Reviewed against `main` on 2026-10-05: none is fixed. Each says
    what to fix. #69 warns against the obvious fix. #71 now carries the GeoJSON case
    from #1, which was closed as its duplicate. Smallest first: #71 and #69 are a few
    lines each and both can be tested with what the suite already has.

23. **Merge #76** (the unused dependencies), then deploy and check Render's log for
    `Cannot find module`.

### Decisions already made — don't re-propose

- **The mongod cache in `ci.yml` stays** (#30), although it measured break-even: download
  ~3–4 s, restore 3 s, save 4 s. The owner kept it to learn cache strategy. The trade-off
  is in the step's comment (`767e5e5`).
- **`registerLimiter` is 5 per 15 minutes** (#32), chosen over keeping 60 minutes.
- **Render auto-deploy is off** (2026-09-14). Deploys are manual.
- **Express 5's `simple` query parser is kept** (#35). `app.set('query parser',
  'extended')` would restore Express 4's parsing if something needs it.
- **The Express 5 migration was split** into prep (#33), fix (#34) and bump (#35), so
  that code changes were tested on the version production ran.
- **The CI audit gate stays at `--audit-level=high`** (owner, 2026-10-01), decided
  after a moderate `ip-address` advisory passed unnoticed for two days. `moderate`
  would turn unrelated PRs red until a patch lands. The accepted cost: a moderate shows
  only in the CI log and in Dependabot's alert list.
- **The project stays on npm** (owner, 2026-10-05). The pnpm move is deferred.
- **The CI runner is not pinned** (owner, 2026-10-05: "dont pin ubuntu"). `ubuntu-latest`
  moves to Ubuntu 26 from 2026-10-19. mongodb-memory-server 11.3.0 falls back to the
  Ubuntu 24.04 MongoDB build for a release it does not know; whether that binary runs
  on 26 is unverified. A red CI with a `mongod` error around that date starts here.
- **No development Maps key for now** (owner, 2026-10-05). Map changes are verified
  on the live site. #73 went out that way and needed no follow-up.
- **`showParams` was fixed, not removed** (owner, 2026-10-01), against the first
  recommendation. It was the better call: one RIDB request where there were four.
- **The Maps loader was migrated** (owner, 2026-10-01), also against the first
  recommendation, knowing Google does not deprecate the script tag.
- **Prettier covers JavaScript and YAML only.** `.prettierignore` gives the reason for
  each exclusion. `package.json` is excluded on purpose: npm writes it.
- **Lint and format checks are steps in the `test` job, not jobs of their own**,
  because the ruleset requires the check named `test`.
- **The favicon is an SVG** (owner, 2026-10-01). Safari before 26 still requests
  `/favicon.ico` and gets a 404. The tent is a placeholder the owner may replace.
- **Profile pages are private** (owner, 2026-10-05): #74.
- **Security bugs are not filed as public issues before the fix.** The favorites bug
  went straight to a PR (#72).
- **Docs live in `docs/`, with lowercase kebab-case names** (owner asked for the folder
  and for `security-audit`, 2026-10-01; the lowercase for the other files was Claude's
  choice and is in #58's description for the owner to veto).

## Unproven / open

- **#57 in production.** Not checked on its own. Every deploy since 2026-10-02
  includes it.
- **The nested `MEDIA` list may be capped.** `/facilities/{id}/media` is paginated; the
  list inside the full record has no such parameters. Only facility 233115 (6 photos)
  was checked, and `/media` itself was not requested. A facility with many photos
  might show a different count than before #65.
- **`MAPS_MAP_ID` with a second key.** Said to the owner as "should work with a key
  from the same project". Never tried.
- **The Prettier extension and `.prettierignore` when VS Code is opened at
  `JordansWDbootcamp/`.** The extension's default is a relative `.prettierignore`.
  Whether it finds the one inside `v12/` was not verified. Test: save
  `docs/audit-summary.md` unedited and run `git status`. Format-on-save covers
  Markdown, so a miss would reformat the docs' tables.
- **Whether #61, #65, #72 and #73 each went out as its own deploy.** They merged one at
  a time and each was checked before the next opened. The deploys are not recorded.
- **None of the client-side map code has a test.** `public/js/gmap.js` and
  `public/js/map.js` run only in a browser, and the keys do not allow `localhost`. A
  green CI run says nothing about either map.
- **What the per-PR test plans actually covered.** #46–#50 each list manual checks
  (comment validation on joi 18, every live view on ejs 6, the `Referrer-Policy` header
  on helmet 8, the Mapbox map on v3). The owner's report is "live site works great".
  Which boxes were exercised is not recorded.
- **Mapbox billing.** #47's description says Mapbox GL JS v2 and later are under
  Mapbox's terms of service, and that map loads count against the account. Whether the
  account's plan covers that was left to the owner and is not recorded.
- **`blob:` in `connect-src`.** Google's documented policy lists it and this app's does
  not. No violation has been reported. If one appears, that is the entry to add.
- **Whether `ip-address`'s advisories are exploitable here.** Partly triaged.
  `express-rate-limit`'s `ipKeyGenerator` passes `req.ip` to the `Address6` parser and
  calls `isInSubnet()`, but only when `node:net`'s `isIPv6()` accepts the string. Two of
  the four advisories name those functions. How much of `req.ip` a client controls
  behind Render and Cloudflare was not worked out. #57 is merged, so the question
  matters only until it is deployed.
- **Mongoose 9 against production data.** Deployed since 2026-09-23 and the owner
  reports the site works. The two specific checks — register a new user, log in with
  an account created before Mongoose 9 — are not recorded as run.
- **`min-release-age=7` and `npm ci`.** Whether `npm ci` enforces the age gate or skips
  it because it installs straight from the lockfile was **not checked**. #42, which
  raised the question, merged 2026-09-22 without answering it.
- **Error cases in `POST /register` are untested.** The suite exercises registration
  that succeeds. A duplicate username (`UserExistsError`) re-rendering the form is
  inferred from the code, not run. Since #43 there is a second untested path: any other
  error going to `next(err)`.
- **A restored cache can hide a regression of #30.** The postinstall checks
  `~/.cache/mongodb-binaries` before downloading, so while a restored cache holds the
  right binary, deleting the `config` block changes nothing visible — no download, no
  warning. The `ci.yml` comment names the dependency instead of a symptom for that reason.
- **Render's `Host` header.** `safeBack` compares the referrer's host with
  `req.get('host')`. If Render rewrites `Host`, every "back" redirect quietly goes to `/`,
  which is safe but broken. Only the live check (Next up #1) can show it.
- **The redirect loop in a real browser.** Only the two server hops were reproduced;
  supertest does not carry `Referer` through a redirect. The loop, and the fix, are
  inferred for a browser.
- **#34's tests were never run red.** They were written from the reproduction, but nobody
  checked that each fails without its fix.
- **A bodyless `POST /register` or `/login` on Express 5** was checked by reading
  (`userSchema` is `.required()`; `passport-local` tolerates an undefined body), not by
  running.
- **Render's spin-down and `loginLimiter`.** #32 fixed `registerLimiter`, deployed
  2026-09-16. `loginLimiter` is unaffected only because its window happens to equal the
  15-minute spin-down; widening it past 15 minutes would reopen this.
- **The rate-limit test failed once in 49 local runs** — 302 instead of 429 on the 11th
  request. Not reproduced in the other 48, including 12 under full CPU load. Key
  stability checked: `RateLimit-Remaining` decrements 9→0 monotonically. If it recurs,
  capture that header sequence first.
- **Reading a pre-existing production session under the new driver was never
  exercised live.** `mongodb` 6→7 / `bson` 6→7 cross-version reads are proven against
  an in-memory mongod, and the post-deploy login proved the new stack against real
  Atlas — but with a *fresh* session. Low-risk, not observed.
- **`storybooks` still holds 213 stale v12 sessions and a full copy of the v12 data.**
  Deliberately kept as the rollback path. Cleaning it up is destructive and belongs to
  a human.
- **Secret reuse across projects.** v12's `SESSION_SECRET` and v13's `SECRET` are the
  same value, and all three apps share one Atlas user. Not an exposure — but one leak
  would be three compromises. Tracked in security-audit.md.
- **v13's `.env` sets `PORT=3000`**, which collides with the unrelated Next.js project
  on this machine.

## When a `sessions` clear IS and IS NOT needed

The rule: **only when the stored bytes become unreadable.**

| Change | Clear needed? |
| --- | --- |
| `SESSION_STORE_SECRET` rotated | **yes** |
| crypto library or its version changed | **yes** |
| serialization format changed | **yes** |
| cookie flags (`secure`, `sameSite`, `maxAge`) | no |
| middleware order, routes, templates | no |
| **pointing at a different database** | no — sessions are simply absent, which reads as *logged out* |

Verified 2026-09-05: a cookie issued by pre-change code works against post-change code
when only cookie flags moved. `Secure` restricts sending over *HTTP*; a non-Secure cookie
is still sent over HTTPS, so live logins survive.

**When a clear IS needed, order matters.** A cookie whose session document cannot be
decrypted makes **every request 500** — the user cannot even reach a page to log out, and
is stuck until the cookie expires (7 days). So: deploy first, then clear immediately.
Clearing before deploy just logs people out early; not clearing traps everyone.

**Worth building:** treat an undecryptable session as *no session* rather than an error,
so a future rotation degrades to a logout instead of an outage.

## Traps that already cost time — don't repeat them

### Infrastructure

- **`trust proxy: n` is a positional index, not a count of trustworthy machines.** It
  walks `n` entries back from the right of `X-Forwarded-For`. "Trust one proxy" and
  `n = 1` coincide only when there is exactly one proxy. This app has three hops. Cost
  most of a session. Everything downstream of `req.ip` inherits the error silently:
  rate limiting, IP logging, geolocation, allowlists. **Re-measure after any Render or
  Cloudflare change** — neither express-rate-limit validation fires on a value that is
  merely too low.
- **`trust proxy: true` is spoofable** — it takes the *leftmost* entry, which is
  client-supplied. Counting from the right is safe because Cloudflare inserts the true
  address at a fixed position.
- **Render is not serverless.** One long-lived process serves every request while the
  instance is awake, which is why the in-memory rate-limit store works at all. But the
  free instance **spins down after 15 minutes idle**, and that wipes every in-memory
  counter. Any limiter window longer than 15 minutes is effectively capped at the idle
  gap.
- **Don't rate-limit-test within minutes of a deploy.** Render overlaps old and new
  instances, which manufactures extra counters and looks exactly like a bug.
- **The dev server runs on port 3333**, from `.env`. Port 3000 is a *different* Next.js
  project. Use `PORT=3334 npm start` to test alongside.
- **A blank map on localhost is expected.** The map API keys are URL-restricted and
  `localhost` is not allowed. Check maps in production, not in local preview.
- **A deprecation warning in the terminal may come from old code.** The
  `res.location("back")` warning on 2026-09-15 came from a server still running pre-#33
  code. Check which commit the running server has before debugging the warning.

### Express 5 / HTTP

- **helmet's default `Referrer-Policy` is `no-referrer`.** Any code that reads `Referer`
  gets nothing from a browser and falls back without an error. That hid broken "back"
  redirects from PR #5 until #33. The app now sends `same-origin`.
- **A browser keeps the original `Referer` when it follows a redirect.** So a GET that
  redirects to its own referrer arrives again unchanged, forever. `safeBack` guards this,
  but any new referrer-based redirect needs the same thought.
- **supertest does not carry `Referer` through a redirect.** A redirect-loop test that
  follows redirects will pass even when a browser would loop. Test each hop with an
  explicit `Referer` instead.
- **`req.query` is a getter on Express 5 and re-parses on every read.** Changing it in
  place is lost on the next read, and assigning it throws. `middleware/sanitize.js`
  replaces it with `Object.defineProperty`.
- **Express 5's default query parser is `simple` (`node:querystring`).** `?a[b]=1` arrives
  as the key `a[b]`, not a nested object. Form bodies still go through `qs`, because
  `express.urlencoded({extended: true})` is explicit.
- **`req.body` is `undefined`, not `{}`, when nothing parsed a body.** Read it with `?.`
  or validate it with a `.required()` schema first.

### Browser / CSP / Google Maps

- **One CSP directive does not cover another.** `img-src` had `data:` and
  `fetch('data:…')` was still blocked, because `fetch()` is checked against
  `connect-src`. Read the directive name in the console error; it says which list to
  change.
- **WebAssembly needs `'wasm-unsafe-eval'` in `script-src`.** The console error names
  `'unsafe-eval'`, and Google's example policy uses it. Do not copy that: it also
  re-enables `eval()` and `Function()`, and it overrides `'wasm-unsafe-eval'` if both
  are present.
- **helmet's config is the only place the CSP lives** (`app.js`). Advice to add a
  `<meta http-equiv="Content-Security-Policy">` tag does not apply here; a second
  policy can only tighten the header, never loosen it.
- **A third-party script can need a wider policy with no change to this repo's
  scripts.** Before merging anything that changes how a vendor library loads or
  renders, compare `app.js`'s directives with the vendor's documented CSP. Doing that
  before #46 would have shown #51 and #54 in one pass.
- **`gmp-click` needs `gmpClickable: true`.** On `AdvancedMarkerElement` the option
  defaults to `false`. Swapping `addListener('click')` for
  `addEventListener('gmp-click')` without it silences the deprecation warning and
  leaves a marker that does nothing when clicked, with no error.
- **`~#!#~0~#!#~Script error.~#!#~` in the console is a scrubbed cross-origin error.**
  The browser hides the real message. On 2026-09-28 it appeared next to the
  WebAssembly failure, from `webgl.js`, and it went away with #54.

### Node / modules

- **`dotenv` resolves `.env` against the current working directory, not the module**,
  and never overwrites a variable that is already set. Both halves matter: the first
  makes requiring `app.js` from elsewhere fail at the `MongoStore` constructor; the
  second is the entire reason the test harness can redirect the database safely.
- **The session store holds the event loop open.** `new MongoStore({mongoUrl})` opens a
  TCP socket and a heartbeat timer at construction, so a process that requires `app.js`
  never exits on its own. Measured: without `store.close()` a script hangs (exit 124
  under `timeout`); with it, exit 0. `app.set('sessionStore', ...)` exists so teardown
  can close it, and #21 makes `node app.js` exit 1 instead of hanging.
- **connect-mongo builds its TTL index on connect, and `close()` does not wait for it**
  (found 2026-09-11, #27). Await `store.collectionP` before `close()`. `collectionP` is
  public in the type definitions but absent from the README; connect-mongo is pinned to
  exactly `6.0.0`, and if the property vanished, teardown would throw — loudly.
- **node:test reports late async errors against the file, not the test.** A rejection
  that lands after a test ends shows the test ✔ and the file ✖, blamed on whichever hook
  created the resource. Read the file's own line.
- **connect-mongo 6 does not default-export to CJS.** `require('connect-mongo')` returns a
  namespace object; destructure it as `const {MongoStore} = require('connect-mongo')` or
  it is undefined at boot. Not in its changelog.
  **passport-local-mongoose 9 does the same** (2026-09-17): `require()` returns
  `{errors, default}`. Destructure `default`. Probe any upgraded package with
  `node -e "const m=require('<pkg>'); console.log(typeof m, Object.keys(m))"`.
- **A library that goes async can silently drop your callback.** passport-local-mongoose
  9's `register` takes two arguments; the third, a callback, is ignored without an
  error. The symptom was a missing response, far from the cause. After any major bump,
  grep for every call to the library and compare against the installed source's
  signatures.
- **A caret range on a crypto or serialization dependency is a liability.**
  `connect-mongo@5.1.0` declaring `kruptein: ^3.0.0` floated to 3.4.0 and caused *three*
  outages. connect-mongo 6 pins `kruptein: 3.0.8` exactly — that pin is the tell.
- **A peer dependency is a hole in the lockfile's guarantees** (found 2026-09-09).
  `connect-mongo` declares `mongodb` as an unbounded peer (`>=5.0.0`), which npm fills
  from whatever is hoisted. Installing `mongodb-memory-server` as a **devDependency**
  therefore moved `mongodb` 6.21.0 → 7.6.0 and `bson` 6.10.4 → 7.3.2 **under the
  production session store** — no line of `dependencies` changed to cause it, and
  `npm audit` reported 0 throughout. Verified safe before merging, but the mechanism
  will fire again on the next install.
- **`node --test tests/` does not work on Node 24.** It passes the directory as a module
  path and dies with `MODULE_NOT_FOUND` *while still reporting through the test-runner
  formatter*, so it looks like a failing test. Use a quoted glob:
  `node --test --test-concurrency=1 "tests/**/*.test.js"`.
- **Module resolution is relative to the script's directory, not the cwd.** A scratch
  script outside the project cannot `require` the project's dependencies; set
  `NODE_PATH=/path/to/project/node_modules`. (Hit again 2026-09-10.)
- **Where mongodb-memory-server puts `mongod` depends on npm config** (found 2026-09-10).
  `~/.npmrc` here has `ignore-scripts=true`, so the postinstall never runs and the
  binary downloads on the first `MongoMemoryServer.create()` into
  `~/.cache/mongodb-binaries`. On a machine that runs install scripts — CI, and most
  people's — the postinstall downloads it into `node_modules/.cache/mongodb-memory-server`
  instead. `ci.yml` caches `~/.cache/mongodb-binaries`, taken from this Mac, so on CI
  the cache step finds nothing to save. It shows up only as a warning annotation on a
  **green** run.
  **Mechanism confirmed from the installed 11.2.0 source (2026-09-14):** `postinstall.js`
  calls `postInstallEnsureBinary(undefined, true)`, and `local = true` sets
  `PREFER_GLOBAL_PATH=false` (`postinstallHelper.js:27`), which sends the download to
  `node_modules/.cache`. At test time `PREFER_GLOBAL_PATH` defaults to `true`
  (`resolveConfig.js:57`), hence the home directory. During install the project's
  `package.json` is found via `INIT_CWD`; `MONGOMS_*` env vars override it. npm hides
  dependency install-script output, so CI's log never shows the download itself. Fixed
  by #30, merged 2026-09-14.
- **The `util.isArray` deprecation warning comes from `connect-flash`**, not project
  code (`node_modules/connect-flash/lib/flash.js:67`, traced with
  `NODE_OPTIONS=--trace-deprecation`).

### GitHub / CI

- **"MERGED" is a statement about a PR, not about `main`.** Two mechanisms so far: #6
  merged into its stacked base branch, not `main`; `27f3e4f` was pushed to a head branch
  five minutes *after* its PR merged. Check with `git branch -r --no-merged origin/main`.
  A cherry-picked commit still shows there after its content lands — confirm with
  `git cherry origin/main <branch>` (`-` means the content is on `main`).
- **The "Update branch" button only appears** if the repo setting "Always suggest
  updating pull request branches" is on, **or** the base branch requires up-to-date
  branches. The ruleset now does the latter. From the terminal:
  `gh pr update-branch <N>`.
- **"Re-run failed jobs" rebuilds the same stale merge commit.** A re-run reuses the
  SHAs recorded for that run. After fixing `main`, update the PR branch instead.
- **`gh run list` includes Dependabot's own jobs** (event `dynamic`). Filter with
  `--workflow CI`.
- **An Actions cache saved on a PR is invisible to `main`.** It is scoped to the PR's
  merge ref. The first `main` run after merging a cache change therefore misses and saves
  its own copy; PRs opened after that restore from `main`'s.
- **Direct pushes to `main` are rejected** by the ruleset. Everything goes through a PR.
- **After a PR merges, local `main` only ever fast-forwards:** `git merge --ff-only
  origin/main`. Anything else means local `main` has diverged.
- **`git switch -c <branch> origin/main` makes `origin/main` the new branch's upstream**,
  so a bare `git push` targets `main`. Run `git branch --unset-upstream`, then
  `git push -u origin <branch>` on the first push.
- **Cut new branches from `origin/main`, not from local `main`.** On 2026-09-17 a branch
  cut from a stale local `main` missed #39 and reintroduced `findByIdAndRemove`. Run
  `git fetch --prune` first. A branch with no upstream shows no ahead/behind in
  `git status`; check with `git rev-list --count HEAD..origin/main`.
- **Backticks in `git commit -m "..."` break in zsh.** zsh treats `` `…` `` inside double
  quotes as a command to run, and a multi-line message fails with
  `zsh: parse error near '\n'`. Use a heredoc with a quoted delimiter
  (`git commit -F - <<'MSG'`) or plain `git commit` to open the editor.
- **A plain `git fetch` keeps refs for branches GitHub deleted on merge.** `git fetch
  --prune` drops them; `git branch -vv` then marks local copies `[origin/…: gone]`.
- **A conflicted `git stash pop` writes conflict markers into the file, keeps the
  stash, and does not stop you committing.** `47f3e0d` committed `<<<<<<<` and
  `>>>>>>>` lines into `.env.example` that way (cleaned up in `3ed479b`, #51). Run
  `git diff --check` before committing after a pop; it flags leftover markers.
- **A green CI job is not a clean audit.** The audit step gates at `high`, so a
  moderate advisory prints in the log and passes. `gh run view <id> --log | grep -i
  vulnerabilit` shows what it actually said.
- **Dependabot's `ignore: semver-major` does not hold back `0.x` breaking changes.** For
  `0.x`, a minor bump is the breaking one, but Dependabot classifies `0.6 → 0.7` as minor
  — which is how `passport`, listed for a deliberate Phase 4 upgrade, arrived in #25.
  Read `0.x` bumps by hand.
- **Dependabot has two `update-types` vocabularies.** `groups` takes
  `patch`/`minor`/`major`; `ignore` takes `version-update:semver-*`. The wrong one is
  accepted and silently does nothing.
- **Validate workflows with `actionlint`, not a generic YAML parser.** Ruby's and
  Python's YAML 1.1 parsers read the `on:` key as boolean `true`, and neither knows the
  Actions schema.

### npm

- **Never `rm -rf node_modules package-lock.json`.** Chained with `&&`, the delete always
  succeeds, so a failed install leaves no tree *and* no lockfile. Plain `npm install`
  fails safely. Recovery: `git checkout package-lock.json && npm ci`.
- **`save-exact` was removed from `~/.npmrc` on 2026-09-17.** It had stripped the caret
  twice — express in #35, mongoose and passport-local-mongoose in #41. Carets now
  survive `npm install <pkg>`. Deliberate pins (`connect-mongo 6.0.0`) are written
  exactly in `package.json` and were not changed by removing it. On another machine
  that still sets it, check the range after every `npm install <pkg>`.
- **`min-release-age=7` in `~/.npmrc` blocks fresh security patches.** Default action is
  wait, not `--min-release-age=0`. `npm view` can still *see* a gated version while
  `npm install` refuses it.
- **`npm view <pkg> time.modified` is NOT a version's publish date.** It is when the
  packument last changed. Query `npm view <pkg> time --json` and read the version's key.

### Method

- **This laptop is not a clean machine** (found 2026-09-10). Two things worked here and
  not on a clean runner: the guard (depended on `.env` existing) and the mongod cache
  path (depended on `ignore-scripts` in `~/.npmrc`). Read CI's warnings, not just its
  pass/fail — the cache bug is visible only as an annotation on a green run.
- **Consistency with a hypothesis is not confirmation of it.** Two wrong diagnoses on
  2026-09-08, same error both times.
- **Equal counts are not equal contents.** Before the Render cutover, `campsites` read
  439 in both databases — and the two sets differed by 2 documents each way. Comparing
  `_id` sets costs one query and answers the actual question.
- **Eliminate measurement artifacts before theorising about the system.**
- **`curl` globs `[` and `]`.** Query-string tests silently produced nothing until `-g`
  was added.
- **Verify the claim, not the vibe.** Every real finding in this project came from
  checking something, not from reading code. Where the document and the system have
  disagreed, the system has been right every time.
- **A recorded fix is a hypothesis too** (2026-09-13). The CSP finding's fix, applied as
  written, would have missed two pages and shipped a silent-block regression. Verify a
  fix in the real environment — here, a browser against an in-memory DB — not against the
  write-up.
- **A recorded cost is a hypothesis too** (2026-09-14). "~5 s re-download per run"
  justified fixing the mongod cache. Step timings put the download at ~3–4 s and a warm
  restore at 3 s, so the working cache is break-even. The fix was right about the
  mechanism and wrong about the payoff. Per-step times:
  `gh run view <id> --attempt <n> --json jobs`.
- **A strict CSP turns an inline script into a silent no-op.** The page renders, nothing
  runs, and only the console says so. `tests/inlineScripts.test.js` checks the form pages'
  rendered HTML; a new page that needs a script needs the same check.
- **Measure after transitions settle.** `getComputedStyle` read right after a class change
  caught Bootstrap's border mid-transition (0.15 s) and reported it "unchanged". After
  400 ms it was red.
- **`lsof -ti tcp:<port>` lists clients too**, including a browser holding a keep-alive
  connection. To stop only the server: `lsof -ti tcp:<port> -sTCP:LISTEN`.

### Tooling, tests and CI (added 2026-10-05)

- **`gh pr checks <n> --watch` right after `gh pr create` prints "no checks reported"
  and exits.** The check does not exist for a few seconds. Poll until `gh pr checks`
  lists one, then watch.
- **A run stuck in `queued` may be GitHub's problem.** On 2026-10-05 an Actions
  incident left two runs `queued` for 15 minutes, then marked them **failed** with zero steps. A red X with no log is not a test failure: read the annotation. Check githubstatus.com before debugging.
- **Pushing to a PR cancels its in-progress run** (`cancel-in-progress` in `ci.yml`).
  If the first run's result is the evidence, wait for it.
- **Don't write a commit SHA into a PR body before the commit exists.** #63's
  description named a guessed SHA for a commit made afterwards. Caught and corrected.
- **An unquoted heredoc expands backticks and `${…}`.** For a PR or issue body, quote
  the delimiter (`<<'BODY'`). If the body needs a shell variable, escape every backtick
  and `$` that must stay literal, then read the result back.
- **`npm uninstall --package-lock-only <pkg>` edits `package.json` and the lockfile and
  leaves `node_modules` alone.** Useful on a branch. A later plain `npm install` on
  any branch prunes what the lockfile no longer lists, so an older branch that still
  requires the package will not boot until it is fast-forwarded or `npm ci` is run.
- **`min-release-age=7` picks an older version without saying so.** ESLint installed as
  10.11.0 while 10.12.0 was the latest. Expected. The exact pin in `package.json`
  records the choice so CI installs the same one.
- **Prettier 3.9.9 does not skip `package.json` or `package-lock.json` by itself.**
  Both were in its list until `.prettierignore` named them. With `useTabs` it would
  have re-indented `package.json`, which npm writes with two spaces.
- **Prettier's babel parser adds `__contentEnd` to statements that end in a
  semicolon.** It is position data. A syntax-tree comparison across a format commit
  must drop keys starting with `__`, or it reports every such file as different.
- **A function called only from HTML or a URL needs `/* exported name */` for ESLint**,
  and that comment only works in `sourceType: 'script'`.
- **ESLint's recommended set has no `no-use-before-define`.** #69 is a `const` thrown
  from a callback above its declaration, and ESLint said nothing.
- **nock: call `disableNetConnect()` after `setup.start()`,** which may download the
  mongod binary, and keep `127.0.0.1` open for supertest.
- **axios-cache-interceptor caches per process.** A second request for the same
  facility in one test file is served from the cache and never reaches nock. Give each
  test its own facility id.
- **A test that asserts on a redirect passes whether or not the write happened.** The
  favorites tests read the user back from the database.
- **The RIDB docs page is an empty shell to anything but a browser.** The spec it loads
  is plain text: `https://ridb.recreation.gov/shared/swagger/ridb.yaml`.
- **Copy vendor code by script, then compare it with the source.** `gmapLoader.js` was
  extracted from Google's page and checked byte for byte. Prettier and ESLint skip it.

## Known-stale things

- **Cognee session memory contains wrong entries.** One recommends
  `rm -rf node_modules package-lock.json && npm install` after adding an override — the
  advice that broke the tree. Another frames `MAPBOX_API_KEY` in templates as a leak;
  Mapbox GL **requires** a public token in the browser, and the control is URL
  restriction, not concealment. A third says to replace the rate limiter's in-memory
  store with a persistent one "for production" — the in-memory store is a deliberate,
  documented choice, and `rate-limit-mongo` is abandoned. **Added 2026-09-10:** one says
  "the codebase" triggers the `util.isArray` warning and to replace its uses — it is
  `connect-flash`, not project code. Another says a CI run for PR #22 is "in progress" —
  #22 merged on 2026-09-10. **Added 2026-09-14:** entries saying teardown is just
  `await app.get('sessionStore').close()` are incomplete — await `collectionP` first
  (#27). Entries saying `views/login.ejs` contains an inline script are stale — fixed in
  #28.
- **Anything describing `views/campgrounds/` or `views/campsites/campsites.ejs` is
  stale.** #60 deleted them. Live views are `landing`, `login`, `register`,
  `users/show`, `comments/{new,edit}`, `campsites/{index,results,show}`. There are
  **three** `<head>` blocks, not two: `landing.ejs` has its own, `header.ejs` serves
  `login`/`register`/`campsites/index`, and `headerBack.ejs` serves the rest. An
  earlier version of this file said `landing` used `header.ejs`. It does not.
- **Anything about `showParams` or a "non-full facility record" is stale** since #65.
  The show route sends `full=true` and makes one RIDB request.
- **Anything saying every page 404s on `/favicon.ico` is stale** since #60, for
  browsers with SVG icon support. Safari before 26 still requests it.
- **Anything saying `connect-flash`, `callback=initMap`, a global `initMap`, "Prettier
  is not installed", "no linter" or "no README" is stale**: #61, #73, #63, #67, #64.
- **Anything saying 28 tests is stale.** 41 on `main` at #73; 43 with #74.
- **Anything calling the Maps script tag "legacy" is wrong**, not just stale. Google
  does not deprecate it.
- **Two comments reference a deleted user (`some`)** — orphaned before any of this work,
  and faithfully carried into `wandur` by the copy. Harmless: `author.username` is
  denormalized onto the comment.
- **Anything that mentions a `qs` override is stale.** #35 removed it on 2026-09-16.
- **Anything saying `~/.npmrc` sets `save-exact=true` is stale** — removed 2026-09-17.
  `ignore-scripts=true` and `min-release-age=7` are still set.
- **Anything saying Mongoose 7, `mongodb@5.9.2` or `bson@5.5.1` is stale** on `main`
  since #41, and in production since the 2026-09-23 deploy.
- **Anything saying helmet 7, joi 17, ejs 3 or Mapbox GL JS v1.12.0 is stale** since
  2026-09-25 (#47–#50).
- **Anything saying `npm audit` reports 1 moderate, or that `ip-address` is 10.5.0, is
  stale** since #57 (2026-10-01). It was true from 2026-09-29 until then.
- **Anything naming `SECURITY-FINDINGS.md`, `HANDOFF.md` or `Notes.md` in the repo root
  is stale** once #58 merges. They are `docs/security-audit.md`, `docs/handoff.md` and
  `docs/notes.md`. Pull request descriptions and commit messages before 2026-10-01
  keep the old names.
- **Anything saying `google.maps.Marker` or `marker.addListener` is stale** since #46
  and #55. So is "27 tests": it has been 28 since #38.
- **"Next up" #1's table and the three unticked boxes under Express 5 in
  security-audit.md are still unanswered**, not stale. Nothing new is known.
