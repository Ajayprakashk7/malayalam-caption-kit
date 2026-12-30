import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync,spawn} from "node:child_process";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {existsSync,readFileSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
const invoke=fileURLToPath(new URL("./invoke.mjs",import.meta.url)),server=fileURLToPath(new URL("./server.mjs",import.meta.url));
const native=existsSync(fileURLToPath(new URL("../native/bin/mck-pango-title",import.meta.url)));
const sha=b=>createHash("sha256").update(b).digest("hex");
const raw=(input,...flags)=>spawnSync(process.execPath,[invoke,"call",...flags],{input,encoding:"utf8",timeout:40_000,maxBuffer:10_000_000});
const call=(tool,args={},...flags)=>{
  const p=raw(JSON.stringify({tool,arguments:args}),...flags);
  assert.equal(p.stderr,"");assert.equal(p.status,0,p.stdout);return JSON.parse(p.stdout);
};
const sample="1\n00:00:00,000 --> 00:00:04,000\nകേരളം";
test("schema is genuine 16-tool local MCP contract; JSON invoke matches real protocol result",async()=>{
  const p=spawnSync(process.execPath,[invoke,"schema"],{encoding:"utf8",timeout:15_000});
  assert.equal(p.status,0,p.stdout);assert.equal(p.stderr,"");
  const tools=JSON.parse(p.stdout).tools,contract=JSON.parse(readFileSync(new URL("./tool-contract.json",import.meta.url),"utf8"));
  assert.equal(tools.length,16);
  assert.deepEqual(tools.map(({name,title,description,inputSchema,annotations})=>({name,title,description,inputSchema,annotations})).sort((a,b)=>a.name.localeCompare(b.name)),contract.tools);
  const args={target:"browser-preview",role:"title",family:"Nupuram",axes:[{tag:"SOFT",value:77}]};
  const r=call("mck_plan_typography",args);
  const c=new Client({name:"invoke-compare",version:"1"});
  await c.connect(new StdioClientTransport({command:process.execPath,args:[server]}));
  try{assert.deepEqual(r.result,(await c.callTool({name:"mck_plan_typography",arguments:args})).structuredContent);}
  finally{await c.close();}
});
test("oversize, invalid UTF8, invalid tools/fields, paths and canary errors never echoed",()=>{
  for(const input of ["x".repeat(128*1024+1),Buffer.from([0xff]),"{",JSON.stringify({tool:"mck_unknown",arguments:{}}),
    JSON.stringify({tool:"mck_capabilities",arguments:{},path:"/tmp/PRIVATE_CANARY"}),
    JSON.stringify({tool:"mck_font_details",arguments:{family:"/tmp/PRIVATE_CANARY"}}),
    JSON.stringify({tool:"mck_plan_typography",arguments:{target:"browser-preview",role:"title",family:"Malini",axes:[{tag:"wght",value:1000}]}})]){
    const p=raw(input);assert.ok(p.status>0,p.stdout);assert.equal(p.stderr,"");assert.equal(JSON.parse(p.stdout).ok,false);assert.ok(!p.stdout.includes("PRIVATE_CANARY"));
  }
});
test("real native assets verified, receipt only by default, explicit PNG/ASS/ZIP material", {skip:!native}, ()=>{
  const p=call("mck_render_title",{text:"കേരളം",style:"heritage"});
  assert.equal(p.artifact.included,false);assert.equal(p.artifact.base64,undefined);
  const image=call("mck_render_title",{text:"കേരളം",style:"heritage"},"--include-binary");
  const bytes=Buffer.from(image.artifact.base64,"base64");
  assert.equal(bytes.readUInt32BE(16),720);assert.equal(bytes.readUInt32BE(20),1280);
  assert.equal(sha(bytes),image.result.sha256);assert.equal(image.result.sha256,p.result.sha256);
  const ass=call("mck_export_captions",{subtitles:sample,style:"classic"});
  assert.equal(ass.result.ass,undefined);assert.equal(ass.result.textIncluded,false);
  const text=call("mck_export_captions",{subtitles:sample,style:"classic"},"--include-text");
  assert.equal(sha(Buffer.from(text.result.ass)),text.result.sha256);assert.equal(text.result.sha256,ass.result.sha256);
  const args={titleText:"കേരളം",subtitles:sample,titleStyle:"heritage",captionStyle:"classic"};
  const pack=call("mck_build_production_pack",args);assert.equal(pack.result.archiveIncluded,false);
  const zip=call("mck_build_production_pack",{...args,includeArchive:true},"--include-binary");
  const content=Buffer.from(zip.artifact.base64,"base64");assert.equal(content.readUInt32LE(0),0x04034b50);
  assert.equal(sha(content),zip.result.sha256);assert.equal(zip.result.sha256,pack.result.sha256);
  const editorArgs={title:{kind:"legacy",text:"കേരളം",style:"heritage"},captions:sample,captionStyle:"classic"};
  const editorReceipt=call("mck_build_editor_pack",editorArgs);assert.equal(editorReceipt.result.archiveIncluded,false);
  const editorZip=call("mck_build_editor_pack",{...editorArgs,includeArchive:true},"--include-binary");
  assert.equal(sha(Buffer.from(editorZip.artifact.base64,"base64")),editorZip.result.sha256);
  assert.equal(editorZip.result.sha256,editorReceipt.result.sha256);
  const denied=raw(JSON.stringify({tool:"mck_build_editor_pack",arguments:{...editorArgs,includeArchive:true}}));assert.ok(denied.status>0);assert.equal(JSON.parse(denied.stdout).ok,false);

});
test("one-shot cancellation leaves only unrelated temp sentinel",{skip:!native||process.platform==="win32"},async()=>{
  const root=mkdtempSync(join(tmpdir(),"mck-invoke-cancel-"));writeFileSync(join(root,"keep"),"safe");
  const p=spawn(process.execPath,[invoke,"call"],{env:{...process.env,TMPDIR:root,TMP:root,TEMP:root},stdio:["pipe","pipe","pipe"]});
  p.stdout.resume();p.stderr.resume();
  const ended=new Promise(resolve=>p.once("close",resolve));
  try{
    p.stdin.end(JSON.stringify({tool:"mck_recommend_typography",arguments:{text:"മലയാളം കേരളത്തിന്റെ കഥകൾ",kind:"title",profile:"1080x1920"}}));
    for(let i=0;i<300&&!readdirSync(root).some(n=>n.startsWith("mck-operation-"));i++)await new Promise(r=>setTimeout(r,10));
    assert.ok(readdirSync(root).some(n=>n.startsWith("mck-operation-")));
    p.kill("SIGTERM");await ended;
    for(let i=0;i<300&&readdirSync(root).length!==1;i++)await new Promise(r=>setTimeout(r,10));
    assert.deepEqual(readdirSync(root),["keep"]);
  }finally{if(p.exitCode===null){p.kill("SIGTERM");await ended;}rmSync(root,{recursive:true,force:true});}
});

test("fixed film instances through one-shot capability, recipe and native title PNG",{skip:!native},()=>{
  const caps=call("mck_capabilities").result;
  assert.equal(caps.titleStyles,25);assert.equal(caps.nativeCustomization.arbitraryAxisOverrides,false);
  assert.deepEqual(caps.nativeCustomization.fixedTitleStyles.map(s=>s.style).sort(),["etched","kinetic","risograph"]);
  const font=call("mck_font_details",{family:"Malini"}).result;
  assert.ok(font.nativeFixedTitleStyles.some(s=>s.style==="risograph"));
  for(const style of ["kinetic","etched","risograph","lumen"]){
    const recipe=call("mck_plan_typography",{target:"native",role:"title",style}).result;
    const rendered=call("mck_render_title",{text:"കേരളം",style},"--include-binary");
    assert.equal(recipe.recipeVersion,2);
    assert.deepEqual(recipe.effectiveAxes,rendered.result.nativeVariation.appliedPresetAxes);
    assert.equal(recipe.axisMode,rendered.result.nativeVariation.mode);
    assert.equal(sha(Buffer.from(rendered.artifact.base64,"base64")),rendered.result.sha256);
    assert.equal(rendered.result.width,720);
  }
  const denied=raw(JSON.stringify({tool:"mck_plan_typography",arguments:{target:"native",role:"title",style:"kinetic",axes:[{tag:"wght",value:700}]}}));
  assert.equal(denied.status,1);assert.equal(JSON.parse(denied.stdout).ok,false);
});

test("one-shot tool failure preserves bounded fit diagnosis without raw subtitle text",{skip:!native},()=>{
  const canary="W".repeat(60);
  const args={title:{kind:"legacy",text:"കേരളം",style:"heritage"},captions:"1\n00:00:00,000 --> 00:00:05,000\n"+canary,captionStyle:"classic"};
  const result=raw(JSON.stringify({tool:"mck_build_editor_pack",arguments:args}));
  assert.equal(result.status,1);
  const {error}=JSON.parse(result.stdout);assert.equal(error.code,"TOOL_FAILED");
  assert.equal(error.fitFailure.code,"CAPTION_HORIZONTAL_OVERFLOW");
  assert.ok(error.fitFailure.lines[0].widthPx>error.fitFailure.usableWidthPx);
  assert.equal(error.fitFailure.artifactCreated,false);assert.ok(!result.stdout.includes(canary));
});

test("one-shot title blocker includes typed native dimensions without source text",{skip:!native},()=>{
  const text="അന്താരാഷ്ട്രീകരണത്തിന്റെ ഫലം",r=raw(JSON.stringify({tool:"mck_render_title",arguments:{text,style:"noir"}}),"--include-binary");
  assert.equal(r.status,1);const {error}=JSON.parse(r.stdout);assert.equal(error.code,"TOOL_FAILED");
  assert.equal(error.fitFailure.code,"TITLE_INK_OVERFLOW");assert.ok(error.fitFailure.inkWidthPx>error.fitFailure.usableWidthPx);
  assert.equal(error.fitFailure.artifactCreated,false);assert.ok(!r.stdout.includes(text));
});

test("one-shot cue overlay archive requires explicit binary opt-in and returns exact digest",{skip:!native||!existsSync(fileURLToPath(new URL("../native/bin/mck-pango-cue-overlay",import.meta.url)))},()=>{
  const args={captions:sample,format:"srt",captionStyle:"classic",profile:"720x1280",fps:"24",durationMs:4000};
  const receipt=call("mck_build_cue_overlay_pack",args);assert.equal(receipt.result.archiveIncluded,false);assert.equal(receipt.artifact,undefined);
  const binary=call("mck_build_cue_overlay_pack",{...args,includeArchive:true},"--include-binary");
  const bytes=Buffer.from(binary.artifact.base64,"base64");assert.equal(sha(bytes),binary.result.sha256);assert.equal(sha(bytes),receipt.result.sha256);assert.equal(bytes.readUInt32LE(0),0x04034b50);
  for(const [a,flags] of [[{...args,includeArchive:true},[]],[args,["--include-binary"]]]){const denied=raw(JSON.stringify({tool:"mck_build_cue_overlay_pack",arguments:a}),...flags);assert.equal(denied.status,2);assert.equal(JSON.parse(denied.stdout).error.code,"INVALID_REQUEST");}
});

test("one-shot Glyph Clinic default text-free, explicit dual text opt-in and safe errors",{skip:!native},()=>{
  const subtitles="1\n00:00:00,000 --> 00:00:05,000\nA ഠ ൠ സ്ത്രീ ൻ ക്‍ മലയാളം";
  const args={subtitles,family:"Dyuthi",weight:"normal"};
  const r=call("mck_inspect_glyphs",args);assert.equal(r.result.textIncluded,false);assert.ok(!JSON.stringify(r).includes("ൠ"));assert.ok(!JSON.stringify(r).includes("codepoints"));
  const y=call("mck_inspect_glyphs",{...args,includeText:true},"--include-text");
  assert.equal(y.result.textIncluded,true);assert.ok(y.result.lines[0].issues.some(i=>i.sourceText==="ൠ"));
  for(const [a,flags] of [[{...args,includeText:true},[]],[args,["--include-text"]],[args,["--include-binary"]]]){
    const denied=raw(JSON.stringify({tool:"mck_inspect_glyphs",arguments:a}),...flags);
    assert.equal(denied.status,2);assert.equal(JSON.parse(denied.stdout).error.code,"INVALID_REQUEST");
  }
  const malformed=raw(JSON.stringify({tool:"mck_inspect_glyphs",arguments:{...args,subtitles:"PRIVATE_CANARY\ninvalid"}}));
  assert.equal(malformed.status,1);assert.ok(!malformed.stdout.includes("PRIVATE_CANARY"));assert.equal(malformed.stderr,"");
});
