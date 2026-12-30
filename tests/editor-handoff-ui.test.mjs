import test from 'node:test';
import assert from 'node:assert/strict';
import {startStudio} from '../dist/index.js';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('..',import.meta.url));
test('Editor handoff visual entry has bounded inputs, manual import boundary and contribution links',async()=>{
 const {server,origin}=await startStudio();
 try{
  const html=await(await fetch(origin)).text();
  for(const id of ['panel-handoff','handoff-stage','handoff-title-kind','handoff-lockup-title','handoff-title-text','handoff-start','handoff-end','handoff-format','handoff-caption-style','handoff-captions','handoff-ass','handoff-profile','handoff-build','handoff-download','handoff-sample-download','handoff-cli-copy','handoff-mcp-copy']){
   assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1,id);
  }
  assert.match(html,/Manual file import only/);assert.match(html,/No CapCut plugin/);assert.match(html,/availability varies by region/i);
  assert.match(html,/github\.com\/Ajayprakashk7\/malayalam-caption-kit\/contribute/);
  assert.match(html,/history-lockup\.json/);assert.match(html,/history-captions\.srt/);
  assert.match(html,/manual file handoff, not a native editor project/);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('Static handoff publishes the exact bounded synthetic ZIP, no generated user bundle',()=>{
 const parent=mkdtempSync(join(tmpdir(),'mck-editor-ui-')),dest=join(parent,'site');
 try{
   const result=spawnSync(process.execPath,[join(root,'scripts/build-pages.mjs'),dest],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
   const manifest=readFileSync(join(dest,'editor-sample/manifest.json'));assert.deepEqual(manifest,readFileSync(join(root,'studio/editor-sample/manifest.json')));
   const sample=JSON.parse(manifest),bytes=readFileSync(join(dest,'editor-sample/editor-handoff.zip'));
   assert.equal(bytes.length,sample.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),sample.sha256);assert.equal(sample.kind,'portable-editor-handoff-sample');
   const html=readFileSync(join(dest,'index.html'),'utf8');assert.match(html,/data-hosted="true"/);assert.match(html,/id="handoff-sample-download"/);
 }finally{rmSync(parent,{recursive:true,force:true});}
});
