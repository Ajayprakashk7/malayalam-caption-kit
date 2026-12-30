import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,symlinkSync,realpathSync,lstatSync,readdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
const script=fileURLToPath(new URL("./setup-project.mjs",import.meta.url));
const native=existsSync(fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url)));
const run=(project,client,...flags)=>spawnSync(process.execPath,[script,"--project",project,"--client",client,...flags],{encoding:"utf8",timeout:50000});
test("project-only setup proves local tool, creates only explicitly, never reads or overwrites existing config",{skip:!native},()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),"mck-connect-")));try{
    const project=join(root,"project with spaces");mkdirSync(project);mkdirSync(join(project,".git"));
    let result=run(project,"codex");assert.equal(result.status,0,result.stderr);
    const plan=JSON.parse(result.stdout);assert.equal(plan.status,"planned");assert.equal(plan.hostDiscovered,null);assert.equal(plan.hostModelInvoked,null);assert.equal(plan.localToolProof.nativeProof,true);assert.ok(!existsSync(join(project,".codex")));
    result=run(project,"codex","--write");assert.equal(result.status,0,result.stderr);
    const config=join(project,".codex/config.toml");const before=readFileSync(config,"utf8");assert.equal(JSON.parse(result.stdout).status,"created");assert.match(before,/\[mcp_servers\.mck\]/);
    writeFileSync(config,"sensitive existing host settings");
    result=run(project,"codex","--write");assert.equal(result.status,1);assert.equal(JSON.parse(result.stdout).status,"existing-config-preserved");assert.ok(!result.stdout.includes("sensitive existing"));assert.equal(readFileSync(config,"utf8"),"sensitive existing host settings");
    const outside=join(root,"outside");mkdirSync(outside);symlinkSync(outside,join(project,".gemini"),process.platform==="win32"?"junction":"dir");
    result=run(project,"gemini","--write");assert.equal(result.status,2);assert.ok(!existsSync(join(outside,"settings.json")));
    result=run(outside,"codex","--write");assert.equal(result.status,2);assert.ok(!existsSync(join(outside,".codex")));
  }finally{rmSync(root,{recursive:true,force:true});}
});

test("setup rejects synthetic root and Git-marker symlinks, and errors do not disclose caller paths",{skip:!native||process.platform==='win32'},()=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'mck-boundary-canary-')));try{
  const real=join(root,'real'),alias=join(root,'alias'),fake=join(root,'fake');mkdirSync(real);mkdirSync(join(real,'.git'));mkdirSync(fake);
  symlinkSync(real,alias,'dir');symlinkSync(join(real,'.git'),join(fake,'.git'),'dir');
  const missing=run(join(root,'PRIVATE_PATH_CANARY'),'codex','--write');assert.equal(missing.status,2);assert.ok(!missing.stderr.includes('PRIVATE_PATH_CANARY'));assert.ok(!missing.stderr.includes(root));
  const symlink=run(alias,'codex','--write');assert.equal(symlink.status,2);assert(!existsSync(join(real,'.codex')));
  const marker=run(fake,'gemini','--write');assert.equal(marker.status,2);assert(!existsSync(join(fake,'.gemini')));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test("a failed local proof never creates configuration or its parent",()=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'mck-no-proof-')));try{
  const isolated=join(root,'package'),mcp=join(isolated,'mcp'),project=join(root,'project');mkdirSync(mcp,{recursive:true});mkdirSync(project);mkdirSync(join(project,'.git'));
  // Exact setup script without its dependencies; the local proof must fail.
  writeFileSync(join(mcp,'setup-project.mjs'),readFileSync(script));writeFileSync(join(mcp,'server.mjs'),'');writeFileSync(join(mcp,'invoke.mjs'),'process.exitCode=2;');
  const result=spawnSync(process.execPath,[join(mcp,'setup-project.mjs'),'--project',project,'--client','codex','--write'],{encoding:'utf8',timeout:15000});
  assert.notEqual(result.status,0);assert(!existsSync(join(project,'.codex')));assert.equal(JSON.parse(result.stdout).status,'proof-failed-not-written');
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('all eight project templates publish exactly one ordinary config with private mode and no staging residue',{skip:!native},()=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'mck-eight-clients-')));try{
  const choices={codex:'.codex/config.toml',claude:'.mcp.json',gemini:'.gemini/settings.json',antigravity:'.agents/mcp_config.json','opencode-v1':'opencode.json','opencode-v2':'opencode.jsonc',copilot:'.mcp.json',cursor:'.cursor/mcp.json'};
  for(const [client,path] of Object.entries(choices)){
   const project=join(root,client);mkdirSync(project);writeFileSync(join(project,'.git'),'gitdir: /fictional/worktree-marker\n');
   const result=run(project,client,'--write');assert.equal(result.status,0,client+result.stderr);
   const out=JSON.parse(result.stdout),target=join(project,path),raw=readFileSync(target,'utf8');assert.equal(out.status,'created');assert.equal(out.projectConfig,path);assert.equal(out.proposedConfig,raw);assert.ok(lstatSync(target).isFile());
   if(process.platform!=='win32')assert.equal(lstatSync(target).mode&0o777,0o600);
   if(client==='codex')assert.match(raw,/\[mcp_servers\.mck\]/);else assert.ok(JSON.parse(raw));
   const files=readdirSync(project).sort();assert.deepEqual(files,['.git',path.split('/')[0]].sort());
   if(path.includes('/'))assert.deepEqual(readdirSync(join(project,path.split('/')[0])),[path.split('/')[1]]);
  }
 }finally{rmSync(root,{recursive:true,force:true});}
});
