import test from 'node:test';
import assert from 'node:assert/strict';
import {startStudio,loadCatalog,TITLE_STYLES} from '../dist/index.js';
import {alphaProof} from '../dist/editor-pack.js';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('..',import.meta.url));
const expected=['etched','kinetic','lumen','risograph','rit-ala','rit-keram','rit-lasya','rit-indira','rit-thaara','rit-lekha','rit-ezhuthu','rit-kutty','rit-sundar','rit-uroob','rit-keraleeyam'].sort();
test('Studio serves exact native title PNGs and evidence provenance, not general files',async()=>{
 const {server,origin}=await startStudio();
 try{
  const manifest=await(await fetch(origin+'/film-title-references.json')).json();assert.deepEqual(manifest.records.map(r=>r.id).sort(),expected);
  const catalog=loadCatalog();assert.equal(catalog.title_styles.length,10+manifest.records.length);assert.deepEqual(new Set(catalog.title_styles.map(r=>r.id)),new Set(Object.keys(TITLE_STYLES)));
  for(const record of manifest.records){
   const r=await fetch(origin+'/title-references/'+record.file);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');
   const bytes=Buffer.from(await r.arrayBuffer());assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256);
   assert.equal(bytes.readUInt32BE(16),720);assert.equal(bytes.readUInt32BE(20),1280);assert.equal(bytes[25],6);if(record.bytes!==undefined)assert.equal(bytes.length,record.bytes);
   if(record.id.startsWith("rit-")){const {bounds}=alphaProof(bytes,720,1280);assert.ok(bounds.top>=460&&bounds.bottom<820,"Native ink must remain fully visible in 2:1 center crop");}
   const results=await(await fetch(origin+'/api/find?kind=title&q='+record.id)).json();assert.ok(results.some(x=>x.record.id===record.id));
  }
  const legacy=await fetch(origin+'/preview.png');assert.equal(legacy.status,200);
  const guide=await(await fetch(origin+'/heritage-lettering-reference.md')).text();assert.match(guide,/1843 Keralolpathi/);assert.match(guide,/1872 A Malayalam and English Dictionary/);assert.match(guide,/not a blanket reuse license/);
  const html=await(await fetch(origin)).text();for(const id of ['native-reference-total','film-title-reference-grid','heritage-reading-guide','title-reference-description'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1);
  for(const path of ['/title-references/','/title-references/unknown.png','/title-references/%2e%2e/package.json','/docs/images/film-title-kinetic.png'])assert.equal((await fetch(origin+path)).status,404);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('Static Gallery explicitly copies all fifteen exact references, original sprite and rights guide',()=>{
 const parent=mkdtempSync(join(tmpdir(),'mck-film-gallery-')),dest=join(parent,'site');
 try{
   const result=spawnSync(process.execPath,[join(root,'scripts/build-pages.mjs'),dest],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
   const manifest=readFileSync(join(dest,'film-title-references.json'));assert.deepEqual(manifest,readFileSync(join(root,'studio/film-title-references.json')));
   for(const record of JSON.parse(manifest).records)assert.equal(createHash('sha256').update(readFileSync(join(dest,'title-references',record.file))).digest('hex'),record.sha256);
   assert.deepEqual(readFileSync(join(dest,'preview.png')),readFileSync(join(root,'docs/images/cinematic-title-reference.png')));
   assert.deepEqual(readFileSync(join(dest,'heritage-lettering-reference.md')),readFileSync(join(root,'docs/heritage-lettering-reference.md')));
 }finally{rmSync(parent,{recursive:true,force:true});}
});
