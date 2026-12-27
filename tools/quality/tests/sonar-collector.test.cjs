const {test}=require('node:test');
const assert=require('node:assert/strict');

test('Sonar pagination checks completeness and duplicate keys',async()=>{
  const {allPages}=await import('../analyzer/sonar-collector.mjs');
  const request=async(_,q)=>({components:[{key:`file:${q.p}`}],paging:{total:2}});
  assert.equal((await allPages(request,'components',{},'components')).components.length,2);
  await assert.rejects(allPages(async()=>({components:[{key:'same'}],paging:{total:2}}),'components',{},'components'),/Duplicate/);
  await assert.rejects(allPages(async(_,q)=>({components:[{key:`file:${q.p}`}],paging:{total:q.p+1}}),'components',{},'components'),/changed/);
});

test('Sonar duplication preserves block grouping and marks failures',async()=>{
  const {collectDuplication}=await import('../analyzer/sonar-collector.mjs');
  const components=['a.ts','b.ts'].map(p=>({qualifier:'FIL',key:p,path:p,measures:[{metric:'duplicated_lines',value:'3'}]}));
  const data={duplications:[{blocks:[{_ref:'a',from:1,size:3},{_ref:'b',from:4,size:3}]}],files:{a:{name:'a.ts'},b:{name:'b.ts'}}};
  const result=await collectDuplication(async()=>data,components);
  assert.deepEqual(result.requested,['a.ts','b.ts']);
  assert.deepEqual(result.groups,[[{path:'a.ts',startLine:1,endLine:3},{path:'b.ts',startLine:4,endLine:6}]]);
  const failed=await collectDuplication(async()=>{throw Error('timeout')},components);
  assert.equal(failed.failed.length,2);
  assert.equal(failed.groups.length,0);
});

test('Sonar resolves duplicate basenames by component key and rejects foreign blocks',async()=>{
  const {collectDuplication}=await import('../analyzer/sonar-collector.mjs');
  const components=['a/page.ts','b/page.ts'].map(path=>({qualifier:'FIL',key:'p:'+path,path,measures:[{metric:'duplicated_lines',value:'3'}]}));
  const data={duplications:[{blocks:[{_ref:'a',from:1,size:3},{_ref:'b',from:4,size:3}]}],files:{a:{key:'p:a/page.ts',name:'page.ts'},b:{key:'p:b/page.ts',name:'page.ts'}}};
  const result=await collectDuplication(async()=>data,components);
  assert.deepEqual(result.groups[0].map(b=>b.path),['a/page.ts','b/page.ts']);
  data.files.b.key='outside';
  assert.equal((await collectDuplication(async()=>data,components)).failed.length,2);
});
