# Plan: move YelpCamp v12 from npm to pnpm

This plan moves the app's installs from npm to pnpm 12 on the Mac, the sandbox, CI and Render. The goals are supply-chain controls that live in the repo, and one package manager across the owner's projects.

- [Plan: move YelpCamp v12 from npm to pnpm](#plan-move-yelpcamp-v12-from-npm-to-pnpm)
  - [Status](#status)
  - [Why](#why)
  - [Decisions](#decisions)
  - [What changes](#what-changes)
  - [What the sources say](#what-the-sources-say)
  - [What a local trial showed](#what-a-local-trial-showed)
  - [Before you start](#before-you-start)
  - [Steps](#steps)
  - [Doc changes for the owner](#doc-changes-for-the-owner)
  - [Verification](#verification)
  - [Open questions](#open-questions)
  - [Rollback](#rollback)
  - [Sources](#sources)

## Status

- Written on 2027-01-01 from `main` at `eaf5879`. Nothing here is merged or deployed.
- The owner deferred this move on 2026-10-05. `docs/security-audit/audit-summary.md` records that deferral. The owner reversed it on 2026-12-31 and set the decisions below.
- This is wave 4 in [the landing and show fixes plan](../landing-and-show-fixes/plan.md#order-of-work). It replaces `package-lock.json`, so it starts when no feature branch is open.
- The owner's Mac draft, `docs/pnpm-migration/plan.md` in the local docs, predates the 2026-12-31 decisions. This plan keeps the draft's structure and replaces its version, release age, build settings and Render commands.

## Why

The owner wants two things from the move:

- Install rules that apply on every machine. Today the release-age wait and `ignore-scripts` live in the Mac's `~/.npmrc` and the sandbox's `NPM_CONFIG_*` variables. CI and Render have neither.
- The same package manager as the owner's other projects.

npm's `ignore-scripts` is all or nothing. It also skips this app's own `postinstall`, which builds three.js into `public/vendor/three/`. So `npm ci` on the Mac leaves the hero scene without its files.

pnpm 12 reads its settings from `pnpm-workspace.yaml`, which is committed ([pnpm: configuring][pnpm-configuring]). It blocks install scripts per dependency with `allowBuilds` ([pnpm: allowBuilds][pnpm-allowbuilds]), and it still runs the project's own `postinstall` ([pnpm: lifecycle scripts][pnpm-lifecycle]). It delays new releases with `minimumReleaseAge` ([pnpm: minimumReleaseAge][pnpm-mra]).

## Decisions

The owner set the first five on 2026-12-31. Two of them change in this plan, for the reasons in the last column.

| Decision | Owner's choice | This plan | Reason |
| --- | --- | --- | --- |
| pnpm version | `packageManager: "pnpm@12.4.2"`, the Mac's version | `packageManager: "pnpm@12.31.0"`, or the newest 12.x that is at least a day old on the day of the move | pnpm 12.0.0 to 12.9.x has a critical advisory, [GHSA-jg5c-8mvg-5wph][advisory], fixed in 12.10.0. `pnpm audit` reports the pinned pnpm itself, so with 12.4.2 the CI audit step fails. See [the local trial](#what-a-local-trial-showed). The Mac needs no change: pnpm switches to the pinned version on its own ([pnpm: pmOnFail][pnpm-pmonfail]). |
| Release age | `minimumReleaseAge: 1440` | Same | 1440 minutes is one day ([pnpm: minimumReleaseAge][pnpm-mra]). |
| Dependabot cooldown | `cooldown: default-days: 1` | Same | It matches the release age. Without it, GitHub applies a 3-day default ([GitHub: cooldown][gh-cooldown]). |
| Build scripts | An empty `onlyBuiltDependencies` | `allowBuilds` with `esbuild: false` and `mongodb-memory-server: false`, and nothing set to `true` | pnpm 11 removed `onlyBuiltDependencies` and replaced it with `allowBuilds` ([pnpm: removed settings][pnpm-removed]). A list with no entries fails every install here, because two dependencies have install scripts. Listing both as `false` allows no build and lets the install pass. See [Build scripts with an empty allowlist](#build-scripts-with-an-empty-allowlist). |
| Pin pnpm without corepack | No corepack | Same. Render runs pnpm through `npx`, and CI uses `pnpm/action-setup` | Node 25.0.0 stopped shipping Corepack ([Node 25 changelog][node-corepack]). pnpm's docs also say not to use Corepack in CI ([pnpm: CI][pnpm-ci-corepack]). |
| Lockfile conversion | | `pnpm import` | It reads `package-lock.json` and prefers its versions ([pnpm: import][pnpm-import]). In the local trial every version stayed the same. |
| Render start command | | Keep `npm start` | It only runs `node server.js`. `server.js` and `app.js` name `npm start` in their comments and messages, and those stay true. |
| Render install | | `--prod` | pnpm installed the devDependencies even with `NODE_ENV=production` in the local trial. Production needs none of them. |
| `save-exact` | | No setting | `save-exact` in `~/.npmrc` stripped carets twice, so the owner removed it on 2026-09-17. Pass `--save-exact` per install, as today. |

## What changes

| | npm today | pnpm |
| --- | --- | --- |
| Lockfile | `package-lock.json` | `pnpm-lock.yaml`, two YAML documents: the pnpm pin, then the project ([pnpm: lockfile][pnpm-lockfile]) |
| Clean install | `npm ci` | `pnpm install --frozen-lockfile` |
| Dependency install scripts | All run, unless `ignore-scripts` is on | None run. An unlisted one fails the install |
| The app's own `postinstall` | Skipped on the Mac and in the sandbox | Runs everywhere |
| Release-age wait | 7 days on the Mac, set in `~/.npmrc`. None in CI or on Render | 1 day everywhere, set in `pnpm-workspace.yaml` |
| Package manager version | Whatever each machine has | `packageManager` in `package.json` |
| Audit in CI | `npm audit --audit-level=high` | `pnpm audit --audit-level high` |

## What the sources say

### Build scripts with an empty allowlist

- `allowBuilds` is the pnpm 12 name. pnpm 11 removed `onlyBuiltDependencies`, `onlyBuiltDependenciesFile`, `neverBuiltDependencies`, `ignoredBuiltDependencies` and `ignoreDepScripts` in its favour ([pnpm: removed settings][pnpm-removed]). The docs on pnpm.io's `main` branch describe 12.31.0 ([pnpm.io docs-sync.json][pnpm-docs-version]).
- A dependency not listed in `allowBuilds` does not run its script. `strictDepBuilds` defaults to `true`, so the install then exits non-zero ([pnpm: strictDepBuilds][pnpm-strict], [pnpm: allowBuilds default behaviour][pnpm-allowbuilds]).
- `package-lock.json` marks three entries with `hasInstallScript`: the root project, `esbuild` and `mongodb-memory-server`.
- So an empty allowlist fails every install here with `ERR_PNPM_IGNORED_BUILDS`. The local trial showed this on 12.4.2 and on 12.31.0.
- Each entry takes `true` to allow script execution or `false` to disallow it ([pnpm: allowBuilds][pnpm-allowbuilds]). Listing both packages as `false` runs no dependency script and lets the install pass. That keeps the owner's intent, no dependency builds, without breaking the install.
- pnpm 12.11.0 added `permissions`, whose `build` entry outranks a package's `allowBuilds` entry ([pnpm: permissions][pnpm-permissions]). This plan keeps `allowBuilds`. pnpm writes build decisions to `allowBuilds` unless the file already has `permissions`, and older pnpm versions read `allowBuilds` too ([pnpm: permissions][pnpm-permissions]).
- `strictDepBuilds: false` would also let the install pass, with a warning only. This plan does not use it. A new dependency with a script would then install with a warning nobody reads, in place of a failed install.
- The root `postinstall` is not a dependency build. `pnpm install` runs the `preinstall`, `install`, `postinstall`, `preprepare`, `prepare` and `postprepare` scripts of each project in the workspace ([pnpm: lifecycle scripts][pnpm-lifecycle]). The local trial confirmed it: the three.js files were written even on the runs that failed.
- esbuild's own install script checks the platform binary and swaps the `bin/esbuild` JavaScript launcher for the binary to save a Node start-up ([esbuild 0.28.2 install script][esbuild-install]). When the platform package is missing, the script also falls back to an npm install of it, then to a direct download ([esbuild 0.28.2 fallback][esbuild-fallback]). pnpm installed the platform package here, so the launcher found and ran the binary without the script. The root `postinstall` ran `esbuild` with its script denied in every trial.
- `mongodb-memory-server`'s script downloads `mongod`. `package.json` already disables it with `config.mongodbMemoryServer.disablePostinstall`, so `false` changes nothing. In the local trial the tests reused the binary in `~/.cache/mongodb-binaries`, the path the CI cache saves, and created no `node_modules/.cache`.
- `ignoreScripts` is a separate setting. It skips lifecycle scripts of the project and its dependencies ([pnpm: ignoreScripts][pnpm-ignorescripts]). This plan leaves it at its default, `false`.

### Release age

- `minimumReleaseAge` is in minutes. Its default is 1440. It applies to every dependency, transitive ones too ([pnpm: minimumReleaseAge][pnpm-mra]).
- Set it in `pnpm-workspace.yaml`. The global `config.yaml` may hold it too ([pnpm: global configuration][pnpm-global-config]).
- Setting it explicitly turns on `minimumReleaseAgeStrict`. pnpm then fails resolution when no version in range is old enough, in place of installing a younger one ([pnpm: minimumReleaseAgeStrict][pnpm-mra-strict]). 1440 is also the default, but the default is not strict. So writing the line changes behaviour.
- `pnpm install` re-checks every lockfile entry against `minimumReleaseAge` unless `trustLockfile` is `true` ([pnpm: trustLockfile][pnpm-trustlockfile]). From that, and from strict mode, this plan infers that a lockfile pinning a version under a day old fails the install until the day passes. The docs don't say so in those words. [Open question 4](#open-questions) covers what this means for security updates.
- The Mac's `~/.npmrc` waits 7 days today. The owner's choice of 1440 shortens that to 1 day for this project.

### `.npmrc` and `npm_config_*` variables

- pnpm keeps only auth and certificate settings in INI files, `.npmrc` among them. Every other setting lives in YAML ([pnpm: configuring][pnpm-configuring]).
- pnpm reads `~/.npmrc` for credentials only ([pnpm: auth file locations][pnpm-npmrc]). The Mac's `ignore-scripts=true` and `min-release-age=7` stop applying to this project.
- pnpm does not read `npm_config_*` environment variables, except three named ones ([pnpm: environment variables][pnpm-env]). The sandbox's `NPM_CONFIG_IGNORE_SCRIPTS` and `NPM_CONFIG_MIN_RELEASE_AGE` stop applying to pnpm. They still cover any `npm install` of other tools.
- The repo has no `.npmrc` of its own.

### `pnpm import`

- It builds `pnpm-lock.yaml` from `package-lock.json`. It is not a one-to-one conversion: it prefers the old versions during a fresh resolution ([pnpm: import][pnpm-import]).
- In the local trial, all 284 packages in `package-lock.json` kept their versions.

### `pnpm audit`

- It queries the registry's `/-/npm/v1/security/advisories/bulk` endpoint. It exits `1` when an advisory at or above the audit level remains ([pnpm: audit][pnpm-audit]).
- The flag is `--audit-level <severity>`, default `low`. `audit.level` in `pnpm-workspace.yaml` sets the same thing ([pnpm: --audit-level][pnpm-audit-level]).
- It reports the pinned pnpm too. The lockfile's first document holds the pnpm pin under `packageManagerDependencies` ([pnpm: packageManager][pnpm-pm], [pnpm: lockfile][pnpm-lockfile]), and `pnpm audit` adds `packageManagerDependencies` to the graph it audits ([pnpm 12.31.0 audit source][pnpm-audit-src]). With 12.4.2 pinned, `pnpm audit --audit-level high` failed on `packageManagerDependencies>pnpm`.

### The `packageManager` field

- It names the exact pnpm version. When a different pnpm runs, it switches to the pinned one, as `pmOnFail` says ([pnpm: packageManager][pnpm-pm]).
- `pmOnFail` defaults to `download`: pnpm downloads and runs the declared version ([pnpm: pmOnFail][pnpm-pmonfail]). In the local trial, pnpm 12.4.2 ran as 12.31.0 in a project that pinned 12.31.0.
- pnpm 12 is a native executable. The `pnpm` npm package installs on Node 18 or newer ([pnpm: installation][pnpm-install-prereq]). `npm install -g pnpm@<version>` is a documented install path ([pnpm: using npm][pnpm-install-npm]).
- pnpm 12 supports Node 18 to 26 ([pnpm: compatibility][pnpm-compat]).

### CI

- `pnpm/action-setup` supports pnpm 12 and earlier. Its `version` input is optional when `package.json` declares pnpm in `packageManager` ([pnpm/action-setup README][action-setup]). Its current major is v6 ([v6.1.1 release][action-setup-release]).
- `actions/setup-node` caches the pnpm store with `cache: pnpm` when `pnpm/action-setup` runs first ([actions/setup-node: caching pnpm][setup-node-pnpm]).
- pnpm uses a frozen lockfile in CI on its own ([pnpm: CI lockfile behaviour][pnpm-ci-frozen]). The plan passes `--frozen-lockfile` anyway, so the command reads the same everywhere.

### Dependabot

- GitHub's docs list pnpm 7, 8, 9, 10, 11 and 12 under the `npm` ecosystem value, for version and security updates ([GitHub: supported package managers][gh-pm-table], [GitHub: package-ecosystem][gh-ecosystem]).
- The versions 11 and 12 sit behind a docs feature flag named `dependabot-npm12-pnpm11-pnpm12-bun14`. It is on for GitHub.com, and its file cites the changelog post of 2026-10-20 ([feature flag file][gh-feature]). The post is at [blog.github.com/changelog/2026-10-20-...][gh-changelog]. That host was blocked from this machine, so this plan confirms the support from the docs source, not from the post. The docs commit that added it is [github/docs cbd2e71][gh-docs-commit], from 2026-10-26.
- On GitHub.com, the dependency graph reads the second document of a two-document `pnpm-lock.yaml`. pnpm 12 writes that format when `packageManager` pins a version ([GitHub: pnpm][gh-pm-pnpm]).
- `cooldown` works for version updates only, not security updates. Dependabot applies a 3-day cooldown when none is set ([GitHub: cooldown][gh-cooldown]).
- The cooldown table lists "NPM and Yarn" with `default-days` supported ([GitHub: cooldown table][gh-cooldown-table]). It does not name pnpm. pnpm uses the `npm` ecosystem value, so the `npm` entry's `cooldown` applies to it. That is an inference from the two tables.
- Dependabot's own code reads `minimumReleaseAge` from `pnpm-workspace.yaml` and uses it as a floor for every cooldown field. It rounds minutes up to whole days, and it skips the floor for security updates ([dependabot-core update_checker.rb][dbc]). With 1440 and `default-days: 1`, the two agree.

### Render

render.com and docs.render.com were blocked from this machine, so no claim about Render here is sourced. [Open questions 1 to 3](#open-questions) list what to check. The build command in [step 7](#7-update-render) needs nothing from Render beyond what `npm ci` needs today: Node and the npm registry.

## What a local trial showed

On 2027-01-01, in the sandbox (Linux arm64, Node 24.22.1), on copies of `main` at `eaf5879`. Each copy had `packageManager` set and a `pnpm-workspace.yaml` with `minimumReleaseAge: 1440`. `NPM_CONFIG_IGNORE_SCRIPTS` was set in the shell throughout.

| Setup | Result |
| --- | --- |
| pnpm 12.4.2, no `allowBuilds` | `pnpm import` passed. `pnpm install --frozen-lockfile` exited 1 with `ERR_PNPM_IGNORED_BUILDS: esbuild@0.28.2, mongodb-memory-server@12.1.0`. The root `postinstall` had already written both three.js files. pnpm added both packages to `pnpm-workspace.yaml` with the placeholder `set this to true or false`. |
| pnpm 12.31.0, no `allowBuilds` | The same error. The root `postinstall` ran. `pnpm-workspace.yaml` gained no placeholders, with or without `--frozen-lockfile`, although the docs say pnpm adds them ([pnpm: allowBuilds][pnpm-allowbuilds]). The reason is unknown, and the plan relies on neither behaviour. |
| Both packages set to `false`, on 12.4.2 and on 12.31.0 | The install passed. The root `postinstall` wrote both files, so `esbuild` ran without its own script, and pnpm ignored `NPM_CONFIG_IGNORE_SCRIPTS`. |
| Versions after `pnpm import` | All 284 packages in `package-lock.json` had the same version in `pnpm-lock.yaml`. `pnpm why mongodb` showed one version, 7.9.1, under `connect-mongo`, `mongoose` and `mongodb-memory-server-core`. |
| `pnpm run format:check` | Failed on `pnpm-lock.yaml` until `.prettierignore` listed it. `pnpm-workspace.yaml` passed. |
| `pnpm run lint`, `pnpm test` | Lint passed. 161 of 161 tests passed, on 12.4.2 and on 12.31.0. No `node_modules/.cache` appeared. |
| `pnpm audit --audit-level high` with 12.4.2 pinned | Exited 1: one critical, GHSA-jg5c-8mvg-5wph, path `packageManagerDependencies>pnpm`. `npm audit` on `main` reported 0. |
| The same with 12.31.0 pinned | "No known vulnerabilities found", exit 0. |
| `NODE_ENV=production pnpm install --frozen-lockfile` | Installed devDependencies too: `eslint` and `mongodb-memory-server` were present. |
| `pnpm install --frozen-lockfile --prod` | Left the devDependencies out. The root `postinstall` ran. `express`, `mongoose` and `connect-mongo` loaded. |
| pnpm 12.4.2 in a project pinned to 12.31.0 | `pnpm --version` printed 12.31.0. |
| `npx --yes "$(node -p "require('./package.json').packageManager")" --version` | Printed 12.31.0. |

## Before you start

- Read Render's current **Build Command** from the dashboard and write it here. Neither the repo nor `docs/environment.md` records it.
- Check whether Render sets `NODE_ENV=production` during the build. `--prod` in step 7 leaves the devDependencies out either way.
- Check that `main` still has the `postinstall` script in `package.json`.
- Pick the pnpm version: the newest 12.x published at least a day ago, and 12.10.0 or newer. On 2027-01-01 that is 12.31.0, published 2026-12-25 ([release][pnpm-release]). This plan writes `12.31.0`; use the version you pick.
- Record a baseline from a clean `npm ci` on `main`:

```sh
npm ls --depth=0 > /tmp/npm-direct.txt
npm ls mongodb > /tmp/npm-mongodb.txt
```

On 2027-01-01, `package-lock.json` had `mongodb` 7.9.1, `connect-mongo` 6.0.0 and `mongoose` 9.13.7.

## Steps

Commit one step at a time on a branch.

### 1. Branch

```sh
git switch main && git pull
git switch -c chore/pnpm
```

### 2. Add the pnpm config

Add this field to `package.json`:

```json
"packageManager": "pnpm@12.31.0"
```

Create `pnpm-workspace.yaml`:

```yaml
# pnpm 12 reads its settings here. From ~/.npmrc it reads credentials only,
# and it ignores npm_config_* environment variables.

# No dependency may run an install script. A dependency with one must be listed
# here, or the install fails. `false` skips the script. `true` would run it.
allowBuilds:
  # Its script checks the platform binary, fetches it if the platform package
  # is missing, and swaps the JavaScript launcher for it. pnpm installs the
  # platform package, so the `esbuild` command works without the script.
  esbuild: false
  # package.json also sets config.mongodbMemoryServer.disablePostinstall. The
  # mongod binary downloads on the first test run.
  mongodb-memory-server: false

# One day, in minutes. Setting it explicitly also turns on
# minimumReleaseAgeStrict. Dependabot's cooldown matches it.
minimumReleaseAge: 1440
```

A single-package repo needs no `packages:` key.

### 3. Convert the lockfile

```sh
pnpm import
git rm package-lock.json
pnpm install --frozen-lockfile
```

Check the install output for the line `1 project script ran: . postinstall` and no `ERR_PNPM_IGNORED_BUILDS`. Check that `public/vendor/three/` holds `three.module.js` and `three.core.js`.

In `.prettierignore`, replace these lines:

```text
# npm writes these and keeps its own two-space indent.
package.json
package-lock.json
```

with:

```text
# pnpm writes these and keeps its own formatting.
package.json
pnpm-lock.yaml
```

### 4. Check the dependency tree

pnpm links `node_modules` with symlinks. By default pnpm creates a semistrict `node_modules`: dependencies can load undeclared dependencies, but code outside `node_modules` cannot ([pnpm: semistrict node_modules][pnpm-semistrict]). So the app can load only what `package.json` declares. By default pnpm hoists every dependency to `node_modules/.pnpm/node_modules`, so dependencies can still load packages they don't list ([pnpm: hoist][pnpm-hoist]). The app itself imports no undeclared package. That comes from a grep of the repo's `.js` and `.mjs` files for `require`, `import` and `from`. The two undeclared names, `mapbox-gl` (`routes/index.js` line 5) and `numeral` (`models/campground.js` line 2), are in commented-out lines. The tests and the prod-only install in the local trial loaded everything the app needs.

Compare with the baseline:

```sh
pnpm list --depth=0
pnpm why mongodb
```

Every direct dependency must match `npm-direct.txt`. `mongodb` must stay at the version in `npm-mongodb.txt` under `connect-mongo` and `mongoose`.

Run `pnpm run format:check`, `pnpm run lint`, `pnpm test` and `pnpm audit --audit-level high`.

### 5. Update CI

Change `.github/workflows/ci.yml`:

1. Add `- uses: pnpm/action-setup@v6` after `actions/checkout` and before `actions/setup-node`. Give it no `version`: it reads `packageManager`.
2. Change `cache: npm` to `cache: pnpm` on `actions/setup-node`.
3. Change the mongod cache key to `hashFiles('pnpm-lock.yaml')`.
4. Replace `npm ci` with `pnpm install --frozen-lockfile`.
5. Replace `npm run format:check`, `npm run lint` and `npm test` with `pnpm run format:check`, `pnpm run lint` and `pnpm test`.
6. Replace `npm audit --audit-level=high` with `pnpm audit --audit-level high`.
7. Rewrite the comments that name `npm ci`, `npm audit` and `cache: npm`. Their reasons still hold. The frozen install fails when `package.json` and the lockfile disagree.
8. Rewrite the mongod cache comment. Under pnpm, `mongodb-memory-server: false` in `allowBuilds` is what stops its `postinstall`, and `disablePostinstall` is a second guard.

pnpm 12 sets `verifyDepsBeforeRun: install` by default, so `pnpm run` installs first when dependencies are out of date ([pnpm: verifyDepsBeforeRun][pnpm-verifydeps]). After a frozen install in CI, they never are.

### 6. Update Dependabot

In `.github/dependabot.yml`, keep `package-ecosystem: npm`. Dependabot picks pnpm from the lockfile first, then from `packageManager` ([dependabot-core package manager detection][dbc-detect]), and it fetches `pnpm-lock.yaml` ([dependabot-core file fetcher][dbc-fetch]).

Add this under the `npm` entry, after `open-pull-requests-limit: 5`:

```yaml
    # Matches minimumReleaseAge (1440 minutes) in pnpm-workspace.yaml. Without
    # it, GitHub applies a 3-day default. Security updates skip the cooldown.
    cooldown:
      default-days: 1
```

Change `npm audit --audit-level=high` to `pnpm audit --audit-level high` in the comment above `ignore:`.

### 7. Update Render

Previews and production use the same **Build Command**. If the command expects `pnpm-lock.yaml` and you deploy `main` before the merge, the deploy fails. Set a command that works with either lockfile:

```sh
if [ -f pnpm-lock.yaml ]; then npx --yes "$(node -p "require('./package.json').packageManager")" install --frozen-lockfile --prod; else npm ci; fi
```

The `node -p` part prints `pnpm@12.31.0` from `package.json`. `npx` then runs that exact pnpm from the npm registry, with no global install and no Corepack. The version lives in one place.

Keep the **Start Command** `npm start`.

Open the PR with `[render preview]` in its title. Read the preview's build log for `Done in ... using pnpm v12.31.0` and `1 project script ran: . postinstall`. Open `/vendor/three/three.module.js` on the preview.

### 8. Update the docs

[Doc changes for the owner](#doc-changes-for-the-owner) lists the exact lines for `docs/security-audit/audit-summary.md`, `CLAUDE.md` and `README.md`. The owner approves and applies them.

`docs/environment.md` is on the owner's Mac only. Review its **npm** traps, **`main`, CI and Dependabot** and **The sandbox container** sections there. Add a note that pnpm reads only credentials from `~/.npmrc`.

Leave historical mentions of `package-lock.json` in the security-audit docs as they are.

### 9. Merge and deploy

1. Merge when the `test` check is green.
2. Deploy `main` by hand on Render.
3. After one clean deploy, set the build command to:

```sh
npx --yes "$(node -p "require('./package.json').packageManager")" install --frozen-lockfile --prod
```

### 10. Update the Mac and the sandbox

- On the Mac, run `pnpm self-update`. The `packageManager` pin already makes pnpm 12.4.2 switch to 12.31.0 in this project. 12.4.2 is still in the advisory's range for the owner's other projects.
- In the sandbox, install pnpm with npm, for example `npm install -g pnpm@12.31.0`. The sandbox's `NPM_CONFIG_MIN_RELEASE_AGE` applies to that npm install. The local trial installed pnpm this way with `NPM_CONFIG_IGNORE_SCRIPTS` set, and it ran.
- Replace `npm ci` with `pnpm install --frozen-lockfile` in any sandbox setup script that runs it. Those scripts are not in this repo.

## Doc changes for the owner

Each item quotes the current lines exactly, then gives the replacement.

### `docs/security-audit/audit-summary.md`

Lines 228 to 230, under **Still open**. Current:

```text
- Moving from npm to pnpm is deferred (owner, 2026-10-05): the project stays on npm for
  now. If it is picked up again, check Dependabot first. On 2026-10-01 GitHub listed
  support for pnpm 7 to 10 only.
```

Replacement, when the docs PR with this plan merges:

```text
- Moving from npm to pnpm: deferred by the owner on 2026-10-05, and reversed by the
  owner on 2026-12-31. GitHub's Dependabot docs now list pnpm 7 to 12 (changelog of
  2026-10-20), which removes the blocker. The plan is
  [pnpm-migration/plan.md](../pnpm-migration/plan.md). The project stays on npm until
  that plan's pull request merges.
```

When the pnpm pull request merges, delete that item and add this paragraph at the end of the file, after the line `` live `/login` were checked live and are fine. ``:

```text
Closed on <merge date>: the move from npm to pnpm 12 (#<PR>). Install scripts of
dependencies are off unless `allowBuilds` in `pnpm-workspace.yaml` allows them, new
releases wait one day (`minimumReleaseAge: 1440`), and Dependabot's cooldown matches.
```

### `CLAUDE.md`

Lines 9 and 10, under **Workflow**. Current:

```text
- `test` runs `format:check`, `lint`, `npm test`, then `npm audit --audit-level=high`.
  Get all four passing before opening a PR. `npm run format` fixes formatting.
```

Replacement:

```text
- `test` runs `format:check`, `lint`, `pnpm test`, then `pnpm audit --audit-level high`.
  Get all four passing before opening a PR. `pnpm run format` fixes formatting.
```

Lines 12 and 13. Current:

```text
- Install with `npm ci`. After adding a dependency, read the lockfile diff for moved
  transitive packages: a devDependency once moved `mongodb` 6 → 7 under connect-mongo.
```

Replacement:

```text
- Install with `pnpm install --frozen-lockfile`. After adding a dependency, read the
  `pnpm-lock.yaml` diff for moved transitive packages: a devDependency once moved
  `mongodb` 6 → 7 under connect-mongo.
- A dependency runs its install script only if `allowBuilds` in `pnpm-workspace.yaml`
  sets it to `true`. An unlisted one fails the install. Ask Jordan before adding `true`.
```

### `README.md`

Line 17. Current:

```text
| Runtime | Node 24 (pinned in `.nvmrc`) |
```

Replacement:

```text
| Runtime | Node 24 (pinned in `.nvmrc`) |
| Package manager | pnpm 12 (pinned in `package.json`) |
```

Lines 27 and 28. Current:

```text
You need Node 24, a MongoDB database (a free Atlas cluster works) and the API keys
in the table below.
```

Replacement:

```text
You need Node 24, pnpm 12, a MongoDB database (a free Atlas cluster works) and the
API keys in the table below. Any pnpm 12 works: it switches to the version that
`package.json` pins.
```

Line 34. Current:

```text
npm ci
```

Replacement:

```text
pnpm install --frozen-lockfile
```

Line 36. Current:

```text
npm start                # http://localhost:3000
```

Replacement:

```text
pnpm start               # http://localhost:3000
```

Line 63. Current:

```text
npm test
```

Replacement:

```text
pnpm test
```

Lines 72 to 74. Current:

```text
npm run lint           # ESLint
npm run format:check   # Prettier, report only
npm run format         # Prettier, rewrite files
```

Replacement:

```text
pnpm run lint           # ESLint
pnpm run format:check   # Prettier, report only
pnpm run format         # Prettier, rewrite files
```

Line 78. Current:

```text
`npm audit --audit-level=high` in GitHub Actions. `main` only accepts pull
```

Replacement:

```text
`pnpm audit --audit-level high` in GitHub Actions. `main` only accepts pull
```

Line 93. Current:

```text
Render reads the Node version from `.nvmrc` and starts the app with `npm start`.
```

Replacement:

```text
Render reads the Node version from `.nvmrc`. Its build command runs the pinned pnpm
through `npx` with `install --frozen-lockfile --prod`, and it starts the app with
`npm start`.
```

Line 111. Current:

```text
public/vendor/ three.js, minified by `npm ci` (the postinstall script); not in git
```

Replacement:

```text
public/vendor/ three.js, minified by the postinstall script on every install; not in git
```

## Verification

- `pnpm install --frozen-lockfile` on a clean clone writes both files to `public/vendor/three/` on the Mac, in the sandbox, in CI and on the Render preview.
- `pnpm list --depth=0` matches the npm baseline, and `pnpm why mongodb` shows the same `mongodb` version.
- The CI `test` check is green, and `pnpm audit --audit-level high` passes in it.
- The CI run shows no warning that the mongod cache saved nothing.
- The Render preview serves `/vendor/three/three.module.js`, and the hero scene loads at 1280px.
- The first Dependabot run after the merge opens its pull requests against `pnpm-lock.yaml`, for versions at least a day old.

## Open questions

1. **How does Render install pnpm, and which versions does it support?** render.com and docs.render.com were blocked from this machine. A web search pointed at [render.com/docs/deploys][render-deploys] and [an article on pinning versions][render-article]. Neither page was read. The build command in step 7 does not depend on the answer.
2. **Does Render set `NODE_ENV=production` during the build?** It decides whether Render's `npm ci` installs devDependencies today. `--prod` in step 7 leaves them out either way.
3. **Can Render's build reach the npm registry for `npx`?** It runs `npm ci` today, which needs the same registry. The preview in step 7 answers this.
4. **Does a security fix under a day old get through?** Dependabot skips its cooldown and its `minimumReleaseAge` floor for security updates ([GitHub: cooldown][gh-cooldown], [dependabot-core][dbc]). But `pnpm install` in CI re-checks every lockfile entry against `minimumReleaseAge` ([pnpm: trustLockfile][pnpm-trustlockfile]). Expect such a pull request to fail CI until the version is a day old. To take it sooner, add that exact version to `minimumReleaseAgeExclude` ([pnpm: minimumReleaseAgeExclude][pnpm-mra-exclude]). Watch the first security update after the merge.
5. **The Dependabot changelog post of 2026-10-20 was not read.** blog.github.com and github.blog were blocked. The docs source confirms pnpm 7 to 12. The date comes from the post's URL as GitHub's docs cite it.
6. **Does Render's first pnpm build fail the release-age check?** Every package in the lockfile is older than a day today, so it should pass. A lockfile bump merged and deployed within a day of a release would fail the Render build for the same reason as question 4.
7. **Does Render turn on Corepack by itself when `package.json` has `packageManager`?** If it does, Corepack may run pnpm in place of the `npx` command. No Render source was readable. The preview's build log answers this.
8. **A hash suffix on `packageManager` is low risk for the `npx` command.** A value such as `pnpm@12.31.0+sha512.<hex>` still resolves to 12.31.0. npm's `npm-package-arg` parses it as a version, `semver.valid` returns `12.31.0`, and `npm-pick-manifest` picks 12.31.0, because semver ignores build metadata. The fact-check on 2027-01-01 tested this offline with npm's bundled modules, not against the registry. The Render preview confirms it if the field ever gains a hash.

## Rollback

Revert the merge commit on `main`. The transitional build command from step 7 runs `npm ci` when `pnpm-lock.yaml` is gone, so Render needs no change. If the final command from step 9 is already set, change it back to the transitional one.

## Sources

The pnpm.io links point at the docs source on GitHub, pinned to commit `0a48276`. pnpm.io serves the same files, but it was blocked from this machine. The docs.github.com links point at the github/docs source, pinned to `42fad8b`, for the same reason.

[pnpm-configuring]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/configuring.md?plain=1#L6-L12
[pnpm-global-config]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/configuring.md?plain=1#L36
[pnpm-semistrict]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/node-modules.md?plain=1#L519-L520
[pnpm-hoist]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/node-modules.md?plain=1#L406-L412
[pnpm-permissions]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/build.md?plain=1#L532-L558
[pnpm-audit-src]: https://github.com/pnpm/pnpm/blob/v12.31.0/pnpm/crates/cli/src/cli_args/audit/advisories.rs#L253-L264
[esbuild-fallback]: https://github.com/evanw/esbuild/blob/v0.28.2/lib/npm/node-install.ts#L269-L311
[dbc-detect]: https://github.com/dependabot/dependabot-core/blob/fab0c91f964bc7da6005aaefc9d69c2f670efc07/npm_and_yarn/lib/dependabot/npm_and_yarn/package_manager.rb#L97-L122
[dbc-fetch]: https://github.com/dependabot/dependabot-core/blob/fab0c91f964bc7da6005aaefc9d69c2f670efc07/npm_and_yarn/lib/dependabot/npm_and_yarn/file_fetcher.rb#L413-L418
[pnpm-env]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/configuring.md?plain=1#L62-L78
[pnpm-npmrc]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/npmrc.md?plain=1#L28-L42
[pnpm-ignorescripts]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/build.md?plain=1#L7-L17
[pnpm-verifydeps]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/build.md?plain=1#L417-L430
[pnpm-strict]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/build.md?plain=1#L438-L443
[pnpm-allowbuilds]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/build.md?plain=1#L445-L481
[pnpm-removed]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/build.md?plain=1#L504-L530
[pnpm-lifecycle]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/scripts.md?plain=1#L151-L156
[pnpm-mra]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/dependency-resolution.md?plain=1#L485-L503
[pnpm-mra-exclude]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/dependency-resolution.md?plain=1#L511-L546
[pnpm-mra-strict]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/dependency-resolution.md?plain=1#L589-L602
[pnpm-trustlockfile]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/dependency-resolution.md?plain=1#L648-L657
[pnpm-import]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/cli/import.md?plain=1#L6-L15
[pnpm-audit]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/cli/audit.md?plain=1#L20-L24
[pnpm-audit-level]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/cli/audit.md?plain=1#L71-L79
[pnpm-install-prereq]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/installation.md?plain=1#L6-L10
[pnpm-install-npm]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/installation.md?plain=1#L120-L135
[pnpm-compat]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/installation.md?plain=1#L141-L154
[pnpm-ci-corepack]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/continuous-integration.md?plain=1#L47-L51
[pnpm-ci-frozen]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/continuous-integration.md?plain=1#L76-L80
[pnpm-pm]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/package_json.md?plain=1#L143-L181
[pnpm-pmonfail]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/settings/cli.md?plain=1#L95-L107
[pnpm-lockfile]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs/lockfile.md?plain=1#L6-L15
[pnpm-docs-version]: https://github.com/pnpm/pnpm.io/blob/0a48276144edbcd50873896288b285c9c537b55f/docs-sync.json
[pnpm-release]: https://github.com/pnpm/pnpm/releases/tag/v12.31.0
[advisory]: https://github.com/advisories/GHSA-jg5c-8mvg-5wph
[esbuild-install]: https://github.com/evanw/esbuild/blob/v0.28.2/lib/npm/node-install.ts#L178-L199
[action-setup]: https://github.com/pnpm/action-setup/blob/5eea8caf49c844361c1e9ddc1324e179c54b58e9/README.md?plain=1#L63-L69
[action-setup-release]: https://github.com/pnpm/action-setup/releases/tag/v6.1.1
[setup-node-pnpm]: https://github.com/actions/setup-node/blob/ebcb37d84df9ac7f6d8499870d7b519060d3c7f1/docs/advanced-usage.md?plain=1#L310-L330
[node-corepack]: https://github.com/nodejs/node/blob/f92851d431d25b1683849bff2f102631375451c4/doc/changelogs/CHANGELOG_V25.md?plain=1#L1364
[gh-pm-table]: https://github.com/github/docs/blob/42fad8b6b5dc797ce1d89824228c5ef51e6b315e/data/reusables/dependabot/supported-package-managers.md?plain=1#L47
[gh-pm-pnpm]: https://github.com/github/docs/blob/42fad8b6b5dc797ce1d89824228c5ef51e6b315e/data/reusables/dependabot/supported-package-managers.md?plain=1#L226-L234
[gh-ecosystem]: https://github.com/github/docs/blob/42fad8b6b5dc797ce1d89824228c5ef51e6b315e/content/code-security/reference/supply-chain-security/dependabot-options-reference.md?plain=1#L603
[gh-cooldown]: https://github.com/github/docs/blob/42fad8b6b5dc797ce1d89824228c5ef51e6b315e/content/code-security/reference/supply-chain-security/dependabot-options-reference.md?plain=1#L183-L213
[gh-cooldown-table]: https://github.com/github/docs/blob/42fad8b6b5dc797ce1d89824228c5ef51e6b315e/content/code-security/reference/supply-chain-security/dependabot-options-reference.md?plain=1#L215-L292
[gh-feature]: https://github.com/github/docs/blob/42fad8b6b5dc797ce1d89824228c5ef51e6b315e/data/features/dependabot-npm12-pnpm11-pnpm12-bun14.yml
[gh-docs-commit]: https://github.com/github/docs/commit/cbd2e71bf68bad84fe9150104821d002d87af804
[gh-changelog]: https://blog.github.com/changelog/2026-10-20-dependabot-now-supports-npm-12-pnpm-11-and-12-and-bun-1-4/
[dbc]: https://github.com/dependabot/dependabot-core/blob/fab0c91f964bc7da6005aaefc9d69c2f670efc07/npm_and_yarn/lib/dependabot/npm_and_yarn/update_checker.rb#L655-L686
[render-deploys]: https://render.com/docs/deploys
[render-article]: https://render.com/articles/pinning-nodejs-python-ruby-versions
