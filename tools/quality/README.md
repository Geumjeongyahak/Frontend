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
