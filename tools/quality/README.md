# FE quality tooling (setup)

The dashboard and analyzer are independent from the deployed Next.js app. This
directory and generated artifacts are excluded from the production compilation
and Docker context. The root lockfile remains authoritative for service dependencies.

The runtime reference is Node 22.22.0 (.nvmrc); CI must record actual Node/npm
versions and dependency lock hashes. Production Docker keeps its existing base
image until a separate verified decision changes it.

The source universe is defined in config/scope.json: first-party production TS/TSX
in existing and future FSD roots. Test fixtures, generated files, declarations,
tooling and browser JS are excluded from these TS metrics. Type and lint validation
may additionally report files outside the metric universe, but they must not
silently enter production-scope metric totals. Any future change to the measurement
policy requires a new policy version and an explicit baseline decision.

Use node tools/quality/scripts/scope.cjs to inspect the tracked paths and
node --test tools/quality/tests/scope.test.cjs to check the policy.

No production account, database connection, cloud token or source-bearing
fixture result belongs in this directory.

## Verification

`Verify Frontend` runs on PRs to the integration, dev and migration branches.
It checks policy, lint, type checking (including Next route types), the existing
Vitest suite, the production build with CI-only public values, and formatting
of changed first-party files. It uploads separate diagnostics even if a check
fails, then fails closed if any required result failed or was missing. It does
not publish a dashboard snapshot and does not use the production environment.
Existing lint/test/type failures must be triaged before merging; this workflow
does not alter application code or erase existing quality debt.

Run `node --test tools/quality/tests/*.test.cjs` to verify the tooling logic.
The full service checks require installing the root lockfile and running them
in the documented Node environment. The GitHub runner is the CI authority.
Run npm run hooks once per developer clone to enable Husky. The hook checks staged code with ESLint and Prettier without rewriting files. Docker and CI do not install Git hooks.

### Measurement policy

ESLint rule violations are reported in full, without a numeric merge threshold.
The raw exit code is preserved as eslint-raw. The lint check requires a complete
report, matching counts, no fatal parse errors and a valid tool exit status.
Unit tests, build, type checks, changed-file formatting and evidence checks
remain blocking. No hosting or repository protection settings are changed.
