const test = require("node:test");
const assert = require("node:assert/strict");
const {validateLint} = require("../scripts/validate-lint.cjs");
test("reports findings and rejects fatal errors, incomplete reports and tool failures", () => {
  const row = {filePath:"app/page.tsx", fatalErrorCount:0,errorCount:1,warningCount:0,messages:[{severity:2}]};
  const paths=[row.filePath];
  assert.ok(validateLint(1,[row],paths));
  for(const code of [0,2,127]) assert.ok(!validateLint(code,[row],paths));
  assert.ok(!validateLint(1,[{...row,fatalErrorCount:1}],paths));
  assert.ok(!validateLint(1,[],paths));
  assert.ok(!validateLint(1,[row,row],paths));
});
