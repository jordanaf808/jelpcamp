# Dependency fix plan, 2026-12-30

This plan clears the 15 open Dependabot alerts on `jordanaf808/jelpcamp` in one pull request from `main`. The `npm audit --audit-level=high` step fails on new pull request runs, so no dependency pull request can merge until the high and critical alerts are gone.

- [Dependency fix plan, 2026-12-30](#dependency-fix-plan-2026-12-30)
  - [What is open](#what-is-open)
  - [One package needs a major upgrade](#one-package-needs-a-major-upgrade)
  - [Make the fix branch](#make-the-fix-branch)
  - [Check the result](#check-the-result)
  - [After the merge](#after-the-merge)
  - [What is not verified](#what-is-not-verified)

## What is open

Versions are from `main` at `ee2bd57`. Each target was released at least 12 days ago, so `min-release-age=7` in `~/.npmrc` does not block it.

| Package                                             | Now    | Target | Worst    | Alerts             | In production |
| --------------------------------------------------- | ------ | ------ | -------- | ------------------ | ------------- |
| `mongodb` under `mongodb-memory-server-core`        | 7.5.0  | 7.9.1  | critical | #20, #23           | No            |
| `mongoose`                                          | 9.12.1 | 9.13.6 | high     | #16, #17, #22, #31 | Yes           |
| `domutils`, required by `htmlparser2`               | 4.0.2  | 4.1.2  | high     | #27, #29           | Yes           |
| `cross-spawn`, required by `eslint`                 | 7.0.6  | 7.1.2  | high     | #18, #21           | No            |
| `mongodb`, the app's driver                         | 7.8.0  | 7.9.1  | medium   | #24                | Yes           |
| `axios`                                             | 1.21.1 | 1.22.0 | medium   | #28                | Yes           |
| `sanitize-html`                                     | 2.18.1 | 2.18.2 | medium   | #26                | Yes           |
| `minimatch`, required by `eslint`                   | 10.2.6 | 11.0.8 | medium   | #15, #19           | No            |

The open pull requests do not clear all of these:

- [#127](https://github.com/jordanaf808/jelpcamp/pull/127) updates `mongoose`, `axios`, and `sanitize-html`. It keeps the old `mongodb` copy, `cross-spawn`, and `domutils`, so its audit step fails.
- [#122](https://github.com/jordanaf808/jelpcamp/pull/122) updates `eslint`, which clears `minimatch`. Its green check is from 2026-11-14 and is out of date.

## One package needs a major upgrade

`mongodb-memory-server-core` 11 requires `mongodb ~7.5.0`, and the fix is in 7.8.0. No 11.x release allows it. Version 12 requires `mongodb ^7.9.0`.

Dependabot ignores major versions in this repo, so it will not propose version 12. Upgrade to `mongodb-memory-server` 12.1.0 by hand. Only the tests use this package.

The [12.0.0 release notes](https://github.com/typegoose/mongodb-memory-server/releases) list these changes that can matter:

- The default MongoDB server for tests becomes 8.3.16.
- The package drops support for MongoDB server versions before 4.4.0.
- The download mapping for Linux distributions changes.
- The `mongodb-memory-server-global-4.2` package is removed. This project does not use it.

If version 12 breaks the tests, keep version 11 and add this override to `package.json` instead. The override forces a `mongodb` version that the package does not declare.

```json
"overrides": {
	"mongodb-memory-server-core": {
		"mongodb": "^7.9.0"
	}
}
```

## Make the fix branch

Local test runs need your approval first, as the repo's `CLAUDE.md` says.

1. Create `fix/dependency-advisories` from `origin/main` in a separate worktree. The current checkout is on `plan/hero-3d-model`.
2. Run `npm ci`.
3. Run `npm audit --audit-level=high`. Compare the findings with the table. Add any finding that has no Dependabot alert.
4. Run these commands, and make one commit after each:

```bash
npm install mongoose@9.13.6
npm update domutils
npm update cross-spawn
npm install axios@1.22.0
npm install sanitize-html@2.18.2
npm install --save-dev --save-exact mongodb-memory-server@12.1.0
npm install --save-dev --save-exact eslint@10.15.0
```

`mongoose` goes first because it moves the app's `mongodb` driver to 7.9, which version 12 can then share. Do not use `npm audit fix --force`.

## Check the result

1. Print the installed versions. Confirm that they match the targets.

```bash
jq -r '.packages | to_entries[]
	| select(.key | test("node_modules/(mongodb|mongoose|domutils|cross-spawn|minimatch|axios|sanitize-html)$"))
	| "\(.key) \(.value.version)"' package-lock.json
```

2. Read the lockfile diff for other packages that moved. `connect-mongo` accepts any `mongodb` version from 5.0.0, so a driver change also changes the session store.
3. Confirm that no second copy of `mongodb` remains under `mongodb-memory-server-core`.
4. Run the four CI checks in order:

```bash
npm run format:check
npm run lint
npm test
npm audit --audit-level=high
```

5. Push the branch and open the pull request after you approve both. Merge only when the `test` check is green.

## After the merge

1. Confirm that the alert count is 0:

```bash
gh api 'repos/jordanaf808/jelpcamp/dependabot/alerts?state=open' --jq length
```

2. Comment `@dependabot rebase` on #127.
3. Check that #122 closed. If it is still open, close it.
4. Merge `main` into `feat/hero-scene` for [#119](https://github.com/jordanaf808/jelpcamp/pull/119). Expect to check `package-lock.json` for conflicts.
5. Deploy from Render by hand. The fixes are not live until you do.
6. Review the proposed lines for `audit-summary.md` before anyone edits it.

## What is not verified

- Nobody has run `npm audit`, `npm ci`, or the tests against these targets.
- The failed CI step is known to be the audit step. The audit log itself was not read.
- The production MongoDB server version was not compared with the new test server, 8.3.16.
- The release notes for `mongoose` 9.13 were not read. It is a minor upgrade from 9.12.
- The advisory list can change. A new advisory can fail the audit step before this branch merges.
