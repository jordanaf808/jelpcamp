# Wandur (YelpCamp v12)

Express 5 + EJS over the RIDB API. Stack, env vars, layout and scripts: README.md.
Render deploys by hand from `main`, so a merge is not a deploy.

## Workflow

- Branch from an up-to-date `main`. Merge only when the required `test` check is green.
- `test` runs `format:check`, `lint`, `npm test`, then `npm audit --audit-level=high`.
  Get all four passing before opening a PR. `npm run format` fixes formatting.
- Add new CI checks as steps of the `test` job. The ruleset requires only that job.
- Install with `npm ci`. After adding a dependency, read the lockfile diff for moved
  transitive packages: a devDependency once moved `mongodb` 6 → 7 under connect-mongo.

## Browser code and the CSP

- Page JavaScript lives in `public/js/` as classic `.js` scripts, loaded with
  `<script src>`. The exception is the hero scene: `wandurCampsite.js` loads its `.mjs`
  modules with `import()`. Views carry no inline `<script>` and no `style="..."`.
- An external script is allowed by its full file URL in `scriptSrcUrls` (app.js).
  jsDelivr and cdnjs are never allowed as whole hosts. `tests/csp.test.js` checks pages
  against that list; `tests/inlineScripts.test.js` checks form pages for inline script.

## Tests

- Load the app only through `tests/setup.js`. It sets `MONGO_URI` to an in-memory server
  before `app.js` runs dotenv, and dotenv fills any variable not already set. Any other
  path to the app reaches the database in `.env`.
- RIDB calls are mocked with nock. Fixtures are in `tests/fixtures/`.

## Docs

- Before security, auth or dependency work, read `docs/security-audit/audit-summary.md` (the open
  backlog). `docs/security-audit/security-audit.md` is the full record.
- Feature plans live in `docs/<feature>/plan.md`.
- Propose edits to `docs/security-audit/security-audit.md`, `docs/security-audit/audit-summary.md` and README.md in
  chat with exact lines. Jordan approves them.
- Docs record that a secret was found, where, and when it was rotated, never its value.
