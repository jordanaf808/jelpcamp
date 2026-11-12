# Handoff: YelpCamp v12

**Updated:** 2026-10-15. #80, #87 and #88 merged, so all four bug issues from the review
(#68 to #71) are closed. #89 (a 2020 console error) and #90 (docs for #88) are open.

**Plan:** [security-audit.md](security-audit.md) · **Log:** [log.md](log.md) ·
**Environment and traps:** [environment.md](environment.md)

This file, `log.md` and `environment.md` are local only. The repo is public.

## State

- **The audit's plan is finished**, and so are its follow-up bug fixes. What is left is
  small, deferred, or a known test gap.
- **On `main` @ `44985d9`, CI green, 60 tests:** everything through #88.
- **Deployed:** through #88. The owner checked #88's boot locally and after deploy.
- **Open, ready, CI green:** #89. `offcanvas.js` no longer throws on the landing page,
  which has no navbar. No test: the suite runs no browser code.
- **Open, draft:** #90, docs only: records #88 and the 2026-10-15 live checks.
- **Deferred by the owner:** #83 (Dependabot), per-app session secrets and Atlas users
  ("defer until further notice"), the move to pnpm.
- **Nothing is known to be broken.** The landing page logs one console error until #89
  is deployed. The page itself works.

## Next

1. **Owner: merge #89 and deploy.** Checks: the landing page's console is clean, and
   on `/campsites` the hamburger still opens the menu and spins.
2. **Owner: review #90**, then `gh pr ready 90` and merge. If #89 merges first, run
   `gh pr update-branch 90`. #90 does not mention #89. Add it there only if the owner
   asks.
3. **Then, none urgent,** each its own PR, and only once the owner picks one:
   - `tests/campsiteShow.test.js` has a comment and three 10-second timeouts that #78
     made out of date.
   - `if (!madeCampsite)` in the campsite page's route can never run.
   - The whole hosts still in `script-src` were never reviewed.
   - ESLint's `no-use-before-define` would have caught #69.
   - The session store could reuse mongoose's connection (`client:` instead of
     `mongoUrl:` in `app.js`). That means one connection pool instead of two, and no
     second unhandled connection. Not discussed with the owner yet.
   - The test gaps under "Not covered" in `security-audit.md`.
4. **Local cleanup, with the owner's OK:** merged branches (`git branch -vv`, the ones
   marked `gone`; 7 on 2026-10-15). Local `main` is current.

Do not raise #83 or the deferred secrets work again until the owner does. When #83
comes back, read mongoose 9.11.0's changelog first.

## Waiting on Jordan

- **Merge and deploy #89.**
- **Review #90.** Is there a line you would not want public?
- **Which of the small items in Next 3, if any.**
- **Optional:** OK to delete the merged local branches?

## Read before starting

- **Any fix:** `environment.md`, "How a fix is shipped: red first".
- **Anything in `server.js` or `app.js` startup:** "Decisions" in `security-audit.md`,
  the `server.js` entry (#88). The order of `connectDB()` and `require('./app')` matters.
- **Anything that adds or changes a `<script>` tag:** `environment.md`, "Errors,
  logging and the CSP".

## Traps in the next step

- **`gh pr edit` and `gh pr ready` are refused by Claude Code's auto-mode permission
  check**, even after the owner says yes. `gh pr create` works. Write the body to a
  file in the scratchpad and give the owner the commands.
- **Check a reported merge before believing it.** Run `gh pr view <n> --json state`.
- **Every merge puts the other open PRs behind.** The ruleset needs each branch up to
  date. Run `gh pr update-branch <n>`, then wait for CI.
- **Pushing to a PR cancels its run in progress.** Wait for a red run to finish before
  pushing the fix.
- **`ubuntu-latest` moves to Ubuntu 26 from 2026-10-19.** The runner is not pinned, by
  the owner's decision. A red CI with a `mongod` error around that date starts there.
- **The owner's rules:** ask before running tests locally (CI is the runner), commit
  and push only when asked, and docs edits need approval.
- **One stash exists:** "On main: env example update for maps". Not made by Claude.
  Leave it.

## Checks

Derive the state. Do not trust this file for it:

```bash
gh pr list --state open
git fetch --prune && git log --oneline -1 origin/main
gh run list --workflow CI --limit 3        # --workflow CI hides Dependabot's own runs
git status -sb
```

A PR is proven by two runs, read from the log and not from the colour: the
tests-only commit failing as `todo`, then the fix passing.

```bash
gh run view <id> --log | grep -E "ℹ (tests|pass|fail|todo) |⚠|✖"
```

| Baseline | Value | Measured on |
| --- | --- | --- |
| Tests on `main` | 60 pass | `44985d9`, run 38814656592 |
| `npm audit` | 0 | `44985d9`, same run |
| #89 | 60 pass, lint and format pass | `78f06d1`, run 38815932810 |

Not run locally by Claude at any point. CI was the runner every time.
