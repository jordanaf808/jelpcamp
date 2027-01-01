# Node 26: research

This document asks whether the app should move from Node 24 to Node 26, and when. Today `.nvmrc` pins `24.22.1` and `package.json` declares `"node": ">=22.12.0 <25"`. The short answer: move to Node 26 in its own pull request after the pnpm migration deploys cleanly, and bump Node 24 to its latest security release now.

- [Node 26: research](#node-26-research)
  - [Status](#status)
  - [Recommendation](#recommendation)
  - [Node 26 is the active LTS line, and Node 24 gets security fixes only](#node-26-is-the-active-lts-line-and-node-24-gets-security-fixes-only)
  - [No removal in Node 25 or 26 touches the app's code](#no-removal-in-node-25-or-26-touches-the-apps-code)
  - [Node 25 and later ship without Corepack](#node-25-and-later-ship-without-corepack)
  - [Every dependency accepts Node 26, and the checks pass on it](#every-dependency-accepts-node-26-and-the-checks-pass-on-it)
  - [Render is the unknown](#render-is-the-unknown)
  - [The case for and against](#the-case-for-and-against)
  - [Lines a Node 26 upgrade changes](#lines-a-node-26-upgrade-changes)
  - [Open questions](#open-questions)

## Status

- Written 2027-01-01 from `main` at `eaf5879`.
- Sources are the nodejs/node, nodejs/Release, nodejs/TSC and nodejs/corepack repositories on GitHub, the npm registry, and the GitHub repositories of esbuild, three, mongodb-memory-server, the MongoDB Node driver and pnpm. For Render, the only source is Render's render-oss/skills repository, because render.com was blocked.
- These hosts returned HTTP 403 "Approval required" from the sandbox proxy, so nothing here comes from them: `nodejs.org`, `render.com`, `www.mongodb.com`, `esbuild.github.io`, `threejs.org`, `typegoose.github.io` and `docs.github.com`.
- One check is a local run, not a source. [A local run on Node 26.15.1](#a-local-run-on-node-26151) says what was run and how it differs from CI and Render.

## Recommendation

1. **Bump `.nvmrc` to `24.24.0` now, in a pull request titled with `[render preview]`.** `24.22.1` misses two security releases. [24.22.3](https://github.com/nodejs/node/releases/tag/v24.22.3), on 2026-11-11, has nine High-rated fixes for seven distinct CVEs. [24.24.0](https://github.com/nodejs/node/releases/tag/v24.24.0), on 2026-12-09, fixes four more High CVEs. Most are in `http2` and `tls`. The app doesn't use `http2`, but it uses `tls` for its outbound calls to RIDB and MongoDB Atlas. I did not check each CVE against the app.
2. **Move to Node 26 as wave 5 of [the landing and show page plan](../landing-and-show-fixes/plan.md#order-of-work), straight after the pnpm migration deploys cleanly.** Use its own pull request, titled with `[render preview]`, and change only the lines in [Lines a Node 26 upgrade changes](#lines-a-node-26-upgrade-changes). Pin the newest 26.x release on that day. On 2027-01-01 that is [26.15.1](https://github.com/nodejs/node/releases/tag/v26.15.1).
3. **Merge it when three things hold.** The preview's build log shows Node 26 and pnpm installed without Corepack. The `test` check is green. The hero scene loads on the preview, which shows that the `postinstall` step built `public/vendor/three/`.

Nothing forces the move this quarter. Node 24 is supported until 2028-04-30. The reason to move soon is that it costs little now. The app uses no API that Node 25 or 26 removed, every dependency accepts Node 26, and three of the four CI checks passed on a local Node 26 run. The fourth, the audit step, didn't run. The wave 5 pull request's CI run covers it.

## Node 26 is the active LTS line, and Node 24 gets security fixes only

The dates below come from [nodejs/Release `schedule.json`](https://github.com/nodejs/Release/blob/main/schedule.json) and the table in [the nodejs/Release README](https://github.com/nodejs/Release/blob/main/README.md#release-schedule).

| Line | Status on 2027-01-01 | Active LTS from | Maintenance from | End of life |
| --- | --- | --- | --- | --- |
| 24 "Krypton" | Maintenance LTS | 2025-10-28 | 2026-10-20 | 2028-04-30 |
| 25 | End of life | never LTS | 2026-04-01 | 2026-06-01 |
| 26 "Lithium" | Active LTS | 2026-10-28 | 2027-10-20 | 2029-04-30 |
| 27 | Alpha | 2027-10-20 | none | 2030-04-30 |

- Node 26 entered LTS with [26.13.0 on 2026-10-28](https://github.com/nodejs/node/releases/tag/v26.13.0). That release changed only metadata from 26.12.1.
- In Maintenance, a line gets "critical bug fixes and security updates". In Active LTS, it also gets audited features and bug fixes. Both definitions are in [the Release README's "Release Phases"](https://github.com/nodejs/Release/blob/main/README.md#release-phases).
- Node 25 was an odd-numbered line, so it never became LTS and it is already end of life. [The same README section](https://github.com/nodejs/Release/blob/main/README.md#release-phases) says odd lines up to 26 were not promoted to LTS.
- From Node 27, every line becomes LTS and stays Active LTS for its whole 30 months. [The same section](https://github.com/nodejs/Release/blob/main/README.md#release-phases) describes the new schedule. Node 27 becomes LTS on 2027-10-20, six months before Node 24 reaches end of life.

## No removal in Node 25 or 26 touches the app's code

The semver-major changes are listed in [the 25.0.0 release notes](https://github.com/nodejs/node/releases/tag/v25.0.0) and [the 26.0.0 release notes](https://github.com/nodejs/node/releases/tag/v26.0.0). Breaking changes land in a line's .0.0 release. [The Release README](https://github.com/nodejs/Release/blob/main/README.md#release-phases) allows rare exceptions: a change needed for a critical security or bug fix can land in a Current or LTS line, as semver-minor. I searched the app's code and all of `node_modules`, except three's browser files, for each change below that could apply. The search ran on the lockfile at `eaf5879`.

| Change | Release | Used by the app or a dependency? |
| --- | --- | --- |
| `SlowBuffer` removed ([#58220](https://github.com/nodejs/node/pull/58220)) | 25.0.0 | No. `safe-buffer` calls `buffer.SlowBuffer` only on a Node without `Buffer.allocUnsafeSlow`. On Node 24 and 26 it re-exports `buffer` and never reaches that line. `safer-buffer/dangerous.js` line 54 also calls it, behind the same kind of check, and only `safer-buffer`'s own `tests.js` loads that file. |
| `fs.F_OK`, `fs.R_OK`, `fs.W_OK` and `fs.X_OK` removed ([#55862](https://github.com/nodejs/node/pull/55862)) | 25.0.0 | No matches. |
| `fs.rmdir` with `recursive` removed ([#58616](https://github.com/nodejs/node/pull/58616)) | 25.0.0 | No matches. |
| `process` `multipleResolves` event removed ([#58707](https://github.com/nodejs/node/pull/58707)) | 25.0.0 | No matches. |
| Invalid ports in legacy `url.parse()` reach end of life ([#58617](https://github.com/nodejs/node/pull/58617)) | 25.0.0 | The app's own code never calls `url.parse()`. |
| Web Storage on by default ([#57666](https://github.com/nodejs/node/pull/57666)). Without a storage file, `localStorage` is `undefined` ([#61333](https://github.com/nodejs/node/pull/61333)) | 25.0.0 and 26.0.0 | No server code reads `localStorage`. The matches are in `debug`'s browser build and in comments in `axios-cache-interceptor`. |
| `http` `writeHeader()` removed ([#60635](https://github.com/nodejs/node/pull/60635)) | 26.0.0 | No matches. |
| `_stream_wrap`, `_stream_readable` and the other `_stream_*` modules removed ([#60657](https://github.com/nodejs/node/pull/60657)) | 26.0.0 | No matches. |
| GCM auth tags shorter than 16 bytes need `authTagLength` ([DEP0182](https://github.com/nodejs/node/blob/v26.x/doc/api/deprecations.md#dep0182-short-gcm-authentication-tags-without-explicit-authtaglength), [#61084](https://github.com/nodejs/node/pull/61084)) | 26.0.0 | No. connect-mongo encrypts sessions through `kruptein`, which passes `authTagLength`. `dotenv` uses a 16-byte tag, and only for `.env.vault` files, which the app doesn't use. |
| `module.register()` runtime-deprecated ([DEP0205](https://github.com/nodejs/node/blob/v26.x/doc/api/deprecations.md#dep0205-moduleregister), [#62401](https://github.com/nodejs/node/pull/62401)) | 26.0.0 | No matches. |
| A readable stream reads one buffer at a time ([#60441](https://github.com/nodejs/node/pull/60441)) | 26.0.0 | This is a behaviour change, not a removal. The 161 tests, which cover HTTP responses and the session store, passed on 26.15.1. |

Neither list names a change aimed at Express 5, EJS, mongoose, connect-mongo, Passport, axios or helmet. Neither list has a `test_runner` change, so `node --test "tests/**/*.test.js"` runs as it does on Node 24.

### Linux binaries need libatomic

Since Node 25, the official Linux binaries are linked against libatomic. Some distributions need it installed separately. The note is in [the 26.13.0 release notes](https://github.com/nodejs/node/releases/tag/v26.13.0). Whether Render's build image and GitHub's `ubuntu-latest` runner have it is an [open question](#open-questions). The `[render preview]` build and the pull request's CI run answer it.

## Node 25 and later ship without Corepack

- Node 25.0.0 stopped distributing Corepack ([#57617](https://github.com/nodejs/node/pull/57617), listed in [the 25.0.0 release notes](https://github.com/nodejs/node/releases/tag/v25.0.0)). It was also removed from the release tarballs ([#59835](https://github.com/nodejs/node/pull/59835)).
- The decision was a vote of the Node.js Technical Steering Committee (TSC), which closed on 2025-03-19. The winning option was "Phase out later". Lines 25 and later ship no `corepack` executable. Existing lines and 24.x keep it as experimental. [The vote result](https://github.com/nodejs/TSC/pull/1697#issuecomment-2737093616) lists all five options and the ranking.
- Node's [distribution policy](https://github.com/nodejs/node/blob/main/doc/contributing/distribution.md#history) records it: "It is no longer distributed as of Node.js 25.0.0."
- Corepack still exists as an npm package. [Its README](https://github.com/nodejs/corepack#how-to-install) says it ships with Node "from version 14.19.0 up to (but not including) 25.0.0", and gives `npm install -g corepack` for later versions.
- The vote record gives the result and the options, not the reasons. I found no TSC document that states them.

For this app, any command that runs `corepack` fails on Node 26 unless something installs Corepack first. The pnpm plan already pins pnpm without Corepack. CI installs it with `pnpm/action-setup` ([pnpm plan, step 5](../pnpm-migration/plan.md#5-update-ci)), and Render runs it through `npx` ([pnpm plan, step 7](../pnpm-migration/plan.md#7-update-render)). So the pnpm setup doesn't change when Node moves to 26. Render's `npx` needs npm, and Node 26 still ships npm. [26.14.0](https://github.com/nodejs/node/releases/tag/v26.14.0) upgraded it to 11.21.3. pnpm 12 supports Node 26, according to [pnpm's compatibility table](https://github.com/pnpm/pnpm.io/blob/main/docs/installation.md#compatibility).

## Every dependency accepts Node 26, and the checks pass on it

Each `engines.node` value below is from the npm registry for the version in `package-lock.json`. No range excludes Node 26.

| Package | Version | `engines.node` |
| --- | --- | --- |
| express | 5.3.0 | [`>= 18`](https://registry.npmjs.org/express/5.3.0) |
| ejs | 6.0.1 | [`>=0.12.18`](https://registry.npmjs.org/ejs/6.0.1) |
| mongoose | 9.13.7 | [`>=20.19.0`](https://registry.npmjs.org/mongoose/9.13.7) |
| mongodb, the driver under mongoose and connect-mongo | 7.9.1 | [`>=20.19.0`](https://registry.npmjs.org/mongodb/7.9.1) |
| connect-mongo | 6.0.0 | [`>=20.8.0`](https://registry.npmjs.org/connect-mongo/6.0.0) |
| passport | 0.7.0 | [`>= 0.4.0`](https://registry.npmjs.org/passport/0.7.0) |
| passport-local-mongoose | 9.2.2 | [`>= 8.0.0`](https://registry.npmjs.org/passport-local-mongoose/9.2.2) |
| axios | 1.23.0 | [none declared](https://registry.npmjs.org/axios/1.23.0) |
| helmet | 8.3.1 | [`>=18.0.0`](https://registry.npmjs.org/helmet/8.3.1) |
| sanitize-html | 2.19.0 | [`>=22.12.0`](https://registry.npmjs.org/sanitize-html/2.19.0) |
| joi | 18.3.2 | [`>= 20`](https://registry.npmjs.org/joi/18.3.2) |
| esbuild | 0.28.2 | [`>=18`](https://registry.npmjs.org/esbuild/0.28.2) |
| three | 0.187.0 | [none declared](https://registry.npmjs.org/three/0.187.0) |
| mongodb-memory-server | 12.1.0 | [`>=20.19.0`](https://registry.npmjs.org/mongodb-memory-server/12.1.0) |
| eslint | 10.17.0 | [`^20.19.0 \|\| ^22.13.0 \|\| >=24`](https://registry.npmjs.org/eslint/10.17.0) |
| nock | 14.0.17 | [`>=18.20.0 <20 \|\| >=20.12.1`](https://registry.npmjs.org/nock/14.0.17) |

sanitize-html sets the floor of `>=22.12.0`. Commit `ec0292b` chose that floor when it pinned Node.

A declared range says what a package accepts, not what it tests. The MongoDB driver's [README](https://github.com/mongodb/node-mongodb-native/blob/v7.9.1/README.md#compatibility) points to a Node compatibility table on `www.mongodb.com`, which was blocked.

### esbuild

- esbuild 0.28.2 declares `"node": ">=18"` in [its `package.json`](https://github.com/evanw/esbuild/blob/v0.28.2/npm/esbuild/package.json).
- The `esbuild` npm package is a JavaScript wrapper around a native Go binary, which comes from a platform package such as `@esbuild/linux-x64`. [The same file](https://github.com/evanw/esbuild/blob/v0.28.2/npm/esbuild/package.json) lists the platform packages as `optionalDependencies`. Node runs only the wrapper.
- esbuild's CI sets up Node 16 and 18, not 26, in [`ci.yml` at v0.28.2](https://github.com/evanw/esbuild/blob/v0.28.2/.github/workflows/ci.yml). So no esbuild source says it was tested on Node 26. The local run below built both three files with it.

### three

Node never runs three's code. The `postinstall` script in `package.json` passes `three.module.js` and `three.core.js` to esbuild as input files, and the browser runs the output from `public/vendor/three/`. three 0.187.0 declares no `engines` field in [its `package.json`](https://github.com/mrdoob/three.js/blob/r187/package.json). Node 26 doesn't affect three.

### mongodb-memory-server and its `mongod` binary

- The package requires "NodeJS: 20.19.0+", according to [its README's requirements](https://github.com/typegoose/mongodb-memory-server/blob/v12.1.0/README.md#requirements). The same list names the Linux system needs: `lsb_release` or an `/etc/os-release` file, and `libcurl4`.
- `mongod` is a separate MongoDB server process. The package downloads it and starts it, as [the README's introduction](https://github.com/typegoose/mongodb-memory-server/blob/v12.1.0/README.md) says. It is not a Node addon, so Node's version doesn't change which binary it runs.
- The binary depends on the operating system and the CPU. [The supported systems guide](https://github.com/typegoose/mongodb-memory-server/blob/v12.1.0/docs/guides/supported-systems.md) maps each OS and architecture to a build.
- Version 12.1.0 downloads MongoDB 8.3.16 by default. The `DEFAULT_VERSION` constant is in [`resolveConfig.ts`](https://github.com/typegoose/mongodb-memory-server/blob/v12.1.0/packages/mongodb-memory-server-core/src/util/resolveConfig.ts#L46).
- The CI cache key for the binary hashes the lockfile, so a Node change alone keeps the cached binary.

### A local run on Node 26.15.1

On 2027-01-01 I ran the checks on Node 26.15.1 in a scratch copy of `main` at `eaf5879`, without `.env`.

- `node --test --test-concurrency=1 --test-timeout=30000 "tests/**/*.test.js"` passed 161 of 161 tests. It ran again with `--trace-deprecation` and printed no deprecation warnings. The two tests that start a child process use `process.execPath`, so they ran on Node 26 too.
- `eslint .` and `prettier --check .` passed.
- The `postinstall` esbuild command built `three.module.js` and `three.core.js` into `public/vendor/three/`.

This run differs from CI and Render in three ways.

- The Node binary was the Docker Hardened Images Debian package `nodejs-26` 26.15.1 for arm64, not the official x64 binary that `actions/setup-node` and Render use.
- `node_modules` was installed by npm on Node 24.22.1, not by a fresh install on Node 26. No package in it has a native `.node` addon, so a fresh install shouldn't differ.
- `node_modules` had npm's flat layout. Wave 5 runs on pnpm's layout, which differs. The root project sees only the dependencies it declares, and the other packages are hoisted into `node_modules/.pnpm/node_modules`, which pnpm does by default ([pnpm `hoist`](https://github.com/pnpm/pnpm.io/blob/main/docs/settings/node-modules.md#hoist)). This run is weaker evidence for that layout than the wave 5 CI run will be.
- The audit step didn't run, because the package has no npm or pnpm. By wave 5 the step is `pnpm audit --audit-level high`, as [the pnpm plan's CI step](../pnpm-migration/plan.md#5-update-ci) says.

## Render is the unknown

`render.com` was blocked, so no claim in this section comes from Render's docs.

- The message of commit `ec0292b`, dated 2026-09-05, gives Render's order for picking a Node version. It credits Render's docs only for the upper bound in `engines`, not for the order. The order is the `NODE_VERSION` environment variable, then `.node-version`, then `.nvmrc`, then `engines` in `package.json`. The README says Render reads `.nvmrc`. I could not confirm either against render.com today.
- Render's own agent skills repository, not its docs, says Render's Node runtime detects pnpm from `pnpm-lock.yaml` and gives `pnpm install --frozen-lockfile` as the build command. It also gives 24.14.1 as Render's default Node version. Both claims are in [`runtimes.md` in render-oss/skills](https://github.com/render-oss/skills/blob/89b397b4b77df99a32a669e9c69217288b95ecd8/skills/render-deploy/references/runtimes.md). It doesn't say how Render installs pnpm, whether it uses Corepack, or which pnpm version it picks.
- `docs/environment.md` on the owner's Mac says a `.nvmrc` change goes in a pull request titled with `[render preview]`. The preview's build log shows whether Render can install the new version before production depends on it. That build is the test for every Render question below.

## The case for and against

### For moving to Node 26

- **One more year of support.** Node 26 reaches end of life on 2029-04-30, against 2028-04-30 for Node 24 ([schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json)).
- **Bug fixes, not only security fixes.** Node 24 entered Maintenance on 2026-10-20. Node 26 stays in Active LTS until 2027-10-20 ([Release phases](https://github.com/nodejs/Release/blob/main/README.md#release-phases)).
- **The change is small.** No removed API is in use, every dependency accepts Node 26, and the local run passed the format check, the linter and the tests. The pull request changes four lines.
- **The pnpm plan already avoids Corepack.** Once pnpm is in, Node 26 changes nothing about how pnpm installs.

### Against moving now

- **Nothing in the app needs Node 26.** Temporal, V8 14.6 and Undici 8 are the headline changes in [26.0.0](https://github.com/nodejs/node/releases/tag/v26.0.0), and the app's code uses none of them.
- **Render is unconfirmed.** This research could not confirm that Render offers 26.15.1, how it installs pnpm, or whether its image has libatomic.
- **Node 27 is an alternative.** It becomes LTS on 2027-10-20 and stays Active LTS until 2030-04-30 ([schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json)). Waiting for it saves one upgrade. It also leaves the app on a security-only line for ten more months, with six months between Node 27's LTS start and Node 24's end of life. Upgrading to 26 soon costs less than that wait.

## Lines a Node 26 upgrade changes

This table is written against the end state of [the pnpm plan](../pnpm-migration/plan.md), because wave 4 changes some of these files first. Wave 4 adds a "Package manager" row to the README after line 17, adds `pnpm 12` to the README's "You need Node 24" sentence, adds `packageManager` to `package.json` and adds `pnpm/action-setup` to `ci.yml`. Those additions move line numbers, so the table gives the text to find, not a line number. Re-check each line at wave 5 against the merged pnpm change.

| File | Find | Replace with |
| --- | --- | --- |
| `.nvmrc` | `24.22.1`, or `24.24.0` after the bump in the recommendation | `26.15.1`, or the newest 26.x on the day |
| `package.json` | `"node": ">=22.12.0 <25"` | `"node": ">=22.12.0 <27"` |
| `README.md` | `` \| Runtime \| Node 24 (pinned in `.nvmrc`) \| `` | `` \| Runtime \| Node 26 (pinned in `.nvmrc`) \| `` |
| `README.md` | `You need Node 24, pnpm 12, a MongoDB database (a free Atlas cluster works) and the` | `You need Node 26, pnpm 12, a MongoDB database (a free Atlas cluster works) and the` |
| `CLAUDE.md` | Nothing. It names no Node version. | No change. |
| `.github/workflows/ci.yml` | `node-version-file: .nvmrc` | No change. CI reads the new `.nvmrc`. |

The `engines` change keeps the rule from commit `ec0292b`. The floor is the lowest version the dependencies accept, set by sanitize-html. The ceiling sits below the next major line, so an untested major can't arrive unannounced. pnpm only warns when the running Node doesn't match the project's `engines.node`, because `engineStrict` is off by default ([pnpm `engines`](https://github.com/pnpm/pnpm.io/blob/main/docs/package_json.md#engines), [pnpm `engineStrict`](https://github.com/pnpm/pnpm.io/blob/main/docs/settings/cli.md#enginestrict)). So a machine still on Node 24 keeps installing with either range.

Three more documents name the Node version. None of them needs a change for the upgrade to work.

- `docs/security-audit/audit-summary.md` line 21 is `` | Node on Render | 14, end of life, unpinned | 24, pinned in `.nvmrc` | ``. It records the state after the 2026 audit, so it can stay as it is.
- `docs/security-audit/security-audit.md` lines 728 and 935 name `24.14.1` and the `<25` range. They are the audit's historical record, so they stay as they are.
- `docs/environment.md` on the Mac says `.nvmrc` pins `24.22.1`. It also says "Node 26 is still 'Current' until it enters LTS", which stopped being true on 2026-10-28.

## Open questions

1. Does Render offer Node 26.15.1, and does it still pick the version in the order commit `ec0292b` records? The `[render preview]` build answers this. Render's docs page is `render.com/docs/node-version`, which was blocked.
2. How does Render install pnpm when `pnpm-lock.yaml` is present? Does it use Corepack, and which pnpm version does it pick? This decides whether the pnpm plan's build command works on Node 26 unchanged. render.com was blocked.
3. Do Render's build image and GitHub's `ubuntu-latest` runner have libatomic for the official Node 26 binary? The preview build and the pull request's CI run answer this.
4. Which Node versions has the MongoDB Node driver 7.x been tested on? The table is on `www.mongodb.com`, which was blocked. The driver declares `>=20.19.0`, and the tests passed on 26.15.1.
5. Why did the TSC vote to stop distributing Corepack? The vote record gives the options and the result only.
