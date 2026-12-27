const scopeKeys={
 root:['cycles','ccMax','cogMax','dup','unused','typeErrors','lint','lintWarnings','coverage','lcomMax','avgFanout','density','modularity'],
 dir:['cycles','ccMax','cogMax','dup','unused','typeErrors','lint','lintWarnings','coverage','lcomMax','fanin','fanout','instability','coupling','density','avgFanout','modularity'],
 file:['cycles','ccMax','cogMax','fileLines','dup','unused','typeErrors','lint','lintWarnings','coverage','lcomMax','fanin','fanout','instability','fnDensity'],
 class:['ccMax','cogMax','lcom4','methodCount','classFanIn','classFanOut','classInstability'],
 fn:['cc','cog','lines','params','nest','fnFanIn','fnFanOut']
};
const coverageKeys=['lines','statements','functions','branches'];
const statuses=['measured','not_applicable','not_measured'];
const ensure=(x,msg)=>{if(!x)throw Error('Snapshot contract: '+msg)};
function validateMetric(m,ctx){
 ensure(m&&statuses.includes(m.status),ctx+' invalid status');
 ensure(typeof m.tool==='string'&&m.tool&&typeof m.inputs==='object'&&Array.isArray(m.evidence)&&Array.isArray(m.limitations),ctx+' invalid provenance');
 if(m.status==='measured')ensure(typeof m.value==='number'&&Number.isFinite(m.value)&&m.reason===null,ctx+' invalid measured value');
 else ensure(m.value===null&&typeof m.reason==='string'&&m.reason.length,ctx+' missing reason');
}
function validateSnapshot(x){
 ensure(x?.schemaVersion==='1.0.0','unsupported schema version');
 ensure(x.analysis&&['verification','analysis'].includes(x.analysis.mode)&&Number.isFinite(Date.parse(x.analysis.measuredAt))&&x.analysis.tools,'missing analysis metadata');
 ensure(Array.isArray(x.scopes)&&Array.isArray(x.files)&&Array.isArray(x.classes)&&Array.isArray(x.functions),'missing scopes/source/symbols');
 const {inScope}=require('../scripts/scope.cjs');
 const files=new Map(x.files.map(f=>[f.path,f.source]));ensure(files.size===x.files.length&&[...files].every(([p,s])=>typeof p==='string'&&inScope(p)&&!p.split('/').some(part=>part==='..'||part===''||part==='.')&&!p.includes('\\')&&!p.includes(':')&&typeof s==='string'),'invalid file paths');
 const ids=new Set(x.scopes.map(s=>s.id));ensure(ids.size===x.scopes.length&&ids.has('root'),'duplicate or missing root scope');
 for(const s of x.scopes){
  const keys=scopeKeys[s.kind];ensure(keys&&keys.length===Object.keys(s.metrics).length&&keys.every(k=>k in s.metrics),'scope metric mismatch '+s.id);
  ensure(s.kind==='root'||s.kind==='dir'?s.paths.every(p=>files.has(p)):files.has(s.path||s.location?.path),'invalid scope reference '+s.id);
  for(const [k,m] of Object.entries(s.metrics))validateMetric(m,s.id+'/'+k);
  if(['root','dir','file'].includes(s.kind))for(const p of ['v8','istanbul'])for(const k of coverageKeys){const m=s.coverage?.[p]?.[k];validateMetric(m,s.id+'/'+p+'/'+k);if(m.status==='measured')ensure(m.inputs.total>0&&m.inputs.covered>=0&&m.inputs.covered<=m.inputs.total&&Math.abs(m.value-100*m.inputs.covered/m.inputs.total)<1e-8,'coverage arithmetic');}
 }
 ensure(Object.keys(x.graph).length>0&&x.issues&&x.sonar,'missing evidence');
 // Older snapshots may lack grouping; do not reconstruct group membership from flat blocks.
 if(x.sonar.duplicateGroups!==undefined){
  ensure(Array.isArray(x.sonar.duplicateGroups)&&x.sonar.duplicateGroups.every(g=>Array.isArray(g)&&g.length>0&&g.every(b=>typeof b.path==='string'&&Number.isInteger(b.startLine)&&Number.isInteger(b.endLine)&&b.startLine>0&&b.endLine>=b.startLine)),'invalid duplicate group');
  const blockKey=b=>JSON.stringify([b.path,b.startLine,b.endLine]);
  const grouped=new Set(x.sonar.duplicateGroups.flat().filter(b=>files.has(b.path)).map(blockKey)),flat=new Set(x.sonar.duplicateBlocks.map(blockKey));
  ensure(grouped.size===flat.size&&[...grouped].every(b=>flat.has(b)),'duplicate group locations do not match flat evidence');
 }
 return x;
}
module.exports={scopeKeys,coverageKeys,statuses,validateSnapshot,validateMetric};
