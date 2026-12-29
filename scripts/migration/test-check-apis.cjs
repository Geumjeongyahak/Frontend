/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { generate, validateMaps, expectedIds } = require("./check-apis.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */

const root = process.cwd();
const expected = generate(root);
const actual = JSON.parse(fs.readFileSync(path.join(root, "docs/migration/api-map.json"), "utf8"));
const states = JSON.parse(
  fs.readFileSync(path.join(root, "docs/migration/state-map.json"), "utf8"),
);

test("all business API and state references match the source", () => {
  assert.equal(expectedIds.length, 35);
  assert.deepEqual(validateMaps(root, actual, states, expected), []);
});

test("missing API endpoints and state records are detected", () => {
  const broken = structuredClone(actual);
  delete broken.modules.auth.functions.login;
  const missing = structuredClone(states);
  delete missing.businesses.B07;
  const errors = validateMaps(root, broken, missing, expected);
  assert.ok(errors.includes("API map differs from source"));
  assert.ok(errors.includes("Missing state evidence: B07"));
});

test("missing source evidence and unknown business IDs are detected", () => {
  const broken = structuredClone(states);
  broken.businesses.A01.refs.push("missing-source.ts");
  broken.businesses.Z99 = broken.businesses.A01;
  const errors = validateMaps(root, actual, broken, expected);
  assert.ok(errors.includes("Missing reference: missing-source.ts"));
  assert.ok(errors.includes("Unknown state: Z99"));
});
