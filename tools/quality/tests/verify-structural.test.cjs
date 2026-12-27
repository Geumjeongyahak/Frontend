const {test}=require('node:test');
const assert=require('node:assert/strict');
const {failedTools,required}=require('../scripts/verify-structural.cjs');

test('a tool failure is not treated as a quality finding or a zero',()=>{
  const tools=Object.fromEntries(required.map(key=>[key,{status:'success'}]));
  assert.deepEqual(failedTools({analysis:{tools}}),[]);
  tools.dependencies.status='failed';
  delete tools.knip;
  assert.deepEqual(failedTools({analysis:{tools}}),['dependencies','knip']);
});
