import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export async function sonarRequest(base,token,endpoint,query={},fetcher=fetch,wait=ms=>new Promise(r=>setTimeout(r,ms))){
 const url=new URL(endpoint,base.endsWith('/')?base:base+'/');for(const [k,v] of Object.entries(query))url.searchParams.set(k,String(v));
 for(let attempt=0;attempt<3;attempt++){
  let r;try{r=await fetcher(url,{headers:{Authorization:'Basic '+Buffer.from(token+':').toString('base64')},signal:AbortSignal.timeout(20000)});}catch(e){if(attempt===2)throw Error('Sonar connection failed: '+endpoint);await wait(500*(attempt+1));continue}
  if(r.ok)return await r.json();
  if(attempt<2&&(r.status===429||r.status>=500)){await wait(500*(attempt+1));continue}
  throw Error('Sonar '+endpoint+' returned HTTP '+r.status);
 }
}
export async function allPages(request,endpoint,query,field){
 const results=[];let first,expectedTotal;const ids=new Set();for(let p=1;p<=10000;p++){
  const data=await request(endpoint,{...query,p,ps:100});if(!Array.isArray(data[field]))throw Error('Invalid page: '+endpoint);
  first??=data;results.push(...data[field]);const total=data.paging?.total??data.total;
  if(!Number.isInteger(total)||total<0)throw Error('Missing pagination total: '+endpoint);
  expectedTotal??=total;if(total!==expectedTotal)throw Error('Pagination changed during collection: '+endpoint);
  for(const item of data[field]){if(!item.key||ids.has(item.key))throw Error('Duplicate or missing page item: '+endpoint);ids.add(item.key)}
  if(results.length===total)return {...first,[field]:results,paging:{pageIndex:1,pageSize:results.length,total}};
  if(!data[field].length||results.length>total)throw Error('Incomplete pagination: '+endpoint);
 }
 throw Error('Pagination limit exceeded');
}
export async function collectDuplication(request,components){
 const requested=[],failed=[],groups=new Map();
 const paths=new Map(components.filter(c=>c.qualifier==='FIL').map(c=>[c.key,c.path]));
 const known=new Set(paths.values());
 for(const f of components.filter(c=>c.qualifier==='FIL'&&Number(c.measures?.find(m=>m.metric==='duplicated_lines')?.value)>0)){
  requested.push(f.path);try{
   const d=await request('api/duplications/show',{key:f.key});
   if(!Array.isArray(d.duplications)||!d.files)throw Error('Invalid duplication response');
   for(const g of d.duplications){const blocks=g.blocks.map(b=>({path:paths.get(d.files[b._ref]?.key)??d.files[b._ref]?.name,startLine:b.from,endLine:b.from+b.size-1}));if(blocks.length<2||blocks.some(b=>!known.has(b.path)||!Number.isInteger(b.startLine)||!Number.isInteger(b.endLine)||b.startLine<1||b.endLine<b.startLine))throw Error('Invalid duplicate block');
    blocks.sort((a,b)=>a.path.localeCompare(b.path)||a.startLine-b.startLine||a.endLine-b.endLine);groups.set(JSON.stringify(blocks),blocks)}
  }catch(e){failed.push({path:f.path,reason:e.message})}
 }
 return {requested,failed,groups:[...groups.values()]}
}
async function main(){
 const host=process.env.SONAR_HOST_URL,token=process.env.SONAR_TOKEN,project=process.argv[2],out=process.argv[3]||'raw-results/sonar';
 if(!host||!token||!project)throw Error('Set SONAR_HOST_URL / SONAR_TOKEN and specify project key');
 await fs.mkdir(out,{recursive:true});const request=(e,q)=>sonarRequest(host,token,e,q);const write=(n,v)=>fs.writeFile(path.join(out,n+'.json'),JSON.stringify(v,null,2));
 const metrics='complexity,cognitive_complexity,duplicated_lines_density,duplicated_lines,lines,ncloc,functions,classes,coverage,line_coverage,branch_coverage';
 const errors={};let components;
 for(const [name,fn] of [
  ['measures',()=>request('api/measures/component',{component:project,metricKeys:metrics})],
  ['components',()=>allPages(request,'api/measures/component_tree',{component:project,metricKeys:metrics},'components')],
  // Dedicated single-project server: the previously tested componentKeys filter
  // could return an empty result incorrectly. Reject foreign project issues.
  ['issues',async()=>{const v=await allPages(request,'api/issues/search',{},'issues');if(v.issues.some(i=>i.project!==project))throw Error('Unexpected project issue');return v;}],
  ['system-status',()=>request('api/system/status')]
 ])try{const v=await fn();await write(name,v);if(name==='components')components=v.components}catch(e){errors[name]=e.message;await fs.rm(path.join(out,name+'.json'),{force:true})}
 if(components){const dup=await collectDuplication(request,components);await write('duplications-all',dup);if(dup.failed.length)errors.duplication='Some duplicate locations unavailable'}else await fs.rm(path.join(out,'duplications-all.json'),{force:true});
 await write('collector-status',errors);
 if(Object.keys(errors).length)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
