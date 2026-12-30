import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,symlinkSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
const script=fileURLToPath(new URL("./setup-project.mjs",import.meta.url));
const native=existsSync(fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url)));
const run=(project,client,...flags)=>spawnSync(process.execPath,[script,"--project",project,"--client",client,...flags],{encoding:"utf8",timeout:50000});
test("project-only setup proves local tool, creates only explicitly, never reads or overwrites existing config",{skip:!native},()=>{
  const root=mkdtempSync(join(tmpdir(),"mck-connect-"));try{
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
