const fs=require('node:fs');
const path=require('node:path');
const {execFileSync,spawnSync}=require('node:child_process');
const {policy,trackedSources}=require('./scope.cjs');
const root=path.resolve(__dirname,'../../..');
const tools=path.join(root,'tools/quality/analyzer');
const out=path.join(root,'.quality-results/analysis');
const verify=path.join(root,'.quality-results/verify');
fs.mkdirSync(out,{recursive:true});
const write=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const codes={};
function copy(from,to){if(fs.existsSync(from))fs.copyFileSync(from,path.join(out,to));}
function run(name,bin,args,json){
  const stdout=fs.openSync(path.join(out,json),'w'),stderr=fs.openSync(path.join(out,`${name}.log`),'w');
  try{
    const r=spawnSync(bin,args,{cwd:root,stdio:['ignore',stdout,stderr]});
    codes[name]=r.status??2;
    if(r.error)fs.writeSync(stderr,String(r.error));
  }finally{fs.closeSync(stdout);fs.closeSync(stderr);}
}
function bin(pkg,name){
  const packagePath=path.join(tools,'node_modules',pkg,'package.json');
  const info=JSON.parse(fs.readFileSync(packagePath,'utf8'));
  const target=typeof info.bin==='string'?info.bin:info.bin[name];
  if(!target)throw Error(`Missing installed binary: ${pkg}/${name}`);
  return path.resolve(path.dirname(packagePath),target);
}
function versions(dir){
  const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
  return Object.fromEntries(Object.keys({...pkg.dependencies,...pkg.devDependencies}).map(name=>{
    const installed=path.join(dir,'node_modules',name,'package.json');
    return [name,fs.existsSync(installed)?JSON.parse(fs.readFileSync(installed,'utf8')).version:null];
  }));
}
const paths=trackedSources(root);
if(!paths.length)throw Error('No tracked production source');
const commit=git('rev-parse','HEAD');
write('metadata.json',{commit,branch:process.env.QUALITY_BRANCH??process.env.GITHUB_REF_NAME??git('branch','--show-current'),runId:process.env.GITHUB_RUN_ID??null,generatedAt:new Date().toISOString(),measurementPolicy:policy.version,scope:paths,mode:process.env.QUALITY_MODE??'verification'});
write('npm-versions.json',{node:process.version,service:versions(root),analyzer:versions(tools)});
if(fs.existsSync(path.join(verify,'exit-codes.tsv'))){
  const previous=Object.fromEntries(fs.readFileSync(path.join(verify,'exit-codes.tsv'),'utf8').trim().split(/\r?\n/).map(l=>l.split('\t')));
  codes.eslint=previous['eslint-raw']??previous.lint??2;
  codes.vitest=previous['coverage-v8']==='0'&&previous['coverage-v8-validation']==='0'?0:2;
  codes['vitest-istanbul']=previous['coverage-istanbul']==='0'&&previous['coverage-istanbul-validation']==='0'?0:2;
}
copy(path.join(verify,'eslint.json'),'eslint.json');
for(const provider of ['v8','istanbul']){
  const folder=path.join(root,`.quality-results/coverage-${provider}`),suffix=provider==='v8'?'':'-istanbul';
  copy(path.join(folder,'coverage-summary.json'),`coverage${suffix}-summary.json`);
  copy(path.join(folder,'coverage-final.json'),`coverage${suffix}-final.json`);
  copy(path.join(folder,'validation.json'),`coverage-${provider}-validation.json`);
}
run('typescript',process.execPath,[path.join(__dirname,'collect-typescript.cjs'),path.join(out,'typescript.json')],'typescript-stdout.log');
// Picomatch treats Next dynamic route segments as globs. Give the crawler
// literal roots and retain tracked production endpoints in the converter.
const roots=[...new Set(paths.map(p=>p.split('/')[0]))];
run('dependency-cruiser',process.execPath,[bin('dependency-cruiser','depcruise'),'--config','tools/quality/config/dependency-cruiser.cjs','--output-type','json',...roots],'dependencies.json');
run('knip',process.execPath,[bin('knip','knip'),'--config','tools/quality/config/knip.json','--reporter','json'],'knip.json');
fs.writeFileSync(path.join(out,'exit-codes.txt'),Object.entries(codes).map(([k,v])=>`${k}=${v}`).join('\n')+'\n');
console.log(codes);
