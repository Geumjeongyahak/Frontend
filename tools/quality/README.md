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

## Coverage

Run `npm run test:coverage` (V8), then
`node tools/quality/scripts/validate-coverage.cjs v8`. The validator checks the
tracked production scope, per-file statement/function/branch/line hit-map counts,
and the aggregate. Failed tests, missing files or inconsistent reports must not
be represented as measured coverage. The report input is independent of the
ordinary Vitest invocation; no threshold is imposed while acquiring the baseline.

Both providers are locked to Vitest 4.1.4. Set QUALITY_COVERAGE_PROVIDER=istanbul to run Istanbul and pass istanbul to the validator.

Run npm run hooks once per developer clone to enable Husky. Docker and CI do not install hooks.

## Structural analyzer integration (verification)

The TypeScript parser and type checker use the service's locked TypeScript.
The independent analyzer lock includes the structural tools only. The service never imports these
dependencies and its own Vitest version remains authoritative. The analyzer
uses ESLint classic complexity, SonarJS cognitive complexity, Knip and
dependency-cruiser. Its graph is restricted to tracked production source from the
scope policy, not an FSD-specific layout. Knip treats Next routes and tests as
entrypoints; inferred unused code is a static finding, not proof of dead code.

`collect-structural.cjs` records the service and analyzer tool versions, the
source scope, commit identity and structured diagnostics. The analyzer carries
forward measured, not-applicable and not-measured outcomes; it rejects a source
universe that disagrees with the TypeScript program. Verification artifacts
must not be promoted to branch history. The Sonar collector and complete
provider verification remain separate setup steps.

## SonarQube

The CI script starts the previously verified Community Build server digest with
its own ephemeral PostgreSQL database and generated credentials. The runner
binds the Sonar HTTP port to loopback; PostgreSQL is not published. The scanner
receives exactly the tracked TypeScript/TSX source list, mounts the checkout
read-only, and uses a disposable working directory. The converter checks file
scope and duplication evidence. No production Sonar project or database is used.

The server, PostgreSQL 16 and scanner images use immutable registry digests.
CI records the pulled digests and validates the server version before analysis.

## Snapshot validation

Run `node tools/quality/scripts/verify-structural.cjs` after conversion. It checks
the 31 metric keys by scope, recalculates counts and graph measures, reconciles
both coverage providers with the hit maps, and compares the union of duplicate
line ranges with Sonar file totals. Missing providers, mismatched versions and
unmeasured required metrics fail verification. An empty denominator is a valid
not-applicable result.

For an official analysis, set `QUALITY_MODE=analysis` and `QUALITY_BRANCH` during
collection, use `--mode analysis` for both conversion and verification and supply
the Playwright JSON reporter output from the same checkout at
`.quality-results/browser/results.json`. The verifier checks the Git head,
branch and Actions run ID. Only passing cases are summarized. Verification
snapshots, raw logs and browser attachments must never become official history.
### Measurement policy

ESLint rule violations are reported in full, without a numeric merge threshold.
The raw exit code is preserved as eslint-raw. The lint check requires a complete
report, matching counts, no fatal parse errors and a valid tool exit status.
Unit tests, build, type checks, changed-file formatting and evidence checks
remain blocking. No hosting or repository protection settings are changed.
