const policy=require('../config/scope.json');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const normalize=p=>p.split(path.sep).join('/').replaceAll('\\','/').replace(/^\.\//,'');
function inScope(file){
 const s=normalize(file),parts=s.split('/');
 return !parts.some(p=>policy.excludeDirectories.includes(p)) &&
 policy.extensions.some(ext=>s.endsWith(ext)) &&
 !new RegExp(policy.excludeFilePattern).test(s) &&
 (policy.rootFiles.includes(s)||policy.includeRoots.includes(parts[0]));
}
function trackedSources(root=process.cwd()){
 return execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(Boolean).filter(inScope).sort();
}
module.exports={policy,inScope,trackedSources};
if(require.main===module)console.log(JSON.stringify(trackedSources(),null,2));
