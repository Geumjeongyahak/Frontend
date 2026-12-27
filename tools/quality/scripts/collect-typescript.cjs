const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs');
const { trackedSources } = require('./scope.cjs');

function collect(root) {
  const ts = createRequire(path.join(root,'package.json'))('typescript');
  const c = ts.readConfigFile(path.join(root,'tsconfig.json'), ts.sys.readFile);
  if (c.error) throw Error(ts.flattenDiagnosticMessageText(c.error.messageText,'\n'));
  const p = ts.parseJsonConfigFileContent(c.config, ts.sys, root, undefined, path.join(root,'tsconfig.json'));
  if (p.errors.length) throw Error(p.errors.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')).join('\n'));
  const program = ts.createProgram(p.fileNames, p.options);
  const scope = new Set(trackedSources(root));
  const relative = name => path.relative(root,name).split(path.sep).join('/');
  const files = program.getSourceFiles().filter(f=>!f.isDeclarationFile&&scope.has(relative(f.fileName))).map(f=>({file:relative(f.fileName)}));
  const diagnostics = ts.getPreEmitDiagnostics(program).map(d=>{
    const start=d.file&&d.start!==undefined?d.file.getLineAndCharacterOfPosition(d.start):null;
    const end=d.file&&d.start!==undefined&&d.length!==undefined?d.file.getLineAndCharacterOfPosition(d.start+d.length):null;
    return {code:d.code,category:ts.DiagnosticCategory[d.category],file:d.file?relative(d.file.fileName):null,line:start?start.line+1:null,column:start?start.character+1:null,endLine:end?end.line+1:null,endColumn:end?end.character+1:null,message:ts.flattenDiagnosticMessageText(d.messageText,'\n')};
  });
  return {version:ts.version,files,diagnostics};
}

if(require.main===module){
  const root=path.resolve(__dirname,'../../..');
  const dest=path.resolve(process.argv[2]??path.join(root,'.quality-results/analysis/typescript.json'));
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,JSON.stringify(collect(root),null,2));
}
module.exports={collect};
