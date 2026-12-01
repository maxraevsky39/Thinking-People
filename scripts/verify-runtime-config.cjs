const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync('pages/api/runtime-config.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
for(const [env,enabled,expected] of [['staging','true',false],['production','false',false],['production','true',true],[undefined,'true',false]]){
 const context={exports:{},process:{env:{DEPLOYMENT_ENV:env,ANALYTICS_ENABLED:enabled,REVALIDATE_SECRET:'must-not-leak'}}};vm.runInNewContext(code,context);
 const result={headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.code=s;return this},json(body){this.body=body;return this},end(){return this}};
 context.exports.default({method:'GET'},result);assert.equal(result.code,200);assert.equal(result.body.analyticsEnabled,expected);assert.equal(Object.keys(result.body).length,2);assert.match(result.headers['Cache-Control'],/no-store/);
 context.exports.default({method:'POST'},result);assert.equal(result.code,405);
}
console.log('Runtime configuration: staging/production/fail-closed/method checks passed');
