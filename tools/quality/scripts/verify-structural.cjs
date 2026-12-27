const fs=require('node:fs');
const {validateSnapshot}=require('../analyzer/contract.cjs');

const required=['complexity','dependencies','eslint','knip','typescript','coverage:v8','coverageEvidence:v8','sonar','sonarIssues','sonarDuplicationEvidence'];
function failedTools(snapshot){
  return required.filter(key=>snapshot.analysis?.tools?.[key]?.status!=='success');
}
if(require.main===module){
  const snapshot=validateSnapshot(JSON.parse(fs.readFileSync('.quality-results/analysis/dashboard-snapshot.json','utf8')));
  const failed=failedTools(snapshot);
  if(snapshot.analysis.mode!=='verification'||failed.length){
    console.error('Required verification tools missing or failed:',failed.join(', '));
    process.exitCode=1;
  }
}
module.exports={failedTools,required};
