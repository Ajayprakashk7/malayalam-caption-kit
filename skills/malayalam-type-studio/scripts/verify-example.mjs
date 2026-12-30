// Synthetic deterministic skill example; no model, login, network listener or user-file input.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,mkdirSync,realpathSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const [engineArg,outputArg,...extras]=process.argv.slice(2);
if(!engineArg||!outputArg||extras.length)throw Error('Usage: node verify-example.mjs <reviewed-engine-root> <new-output-directory>');
const engine=realpathSync(resolve(engineArg)),output=resolve(outputArg);
if(existsSync(output)||engine===output||engine.startsWith(output+sep))throw Error('Choose a new output directory, not an ancestor of the engine');
const cli=join(engine,'dist/cli.js'),invoke=join(engine,'mcp/invoke.mjs');
const fixtureRoot=fileURLToPath(new URL('../fixtures',import.meta.url));
const lockupPath=join(fixtureRoot,'history-lockup.json'),captionsPath=join(fixtureRoot,'history-captions.srt');
const lockup=JSON.parse(readFileSync(lockupPath,'utf8')),captions=readFileSync(captionsPath,'utf8');
const env={};
for(const key of ['HOME','USERPROFILE','PATH','SystemRoot','WINDIR','LANG','LC_ALL','TMPDIR','TEMP','TMP'])if(process.env[key])env[key]=process.env[key];
const sha=b=>createHash('sha256').update(b).digest('hex');
function run(args,input){
  const r=spawnSync(process.execPath,args,{cwd:engine,env,input,encoding:'utf8',timeout:40000,maxBuffer:10*1024*1024,windowsHide:true});
  assert.equal(r.error,undefined);assert.equal(r.status,0,'Local tool did not complete: '+args.slice(1,2).join(' '));
  return r.stdout;
}
function call(tool,args,flags=[]){
  const result=JSON.parse(run([invoke,'call',...flags],JSON.stringify({tool,arguments:args})));
  assert.equal(result.ok,true,tool);
  return result;
}
function parseZip(zip){
  const entries=new Map();let p=0;
  while(p+30<=zip.length&&zip.readUInt32LE(p)===0x04034b50){
    assert.equal(zip.readUInt16LE(p+8),0,'uncompressed pack');
    const length=zip.readUInt32LE(p+18),nameLen=zip.readUInt16LE(p+26),extraLen=zip.readUInt16LE(p+28);
    const name=zip.toString('utf8',p+30,p+30+nameLen),start=p+30+nameLen+extraLen,end=start+length;
    assert.match(name,/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/u);assert.ok(!name.split('/').some(x=>x==='.'||x==='..'));
    assert.ok(!entries.has(name)&&end<=zip.length);entries.set(name,zip.subarray(start,end));p=end;
  }
  assert.equal(zip.readUInt32LE(p),0x02014b50,'central directory exists');
  return entries;
}

const schema=JSON.parse(run([invoke,'schema']));
assert.ok(schema.ok&&schema.tools.some(t=>t.name==='mck_build_editor_pack'));
const caps=call('mck_capabilities',{}).result;
assert.equal(caps.network,false);
const plan=call('mck_plan_typography',{target:'native',role:'title',style:'heritage',profile:'720x1280'}).result;
const browserRecipe=call('mck_plan_typography',{target:'browser-preview',role:'title',family:'Malini',axes:[{tag:'wght',value:650}]}).result;
const compare=call('mck_compare_fonts',{text:'കേരളം ക്ഷേത്രം സ്ത്രീ',families:['Rachana','Noto Sans Malayalam'],weight:'bold',fontSizePx:48,profile:'720x1280'}).result;
assert.equal(compare.results.length,2);
assert.ok(compare.results.every(r=>r.measured&&r.coveragePass&&r.fits&&r.report.fontIntegrity==='verified-bundled'));
const qc=call('mck_check_captions',{subtitles:captions,format:'srt'}).result;
assert.equal(qc.summary.error,0);
mkdirSync(output,{recursive:false});
const titlePath=join(output,'title.png'),packPath=join(output,'editor-handoff.zip');
const titleProof=JSON.parse(run([cli,'lockup',lockupPath,titlePath,'720x1280']));
assert.ok(titleProof.roles.every(r=>r.visiblePixels>0));
const titleBytes=readFileSync(titlePath);
assert.equal(titleBytes.readUInt32BE(16),720);assert.equal(titleBytes.readUInt32BE(20),1280);assert.equal(titleBytes[25],6);
const titleMcp=call('mck_render_title_lockup',{...lockup,profile:'720x1280'},['--include-binary']);
const fromMcp=Buffer.from(titleMcp.artifact.base64,'base64');
assert.equal(sha(fromMcp),sha(titleBytes),'identical PNG through CLI and MCP on same local engine');
run([cli,'editor-pack',lockupPath,captionsPath,packPath,'lockup','classic','720x1280','--title-start-ms','0','--title-end-ms','2000']);
const zip=readFileSync(packPath),entries=parseZip(zip),manifest=JSON.parse(entries.get('manifest.json'));
assert.equal(manifest.kind,'portable-editor-handoff');assert.equal(manifest.cueCount,2);
assert.equal(entries.get('captions.srt').toString('utf8'),captions);
assert.deepEqual(entries.get('title.png'),titleBytes);
assert.deepEqual([...entries.keys()].sort(),[...manifest.files.map(f=>f.path),'manifest.json'].sort());
for(const f of manifest.files){assert.equal(entries.get(f.path).length,f.bytes);assert.equal(sha(entries.get(f.path)),f.sha256);}
const packReceipt=call('mck_build_editor_pack',{title:{kind:'lockup',lockup},captions,format:'srt',captionStyle:'classic',profile:'720x1280',titleStartMs:0,titleEndMs:2000}).result;
assert.equal(packReceipt.archiveIncluded,false);assert.equal(packReceipt.sha256,sha(zip));assert.equal(packReceipt.bytes,zip.length);
const report={scope:'Synthetic fixture; actual local CLI and stdio MCP operations; no model calls. No footage or target editor test.',toolCount:schema.tools.length,nativeCapabilities:caps,plan,browserRecipe,compare,captionQc:{summary:qc.summary},title:{file:'title.png',sha256:sha(titleBytes),bytes:titleBytes.length,receipt:titleProof,cliMcpBytesMatch:true},pack:{file:'editor-handoff.zip',sha256:sha(zip),bytes:zip.length,manifest,allManifestEntriesVerified:true,exactSrtPreserved:true,cliMcpReceiptMatch:true},creativeReview:'pending actual footage contrast/native language review',destinationReview:'pending actual editor import and review export'};
writeFileSync(join(output,'verification.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({ok:true,toolCount:schema.tools.length,title:{bytes:titleBytes.length,sha256:sha(titleBytes)},pack:{bytes:zip.length,sha256:sha(zip)},exactSrtPreserved:true,cliMcpReceiptMatch:true,scope:report.scope}));
