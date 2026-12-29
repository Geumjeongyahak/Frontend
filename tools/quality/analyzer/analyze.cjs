const fs = require('node:fs');
const path = require('node:path');
const {createRequire} = require('node:module');
const fixture = path.resolve(process.argv[2] || 'fixture');
const output = path.resolve(process.argv[3] || 'raw-results');
const req = createRequire(path.join(fixture,'package.json'));
const ts = req('typescript');
const {ESLint} = require('eslint');
const tseslint = require('typescript-eslint');
const sonarjs = require('eslint-plugin-sonarjs');
const {policy,trackedSources}=require('../scripts/scope.cjs');
const options=Object.fromEntries(process.argv.slice(4).reduce((a,v,i,arr)=>v.startsWith('--')?[...a,[v.slice(2),arr[i+1]&&!arr[i+1].startsWith('--')?arr[i+1]:true]]:a,[]));
const errors={}; const toolStatus={};
function read(file,validate=x=>x!=null,fallback=null){try{const data=JSON.parse(fs.readFileSync(path.join(output,file),'utf8'));if(!validate(data))throw Error('Invalid or incomplete payload');return data;}catch(e){errors[file]=e.message;return fallback;}}
const meta=read('metadata.json')||{};
const head=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:fixture,encoding:'utf8'}).trim();
if(!['verification','analysis'].includes(options.mode))throw Error('Specify --mode verification or --mode analysis');
if(options.mode==='analysis'&&(meta.mode!=='analysis'||meta.commit!==head||meta.measurementPolicy!==policy.version||!meta.branch||!meta.runId||!Number.isFinite(Date.parse(meta.generatedAt))))throw Error('Missing or mismatched measurement identity');
const exits=Object.fromEntries((fs.existsSync(path.join(output,'exit-codes.txt'))?fs.readFileSync(path.join(output,'exit-codes.txt'),'utf8'):'').trim().split(/\r?\n/).filter(Boolean).map(l=>l.split('=').map(x=>x.trim())));
const health=(key,ok,reason='')=>{toolStatus[key]={status:ok?'success':'failed',reason:ok?null:reason||'Missing, incomplete or invalid tool result'};return ok};
const okayExit=(name,allowed)=>exits[name]!==undefined&&allowed.includes(Number(exits[name]));
const toolMetric=(key,m)=>toolStatus[key]?.status==='success'?m:unavailable(m.tool,toolStatus[key]?.reason||'Tool unavailable');
const write = (file,data) => fs.writeFileSync(path.join(output,file),JSON.stringify(data,null,2));
const unique = a => [...new Set(a)];
const slash = p => p.replaceAll('\\','/');
const rel = p => typeof p==='string'?slash(path.relative(fixture,path.resolve(fixture,p))):'';
const tracked=new Set(trackedSources(fixture));
if(options.mode==='analysis'&&(!Array.isArray(meta.scope)||meta.scope.length!==tracked.size||[...tracked].some(p=>!meta.scope.includes(p))))throw Error('Measurement source scope differs from checkout');
const inScope = p => tracked.has(p);
const divide = (n,d) => d? n/d : null;

const loc = (f,n) => {const a=f.getLineAndCharacterOfPosition(n.getStart(f)),b=f.getLineAndCharacterOfPosition(n.getEnd());return {path:rel(f.fileName),startLine:a.line+1,startColumn:a.character+1,endLine:b.line+1,endColumn:b.character+1}};
const metric=(value,tool,inputs={},evidence=[],reason=null,limitations=[])=>({status:value===null?'not_applicable':'measured',value,tool,inputs,evidence,reason:value===null?(reason||'No eligible denominator or entity'):null,limitations});
const unavailable=(tool,reason)=>({...metric(null,tool,{},[],reason),status:'not_measured'});
const edge=(from,to,location,kind)=>({from,to,location,kind});
function scc(ids,edges){
 const a=new Map(ids.map(k=>[k,[]]));for(const e of edges)if(a.has(e.from)&&a.has(e.to))a.get(e.from).push(e.to);
 let index=0,stack=[],seen=new Map(),low=new Map(),active=new Set(),groups=[];
 function visit(v){seen.set(v,index);low.set(v,index++);stack.push(v);active.add(v);for(const w of a.get(v)){if(!seen.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)))}else if(active.has(w))low.set(v,Math.min(low.get(v),seen.get(w)))}if(low.get(v)===seen.get(v)){let w,g=[];do{w=stack.pop();active.delete(w);g.push(w)}while(w!==v);groups.push(g.sort())}}
 for(const v of ids)if(!seen.has(v))visit(v);return groups;
}
function components(ids,edges){const graph=new Map(ids.map(x=>[x,new Set()]));for(const [a,b] of edges){graph.get(a)?.add(b);graph.get(b)?.add(a)}let result=[],seen=new Set();for(const a of ids){if(seen.has(a))continue;const q=[a],g=[];seen.add(a);while(q.length){const v=q.pop();g.push(v);for(const w of graph.get(v))if(!seen.has(w)){seen.add(w);q.push(w)}}result.push(g)}return result}
const pairs=edges=>[...new Map(edges.map(e=>[JSON.stringify([e.from,e.to]),e])).values()];
function modularity(ids,edges){
 const E=pairs(edges.filter(e=>e.from!==e.to)),m=E.length;
 if(ids.length<2||!m)return {value:null,groups:[]};
 let groups=ids.map((id,i)=>({id:i,files:[id],out:0,in:0,inside:0}));
 const byFile=new Map(ids.map((id,i)=>[id,groups[i]])),between=new Map();
 const key=(i,j)=>i+','+j;
 for(const e of E){const a=byFile.get(e.from),b=byFile.get(e.to);a.out++;b.in++;between.set(key(a.id,b.id),(between.get(key(a.id,b.id))||0)+1)}
 const count=(a,b)=>between.get(key(a.id,b.id))||0;
 let nextId=ids.length;
 while(true){let best=0,I=-1,J=-1;for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){const a=groups[i],b=groups[j];const gain=(count(a,b)+count(b,a))/m-(a.out*b.in+b.out*a.in)/(m*m);if(gain>best+1e-12){best=gain;I=i;J=j}}
 if(I<0)break;
 const a=groups[I],b=groups[J],c={id:nextId++,files:a.files.concat(b.files),out:a.out+b.out,in:a.in+b.in,inside:a.inside+b.inside+count(a,b)+count(b,a)};
 const rest=groups.filter((_,i)=>i!==I&&i!==J);
 for(const d of rest){between.set(key(c.id,d.id),count(a,d)+count(b,d));between.set(key(d.id,c.id),count(d,a)+count(d,b));between.delete(key(a.id,d.id));between.delete(key(d.id,a.id));between.delete(key(b.id,d.id));between.delete(key(d.id,b.id))}
 between.delete(key(a.id,b.id));between.delete(key(b.id,a.id));groups=rest.concat(c)
 }
 return {value:groups.reduce((sum,g)=>sum+g.inside/m-g.out*g.in/(m*m),0),groups:groups.map(g=>g.files)};
}
async function main(){
 const c=ts.readConfigFile(path.join(fixture,'tsconfig.json'),ts.sys.readFile);
 if(c.error)throw Error(ts.flattenDiagnosticMessageText(c.error.messageText,'\n'));
 const p=ts.parseJsonConfigFileContent(c.config,ts.sys,fixture,undefined,path.join(fixture,'tsconfig.json'));
 if(p.errors.length)throw Error(p.errors.map(x=>ts.flattenDiagnosticMessageText(x.messageText,'\n')).join('\n'));
 const program=ts.createProgram(p.fileNames,p.options),checker=program.getTypeChecker();
 const files=program.getSourceFiles().filter(f=>!f.isDeclarationFile&&inScope(rel(f.fileName))).sort((a,b)=>rel(a.fileName).localeCompare(rel(b.fileName)));
 const paths=files.map(f=>rel(f.fileName)),fileSet=new Set(paths),funcs=[],classes=[],nodes=new Map(),classNodes=new Map(),calls=[],classEdges=[],unresolved=[],imports=[];
 if(!tracked.size||paths.length!==tracked.size)throw Error('TypeScript program does not match tracked production scope: '+[...tracked].filter(p=>!fileSet.has(p)).join(', '));
 const propertyHeads=new Map();
 const isFunction=n=>!!n.body&&(ts.isFunctionDeclaration(n)||ts.isFunctionExpression(n)||ts.isArrowFunction(n)||ts.isMethodDeclaration(n)||ts.isConstructorDeclaration(n)||ts.isGetAccessorDeclaration(n)||ts.isSetAccessorDeclaration(n));
 const ancestor=(n,pred)=>{for(let x=n.parent;x;x=x.parent)if(pred(x))return x;return null;};
 const name=n=>n.name?.getText(n.getSourceFile())??(ts.isConstructorDeclaration(n)?'constructor':n.parent?.name?.getText(n.getSourceFile())??'(anonymous)');
 for(const f of files){function visit(n){
   if(ts.isClassDeclaration(n)||ts.isClassExpression(n)){let location=loc(f,n),id=location.path+':'+location.startLine+':'+location.startColumn+':class';let x={id,name:name(n),location,methods:[]};classes.push(x);classNodes.set(n,x)}
   if(isFunction(n)){const location=loc(f,n),id=location.path+':'+location.startLine+':'+location.startColumn+':function';let owner=classNodes.get(ancestor(n,x=>classNodes.has(x)));const method=ts.isMethodDeclaration(n)&&owner&&n.parent===ancestor(n,x=>classNodes.has(x));let x={id,name:name(n),location,owner:owner?.id??null,method:!!method,parameters:n.parameters.length,lines:location.endLine-location.startLine+1,nesting:0,fieldSymbols:[],controlLocations:[],cc:null,cog:null,complexityEvidence:{}};if(ts.isPropertyAssignment(n.parent)&&n.parent.initializer===n)propertyHeads.set(x.id,loc(f,n.parent));funcs.push(x);nodes.set(n,x);if(method)owner.methods.push(id)}
   ts.forEachChild(n,visit);
 }visit(f)}
 const fields=new Map(),fieldId=s=>{const d=s?.valueDeclaration||s?.declarations?.[0];if(!d)return null;return rel(d.getSourceFile().fileName)+':'+d.getStart()+':'+s.getName()};
 const symAt=n=>{let s=checker.getSymbolAtLocation(n);if(s&&s.flags&ts.SymbolFlags.Alias)s=checker.getAliasedSymbol(s);return s};
 const targetClass=n=>{const s=symAt(n);return s?.declarations?.map(x=>classNodes.get(x)).find(Boolean)};
 const targetFunc=n=>{const d=checker.getResolvedSignature(n)?.declaration;if(!d)return null;return nodes.get(d)||nodes.get((symAt(n.expression)?.valueDeclaration))};
 const control=n=>ts.isIfStatement(n)||ts.isForStatement(n)||ts.isForOfStatement(n)||ts.isForInStatement(n)||ts.isWhileStatement(n)||ts.isDoStatement(n)||ts.isSwitchStatement(n)||ts.isCatchClause(n)||ts.isConditionalExpression(n);
 for(const f of files){function scan(n){
   const from=nodes.get(ancestor(n,x=>nodes.has(x))),fromClass=classNodes.get(ancestor(n,x=>classNodes.has(x))),location=loc(f,n);
   if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)&&n.moduleSpecifier){const spec=n.moduleSpecifier;if(spec&&ts.isStringLiteralLike(spec))imports.push({path:rel(f.fileName),specifier:spec.text,location})}
   if(ts.isCallExpression(n)){
    if(n.expression.kind===ts.SyntaxKind.ImportKeyword||ts.isIdentifier(n.expression)&&n.expression.text==='require'){
      const spec=n.arguments[0];
      if(spec&&ts.isStringLiteralLike(spec))imports.push({path:rel(f.fileName),specifier:spec.text,location});
    }
    const to=targetFunc(n);if(from&&to)calls.push(edge(from.id,to.id,location,'resolved-call'));
    else if(from){const d=checker.getResolvedSignature(n)?.declaration;unresolved.push({from:from.id,location,expression:n.expression.getText(f),reason:d&&d.getSourceFile().isDeclarationFile?'external_or_declaration':'no_internal_body_resolved'})}
    if(fromClass&&to?.owner&&to.owner!==fromClass.id)classEdges.push(edge(fromClass.id,to.owner,location,'method-call'))
   }
   if(fromClass&&(ts.isNewExpression(n)||ts.isTypeReferenceNode(n)||ts.isExpressionWithTypeArguments(n))){
    const t=targetClass(ts.isTypeReferenceNode(n)?n.typeName:n.expression);if(t&&t.id!==fromClass.id)classEdges.push(edge(fromClass.id,t.id,location,ts.isNewExpression(n)?'new':ts.isTypeReferenceNode(n)?'type-reference':'heritage'))
   }
   if(from&&from.method&&ts.isPropertyAccessExpression(n)&&n.expression.kind===ts.SyntaxKind.ThisKeyword){
    const s=symAt(n.name),decl=s?.valueDeclaration;if(decl&&(ts.isPropertyDeclaration(decl)||ts.isParameter(decl))&&!decl.modifiers?.some(m=>m.kind===ts.SyntaxKind.StaticKeyword)){const id=fieldId(s);if(id){from.fieldSymbols.push(id);fields.set(id,{name:s.getName(),location:loc(decl.getSourceFile(),decl)})}}
   }
   if(control(n)&&from){let depth=1;for(let a=n.parent;a&&!nodes.has(a);a=a.parent)if(control(a))depth++;from.nesting=Math.max(from.nesting,depth);from.controlLocations.push({...location,kind:ts.SyntaxKind[n.kind],depth})}
   ts.forEachChild(n,scan)
 }scan(f)}
 for(const x of funcs)x.fieldSymbols=unique(x.fieldSymbols);
 // Measure each function with established ESLint rules, separate from policy lint.
 const eslint=new ESLint({cwd:fixture,overrideConfigFile:true,overrideConfig:[{files:['**/*.{ts,tsx}'],languageOptions:{parser:tseslint.parser,parserOptions:{ecmaVersion:'latest',sourceType:'module',ecmaFeatures:{jsx:true}}},plugins:{sonarjs:sonarjs.default||sonarjs},rules:{complexity:['error',{max:0,variant:'classic'}],'sonarjs/cognitive-complexity':['error',0]}}]});
 // lintText avoids interpreting Next.js dynamic route brackets as glob syntax.
 let reports=[];try {for(const f of files)reports.push(...await eslint.lintText(f.text,{filePath:rel(f.fileName)}));health('complexity',reports.length===paths.length&&paths.every(p=>reports.some(r=>rel(r.filePath)===p))&&!reports.some(r=>r.messages.some(m=>m.fatal||m.ruleId===null)),'Complexity parser failed or scope incomplete');write('complexity-eslint.json',reports);}catch(e){health('complexity',false,e.message);}
 const unmapped=[];
 const contains=(l,m)=>(m.line>l.startLine||m.line===l.startLine&&m.column>=l.startColumn)&&(m.line<l.endLine||m.line===l.endLine&&m.column<=l.endColumn);
 for(const r of reports){const f=rel(r.filePath),local=funcs.filter(x=>x.location.path===f);if(r.messages.some(m=>m.fatal)){unmapped.push({path:f,reason:'fatal parser error'});continue}
   for(const m of r.messages){
    let key=m.ruleId==='complexity'?'cc':m.ruleId==='sonarjs/cognitive-complexity'?'cog':null;if(!key)continue;
    if(key==='cc'&&/^(class field initializer|class static block)\b/i.test(m.message))continue;
    const match=key==='cc'?m.message.match(/complexity of (\d+)/i):m.message.match(/complexity from (\d+) to/i);
    if(!match){unmapped.push({path:f,...m});continue}
    const candidates=local.filter(x=>contains(key==='cc'&&propertyHeads.has(x.id)?propertyHeads.get(x.id):x.location,m)).sort((a,b)=>a.lines-b.lines||(a.location.endColumn-a.location.startColumn)-(b.location.endColumn-b.location.startColumn));
    if(!candidates.length){unmapped.push({path:f,...m});continue}
    const fn=candidates[0];
    if(fn[key]!==null){unmapped.push({path:f,...m,reason:'multiple findings mapped to one function'});continue}
    fn[key]=Number(match[1]);fn.complexityEvidence[key]={path:f,startLine:m.line,startColumn:m.column,endLine:m.endLine??m.line,endColumn:m.endColumn??m.column,rule:m.ruleId,message:m.message};
   }
   // A zero threshold emits only positive cognitive scores. Mark zero only for
   // ordinary function-like bodies in successfully parsed files with no ambiguous finding.
   if(!unmapped.some(x=>x.path===f))for(const fn of local)if(fn.cog===null&&fn.cc!==null){fn.cog=0;fn.complexityEvidence.cog={...fn.location,rule:'sonarjs/cognitive-complexity',message:'No positive score reported at threshold 0; function identified by separate complexity rule'}}
 }
 if(unmapped.length||funcs.some(f=>f.cc===null||f.cog===null))health('complexity',false,'Incomplete mapping between ESLint findings and TypeScript functions');
 const dep=read('dependencies.json',x=>Array.isArray(x.modules)&&x.modules.every(m=>Array.isArray(m.dependencies)),{modules:[]});
 const lint=read('eslint.json',x=>Array.isArray(x)&&x.every(f=>Array.isArray(f.messages)),[]);
 const knip=read('knip.json',x=>Array.isArray(x.files)&&Array.isArray(x.issues),{files:[],issues:[]});
 const diag=read('typescript.json',x=>Array.isArray(x.diagnostics)&&Array.isArray(x.files),{diagnostics:[],files:[]});
 const sonar=read('sonar/measures.json',x=>Array.isArray(x.component?.measures),{component:{measures:[]}});
 const sonarComponents=read('sonar/components.json',x=>Array.isArray(x.components)&&(!x.paging||x.paging.total===x.components.length),{components:[]});
 const issues=read('sonar/issues.json',x=>Array.isArray(x.issues)&&(!x.paging||x.paging.total===x.issues.length),{issues:[]});
 const depPaths=new Set(dep.modules.map(m=>rel(m.source)));
 health('dependencies',!errors['dependencies.json']&&okayExit('dependency-cruiser',[0,1])&&paths.every(p=>depPaths.has(p))&&!dep.modules.some(m=>fileSet.has(rel(m.source))&&m.dependencies.some(d=>d.couldNotResolve&&(d.dependencyTypes?.includes('local')||d.module?.startsWith('.')||d.module?.startsWith('@/')))),'Dependency graph incomplete or unresolved local import');
 health('eslint',!errors['eslint.json']&&okayExit('eslint',[0,1])&&paths.every(p=>lint.some(f=>rel(f.filePath)===p))&&!lint.some(f=>f.fatalErrorCount>0||f.messages.some(m=>m.fatal)),'ESLint output incomplete or parser failed');
 health('knip',!errors['knip.json']&&okayExit('knip',[0,1]),'Knip report missing or command failed');
 health('typescript',!errors['typescript.json']&&okayExit('typescript',[0])&&paths.every(p=>diag.files.some(f=>rel(f.file)===p))&&!diag.diagnostics.some(d=>d.category==='Error'&&!d.file),'TypeScript program incomplete or global configuration error');
 const importLocations=new Map(imports.map(i=>[JSON.stringify([i.path,i.specifier]),i.location]));
 const depEdges=pairs(dep.modules.filter(m=>fileSet.has(rel(m.source))).flatMap(m=>m.dependencies.filter(d=>fileSet.has(rel(d.resolved))).map(d=>edge(rel(m.source),rel(d.resolved),importLocations.get(JSON.stringify([rel(m.source),d.module]))??null,'import'))));
 if(depEdges.some(e=>!e.location))health('dependencies',false,'Missing local import position');
 const cycles=scc(paths,depEdges).filter(g=>g.length>1||depEdges.some(e=>e.from===g[0]&&e.to===g[0]));
 const measureMap=arr=>Object.fromEntries(arr.filter(x=>x.value!==undefined&&Number.isFinite(Number(x.value))).map(x=>[x.metric,Number(x.value)]));
 const projectSonar=measureMap(sonar.component.measures);const sonarByFile=new Map(sonarComponents.components.filter(x=>x.qualifier==='FIL').map(x=>[x.path,measureMap(x.measures||[])]));
 health('sonar',!errors['sonar/measures.json']&&!errors['sonar/components.json']&&sonarByFile.size===paths.length&&paths.every(p=>sonarByFile.has(p))&&Number.isFinite(projectSonar.duplicated_lines_density)&&['lines','duplicated_lines'].every(k=>[...sonarByFile.values()].every(row=>Number.isInteger(row[k])&&row[k]>=0)&&[...sonarByFile.values()].reduce((sum,row)=>sum+row[k],0)===projectSonar[k]),'Sonar measures or paginated components missing, or scope differs');
 const sonarPaths=new Map(sonarComponents.components.map(c=>[c.key,c.path]));
 health('sonarIssues',!errors['sonar/issues.json']&&issues.issues.every(i=>fileSet.has(sonarPaths.get(i.component))&&Number.isInteger(i.line)&&i.line>0),'Sonar issue pages incomplete');
 const allDup=read('sonar/duplications-all.json',x=>Array.isArray(x.groups)&&Array.isArray(x.requested)&&Array.isArray(x.failed));
 const legacyDup=allDup?null:read('sonar/duplications.json',x=>Array.isArray(x.duplications)&&x.files);
 const dupGroups=allDup?allDup.groups:legacyDup?legacyDup.duplications.map(g=>g.blocks.map(b=>({path:legacyDup.files[b._ref]?.name,startLine:b.from,endLine:b.from+b.size-1}))):[];
 // Keep the returned group membership, not just the union of duplicate line blocks.
 const normalizedDupGroups=[...new Map(dupGroups.map(g=>[...new Map(g.filter(b=>typeof b.path==='string'&&Number.isInteger(b.startLine)&&Number.isInteger(b.endLine)&&b.startLine>0&&b.endLine>=b.startLine).map(b=>[JSON.stringify([b.path,b.startLine,b.endLine]),{path:b.path,startLine:b.startLine,endLine:b.endLine}])).values()].sort((a,b)=>a.path.localeCompare(b.path)||a.startLine-b.startLine||a.endLine-b.endLine)).filter(g=>g.length>0).map(g=>[JSON.stringify(g),g])).values()];
 const dupBlocks=[...new Map(normalizedDupGroups.flat().filter(b=>fileSet.has(b.path)).map(b=>[JSON.stringify(b),b])).values()];
 const duplicateFiles=paths.filter(p=>(sonarByFile.get(p)?.duplicated_lines??0)>0);
 const duplicateCoverage=paths.every(p=>{const lines=new Set();for(const b of dupBlocks.filter(b=>b.path===p))for(let i=b.startLine;i<=b.endLine;i++)lines.add(i);return lines.size===sonarByFile.get(p)?.duplicated_lines;});
 health('sonarDuplicationEvidence',toolStatus.sonar.status==='success'&&duplicateCoverage&&(allDup?!allDup.failed.length&&duplicateFiles.every(p=>allDup.requested.includes(p)):!!legacyDup),'Not all duplicate line ranges available');
 const source=Object.fromEntries(files.map(f=>[rel(f.fileName),f.text]));const lineCount=s=>s.length?s.replace(/\r\n/g,'\n').split('\n').length-(s.endsWith('\n')?1:0):0;
 const diagnostics=diag.diagnostics.filter(x=>x.category==='Error'&&x.file&&fileSet.has(rel(x.file))).map(x=>({...x,file:rel(x.file),path:rel(x.file),startLine:x.line,startColumn:x.column}));
 const lintItems=lint.flatMap(f=>f.messages.map(m=>({...m,path:rel(f.filePath),startLine:m.line,startColumn:m.column}))).filter(x=>fileSet.has(x.path));
 const unused=[...knip.files.map(p=>({kind:'unused_file',path:rel(p)})),...knip.issues.flatMap(i=>['exports','types'].flatMap(k=>(i[k]||[]).map(x=>({kind:'unused_'+k,path:rel(i.file),name:x.name,startLine:x.line,startColumn:x.col}))))].filter(x=>fileSet.has(x.path));
 const coverage={v8:read('coverage-summary.json',x=>!!x.total,{}),istanbul:read('coverage-istanbul-summary.json',x=>!!x.total,{})};
 const coverageDetails={v8:read('coverage-final.json',x=>typeof x==='object'&&x!==null,{}),istanbul:read('coverage-istanbul-final.json',x=>typeof x==='object'&&x!==null,{})};
 const coverageKeys=['lines','statements','functions','branches'];
 const {indexCoverage,coverageInputs}=require('./coverage.cjs');
 const indexes={};
 for(const provider of ['v8','istanbul']){
  const validation=read('coverage-'+provider+'-validation.json',x=>x.valid===true&&x.files===paths.length);
  const index=indexCoverage(paths,coverage[provider],coverageDetails[provider],validation,rel);
  indexes[provider]=index;
  const complete=index&&[...index.rows.values()].every(x=>coverageKeys.every(k=>Number.isInteger(x?.[k]?.total)&&Number.isInteger(x?.[k]?.covered)&&x[k].covered>=0&&x[k].covered<=x[k].total));
  const suffix=provider==='v8'?'':'-istanbul';
  health('coverageEvidence:'+provider,!!index&&!errors['coverage'+suffix+'-final.json'],'Missing or inconsistent coverage location map');
  health('coverage:'+provider,!!complete&&!errors['coverage'+suffix+'-summary.json']&&okayExit(provider==='v8'?'vitest':'vitest-istanbul',[0]),'Coverage report missing, tests failed or scope incomplete');
 }
 function coverageScope(S,provider){
  const out={},tool='Vitest/'+provider;
  for(const key of coverageKeys){
   if(toolStatus['coverage:'+provider].status!=='success'){
    out[key]=unavailable(tool,toolStatus['coverage:'+provider].reason);
    continue;
   }
   const {inputs,evidence}=coverageInputs(indexes[provider],S,key);
   out[key]=metric(divide(100*inputs.covered,inputs.total),tool,inputs,evidence,'No executable coverage targets in this scope');
  }
  return out;
 }
 const fnEdges=pairs(calls.filter(e=>e.from!==e.to)),clEdges=pairs(classEdges.filter(e=>e.from!==e.to));
 const classMetrics=new Map();
 for(const cl of classes){const methods=funcs.filter(f=>cl.methods.includes(f.id)),links=[];for(let i=0;i<methods.length;i++)for(let j=i+1;j<methods.length;j++){const a=methods[i],b=methods[j],shared=a.fieldSymbols.filter(k=>b.fieldSymbols.includes(k)),direct=fnEdges.filter(e=>e.from===a.id&&e.to===b.id||e.from===b.id&&e.to===a.id);if(shared.length||direct.length)links.push({from:a.id,to:b.id,sharedFields:shared.map(k=>fields.get(k)),calls:direct})}
  const groups=components(cl.methods,links.map(e=>[e.from,e.to]));classMetrics.set(cl.id,{groups,links,methods:cl.methods})
 }
 const maxMetric=(arr,key,tool)=>toolStatus.complexity.status!=='success'?unavailable(tool,toolStatus.complexity.reason):arr.length&&arr.every(x=>x[key]!==null)?metric(Math.max(...arr.map(f=>f[key])),tool,{values:arr.map(x=>({id:x.id,value:x[key]}))},arr.filter(f=>f[key]===Math.max(...arr.map(x=>x[key]))).map(x=>x.complexityEvidence[key])):arr.length?unavailable(tool,'At least one function score could not be mapped'):metric(null,tool);
 const ccTool='ESLint complexity/classic',cogTool='SonarJS cognitive-complexity';
 function boundary(ids,edges){const s=new Set(ids),incoming=edges.filter(e=>!s.has(e.from)&&s.has(e.to)),outgoing=edges.filter(e=>s.has(e.from)&&!s.has(e.to)),inside=edges.filter(e=>s.has(e.from)&&s.has(e.to)&&e.from!==e.to);return {incoming,outgoing,inside}}
 function fan(ids,edges,tool){const {incoming,outgoing,inside}=boundary(ids,edges),i=unique(incoming.map(e=>e.from)),o=unique(outgoing.map(e=>e.to));return {fanin:metric(i.length,tool,{ids:i},incoming),fanout:metric(o.length,tool,{ids:o},outgoing),instability:metric(divide(o.length,i.length+o.length),tool,{fanin:i.length,fanout:o.length},[...incoming,...outgoing]),coupling:metric(divide(incoming.length+outgoing.length,inside.length+incoming.length+outgoing.length),tool,{incoming:incoming.length,outgoing:outgoing.length,internal:inside.length},[...incoming,...outgoing,...inside])}}
 function fileScope(ids,kind){const S=new Set(ids),F=funcs.filter(f=>S.has(f.location.path)),C=classes.filter(c=>S.has(c.location.path)&&c.methods.length),G=cycles.filter(g=>g.some(x=>S.has(x))),b=boundary(ids,depEdges),tool='dependency-cruiser + graph calculation',f=fan(ids,depEdges,tool),mod=modularity(ids,b.inside),cs=coverageScope(S,'v8');
   const measures=ids.map(p=>sonarByFile.get(p));let dups=kind==='root'?projectSonar.duplicated_lines:measures.every(m=>m&&Number.isFinite(m.duplicated_lines))?measures.reduce((n,m)=>n+m.duplicated_lines,0):null;
   let lines=kind==='root'?projectSonar.lines:measures.every(m=>m&&Number.isFinite(m.lines))?measures.reduce((n,m)=>n+m.lines,0):null;
   const dupeEvidence=dupBlocks.filter(x=>S.has(x.path));
   const relatedDiags=diagnostics.filter(x=>S.has(x.path)),relatedLint=lintItems.filter(x=>S.has(x.path)),relatedUnused=unused.filter(x=>S.has(x.path));
   let L=C.map(c=>({id:c.id,groups:classMetrics.get(c.id).groups.length}));
   const M={cycles:metric(G.length,tool,{groups:G},depEdges.filter(e=>G.some(g=>g.includes(e.from)&&g.includes(e.to)))),ccMax:maxMetric(F,'cc',ccTool),cogMax:maxMetric(F,'cog',cogTool),dup:dups!==null&&lines!==null?metric(lines?(kind==='root'?projectSonar.duplicated_lines_density:kind==='file'&&Number.isFinite(measures[0].duplicated_lines_density)?measures[0].duplicated_lines_density:Math.round(1000*dups/lines)/10):null,'SonarQube',{duplicatedLines:dups,totalPhysicalLines:lines,computedPercent:lines?100*dups/lines:null,reportedDensity:kind==='root'?projectSonar.duplicated_lines_density:kind==='file'?measures[0].duplicated_lines_density:null},dupeEvidence,null,toolStatus.sonarDuplicationEvidence.status==='success'?[]:['Duplicate line ranges are incomplete. Numeric Sonar measure is independent of evidence completeness.']):unavailable('SonarQube','File-level physical lines or duplicated lines unavailable'),unused:metric(relatedUnused.length,'Knip',{count:relatedUnused.length},relatedUnused),typeErrors:metric(relatedDiags.length,'TypeScript',{count:relatedDiags.length},relatedDiags),lint:metric(relatedLint.filter(x=>x.severity===2).length,'ESLint',{},relatedLint.filter(x=>x.severity===2)),lintWarnings:metric(relatedLint.filter(x=>x.severity===1).length,'ESLint',{},relatedLint.filter(x=>x.severity===1)),coverage:cs.lines,lcomMax:metric(L.length?Math.max(...L.map(x=>x.groups)):null,'TypeScript + LCOM4',{classes:L},L.map(x=>classMetrics.get(x.id))),avgFanout:metric(divide(depEdges.filter(e=>S.has(e.from)&&e.from!==e.to).length,ids.length),tool,{edges:depEdges.filter(e=>S.has(e.from)&&e.from!==e.to).length,files:ids.length},depEdges.filter(e=>S.has(e.from)&&e.from!==e.to)),density:metric(divide(b.inside.length,ids.length*(ids.length-1)),tool,{edges:b.inside.length,files:ids.length},b.inside),modularity:metric(mod.value,tool,{groups:mod.groups,edges:b.inside.length},b.inside),...f};
   if(kind==='file'){M.fileLines=metric(lineCount(source[ids[0]]),'source physical lines',{path:ids[0]});const inner=fnEdges.filter(e=>F.some(x=>x.id===e.from)&&F.some(x=>x.id===e.to));M.fnDensity=metric(divide(inner.length,F.length*(F.length-1)),'TypeScript static calls',{edges:inner.length,functions:F.length},inner)}
   for(const k of ['cycles','avgFanout','density','modularity','fanin','fanout','instability','coupling'])M[k]=toolMetric('dependencies',M[k]);
   for(const k of ['lint','lintWarnings'])M[k]=toolMetric('eslint',M[k]);
   M.typeErrors=toolMetric('typescript',M.typeErrors);M.unused=toolMetric('knip',M.unused);M.dup=toolMetric('sonar',M.dup);
   const keys=kind==='root'?['cycles','ccMax','cogMax','dup','unused','typeErrors','lint','lintWarnings','coverage','lcomMax','avgFanout','density','modularity']:kind==='file'?['cycles','ccMax','cogMax','fileLines','dup','unused','typeErrors','lint','lintWarnings','coverage','lcomMax','fanin','fanout','instability','fnDensity']:['cycles','ccMax','cogMax','dup','unused','typeErrors','lint','lintWarnings','coverage','lcomMax','fanin','fanout','instability','coupling','density','avgFanout','modularity'];
   return {metrics:Object.fromEntries(keys.map(k=>[k,M[k]])),coverage:{v8:cs,istanbul:coverageScope(S,'istanbul')}}
 }
 const scopes=[{id:'root',kind:'root',paths,...fileScope(paths,'root')}];
 const dirs=unique(paths.flatMap(p=>{let d=path.posix.dirname(p),xs=[];while(d!=='.'){xs.push(d);d=path.posix.dirname(d)}return xs}));
 for(const d of dirs){let ids=paths.filter(p=>p.startsWith(d+'/'));scopes.push({id:'dir:'+d,kind:'dir',path:d,paths:ids,...fileScope(ids,'dir')})}
 for(const p of paths)scopes.push({id:'file:'+p,kind:'file',path:p,paths:[p],...fileScope([p],'file')});
 for(const cl of classes){const b=fan([cl.id],clEdges,'TypeScript static class references'),F=funcs.filter(f=>cl.methods.includes(f.id)),C=classMetrics.get(cl.id);scopes.push({id:cl.id,kind:'class',name:cl.name,location:cl.location,metrics:{ccMax:maxMetric(F,'cc',ccTool),cogMax:maxMetric(F,'cog',cogTool),lcom4:metric(F.length?C.groups.length:null,'TypeScript + LCOM4',{methods:C.methods,groups:C.groups},C.links),methodCount:metric(F.length,'TypeScript AST',{methods:C.methods}),classFanIn:b.fanin,classFanOut:b.fanout,classInstability:b.instability}})}
 for(const fn of funcs){const b=fan([fn.id],fnEdges,'TypeScript static calls');scopes.push({id:fn.id,kind:'fn',name:fn.name,location:fn.location,metrics:{cc:toolStatus.complexity.status!=='success'||fn.cc===null?unavailable(ccTool,'No unambiguous rule output'):metric(fn.cc,ccTool,{},[fn.complexityEvidence.cc]),cog:toolStatus.complexity.status!=='success'||fn.cog===null?unavailable(cogTool,'No unambiguous rule output'):metric(fn.cog,cogTool,{},[fn.complexityEvidence.cog]),lines:metric(fn.lines,'source physical lines',{},[fn.location]),params:metric(fn.parameters,'TypeScript AST',{},[fn.location]),nest:metric(fn.nesting,'TypeScript AST control nesting',{},fn.controlLocations),fnFanIn:b.fanin,fnFanOut:b.fanout}})}
 const symbols=new Map([...classes,...funcs].map(x=>[x.id,x]));
 const symbolKey=x=>{const owner=x.owner?symbols.get(x.owner)?.name+':':'';return x.location.path+':'+owner+x.name};
 for(const sc of scopes){sc.historyKey=sc.kind==='class'||sc.kind==='fn'?sc.kind+':'+symbolKey(symbols.get(sc.id)):sc.id;}
 const keyCounts=new Map();for(const sc of scopes)keyCounts.set(sc.historyKey,(keyCounts.get(sc.historyKey)??0)+1);
 for(const sc of scopes)if(keyCounts.get(sc.historyKey)>1||sc.name==='(anonymous)')sc.historyKey=null;
 const {summarizeBrowser}=require('./browser.cjs');
 const browser=summarizeBrowser(read('../browser/results.json'));
 if(options.mode==='analysis'||browser)health('playwright',!!browser,'Missing, incomplete or failed browser test report');
 const bundle={schemaVersion:'1.0.0',analysis:{policy:require('./metric-policy.cjs').definition(),browser,commit:meta.commit??head,branch:meta.branch??null,runId:meta.runId??null,conversionRunId:process.env.GITHUB_RUN_ID??null,measuredAt:meta.generatedAt??new Date().toISOString(),generatedAt:new Date().toISOString(),mode:options.mode==='verification'?'verification':'analysis',scope:policy.version,measurementPolicy:policy.version,versions:read('npm-versions.json'),sonarVersion:read('sonar/system-status.json')?.version??null,sonarProfile:read('sonar/profile-create.json')?.profile?.name??null,sonarDigests:read('sonar/image-digests.json'),coverageProviders:['v8','istanbul'],tools:toolStatus,limitations:['Static calls/classes are lower bounds, not runtime call graph','Missing or ambiguous scores are not measured','Complexity rule reports function position and score; individual increments are not asserted','Scope uses tracked first-party TypeScript/TSX files; unresolved dynamic calls excluded',...(options.mode==='verification'?['Verification data is not production history']:[])]},scopes,files:paths.map(p=>({path:p,source:source[p]})),graph:{fileEdges:depEdges,cycles,calls,classEdges,unresolvedCalls:unresolved},functions:funcs,classes,issues:{typeErrors:diagnostics,lint:lintItems,unused,sonar:issues.issues},sonar:{project:projectSonar,files:Object.fromEntries(sonarByFile),duplicateBlocks:dupBlocks,duplicateGroups:normalizedDupGroups},coverageDetails:{v8:Object.fromEntries(Object.entries(coverageDetails.v8).map(([p,v])=>[rel(p),{...v,path:rel(p)}])),istanbul:Object.fromEntries(Object.entries(coverageDetails.istanbul).map(([p,v])=>[rel(p),{...v,path:rel(p)}]))},unmappedComplexity:unmapped};
 bundle.analysis.fsd = require('./fsd-measurement.cjs').collectFsd({
   root: fixture, metadata: meta, mode: options.mode,
 });
 const {validateSnapshot}=require('./contract.cjs');validateSnapshot(bundle);
 const dest=path.resolve(typeof options.output==='string'?options.output:path.join(output,'dashboard-snapshot.json'));
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(bundle));
 console.log('Snapshot written:',dest,scopes.length,'scopes',Object.values(toolStatus).filter(t=>t.status==='failed').length,'failed tools');

}
main().catch(e=>{console.error(e);process.exitCode=1});
