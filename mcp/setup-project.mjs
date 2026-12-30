#!/usr/bin/env node
/** Explicit project-only configuration and actual local MCP synthetic proof.
 * No provider process, model call, network listener, credentials, or global config. */
import {existsSync,lstatSync,mkdirSync,realpathSync,writeFileSync,accessSync,constants} from "node:fs";
import {resolve,dirname,join,delimiter,parse} from "node:path";
import {homedir} from "node:os";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const server=realpathSync(fileURLToPath(new URL("./server.mjs",import.meta.url)));
const node=realpathSync(process.execPath);
const invoke=fileURLToPath(new URL("./invoke.mjs",import.meta.url));
const stdio={command:node,args:[server]};
const mcpServers={mcpServers:{mck:stdio}};
const json=value=>JSON.stringify(value,null,2)+"\n";
const configs={
  codex:{executable:"codex",file:".codex/config.toml",text:`[mcp_servers.mck]\ncommand = ${JSON.stringify(node)}\nargs = [${JSON.stringify(server)}]\n`,verify:"Open a trusted project and check mcpServerStatus/list or tools; codex mcp list only confirms configuration."},
  claude:{executable:"claude",file:".mcp.json",text:json(mcpServers),verify:"Open project, review host approval, then claude mcp list."},
  gemini:{executable:"gemini",file:".gemini/settings.json",text:json(mcpServers),verify:"Open trusted project and use /mcp list; untrusted projects are intentionally disabled."},
  antigravity:{executable:"agy",file:".agents/mcp_config.json",text:json(mcpServers),verify:"Open the workspace and review MCP settings and trust."},
  "opencode-v1":{executable:"opencode",file:"opencode.json",text:json({mcp:{mck:{type:"local",command:[node,server],enabled:true}}}),verify:"OpenCode 1.2.26: opencode mcp list reports connected."},
  "opencode-v2":{executable:"opencode",file:"opencode.jsonc",text:json({mcp:{servers:{mck:{type:"local",command:[node,server],codemode:false,pool:false,timeout:{execution:35000}}}}}),verify:"OpenCode V2: opencode mcp list; version-specific config."},
  copilot:{executable:"copilot",file:".mcp.json",text:json({mcpServers:{mck:{type:"local",...stdio}}}),verify:"Recent Copilot CLI: copilot mcp list; older versions use /mcp."},
  cursor:{executable:"cursor-agent",file:".cursor/mcp.json",text:json(mcpServers),verify:"Review MCP Tools in Cursor; CLI versions vary."},
};
function installed(command){
  const names=process.platform==="win32"?[command,command+".exe",command+".cmd"]:[command];
  for(const root of (process.env.PATH??"").split(delimiter).filter(Boolean))for(const name of names){
    try{accessSync(join(root,name),constants.X_OK);if(lstatSync(join(root,name)).isFile()||lstatSync(join(root,name)).isSymbolicLink())return true;}catch{}
  }return false;
}
function safeProject(raw){
  const candidate=resolve(raw),root=realpathSync(candidate);
  if(!lstatSync(root).isDirectory()||root===parse(root).root||root===realpathSync(homedir()))throw Error("Choose a specific existing project directory, not your home or filesystem root.");
  return root;
}
function configTarget(root,file){
  const target=join(root,file);
  const parts=file.split("/").slice(0,-1);let current=root;
  for(const part of parts){
    current=join(current,part);
    if(existsSync(current)){const stat=lstatSync(current);if(stat.isSymbolicLink()||!stat.isDirectory())throw Error("Project configuration parent is not a real directory.");}
    else if(lstatMaybe(current))throw Error("Project configuration parent is a symlink or invalid entry.");
  }
  return target;
}
function lstatMaybe(path){try{return lstatSync(path);}catch(e){if(e.code==="ENOENT")return null;throw e;}}
function proof(){
  const env={};for(const key of ["HOME","USERPROFILE","PATH","SystemRoot","WINDIR","LANG","LC_ALL","TMPDIR","TEMP","TMP"])if(typeof process.env[key]==="string")env[key]=process.env[key];
  const result=spawnSync(node,[invoke,"call"],{input:JSON.stringify({tool:"mck_compare_fonts",arguments:{text:"മലയാളം",families:["Manjari"],profile:"720x1280",weight:"normal"}}),encoding:"utf8",timeout:40000,maxBuffer:512000,env,windowsHide:true});
  let p;try{p=JSON.parse(result.stdout);}catch{return {invoked:false,nativeProof:false,reason:"Local adapter unavailable; install reviewed locked MCP dependencies and build optional native helpers."};}
  const row=p.result?.results?.[0];
  return {invoked:p.ok===true,nativeProof:row?.measured===true&&row.coveragePass===true&&row.fits===true,engine:p.result?.engine??null,reason:p.ok===true?null:"Local native proof failed; check optional Pango helper and dependencies."};
}
try{
  const args=process.argv.slice(2),values={};let write=false;
  while(args.length){const flag=args.shift();if(flag==="--write"&&!write){write=true;continue;}if(!["--project","--client"].includes(flag)||Object.hasOwn(values,flag)||!args.length)throw Error("Use --project DIRECTORY --client ID [--write].");values[flag]=args.shift();}
  const choice=values["--client"],config=configs[choice];
  if(!values["--project"]||!Object.hasOwn(configs,choice))throw Error("Use --project DIRECTORY --client "+Object.keys(configs).join("|")+" [--write].");
  const project=safeProject(values["--project"]),target=configTarget(project,config.file);
  if(write&&!lstatMaybe(join(project,".git")))throw Error("Project-only write requires an existing Git workspace root.");
  const previous=lstatMaybe(target);
  let status="planned";
  if(previous){if(previous.isSymbolicLink()||!previous.isFile()||previous.size>262144)throw Error("Existing configuration is not a safe ordinary file.");status="existing-config-preserved";}
  else if(write){mkdirSync(dirname(target),{recursive:true});configTarget(project,config.file);writeFileSync(target,config.text,{flag:"wx",mode:0o600});status="created";}
  const local=proof();
  console.log(json({schemaVersion:1,client:choice,executableOnPath:installed(config.executable),projectConfig:config.file,status,proposedConfig:config.text,hostDiscovered:null,hostModelInvoked:null,localToolProof:local,hostVerification:config.verify,scope:"Project config only. Local synthetic tool proof is not host discovery or model invocation; review host trust and tool permissions normally."}));
  if(status==="existing-config-preserved"||!local.nativeProof)process.exitCode=1;
}catch(e){console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=2;}
