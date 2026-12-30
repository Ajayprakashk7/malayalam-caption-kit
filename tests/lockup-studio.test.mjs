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
const config={title:'മഴയുടെ ഓർമ്മ',translation:'MONSOON MEMORY',metadata:'EPISODE 01',theme:'monsoon',layout:'lower-left',profile:'720x1280'};
test('Studio lockup mode serves only allowlisted reference assets and strictly authorizes requests',async()=>{
 const {server,origin}=await startStudio();
 try{
  const html=await (await fetch(origin)).text();for(const id of ['panel-lockup','lockup-stage','lockup-title','lockup-translation','lockup-metadata','lockup-theme','lockup-layout','lockup-profile','lockup-render','lockup-config','lockup-copy-mcp'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1);
  const manifest=await(await fetch(origin+'/lockup-references/manifest.json')).json();assert.equal(manifest.records.length,3);
  for(const record of manifest.records){
   const r=await fetch(origin+'/lockup-references/'+record.file);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');
   const bytes=Buffer.from(await r.arrayBuffer());assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256);assert.equal(bytes.readUInt32BE(16),720);assert.equal(bytes.readUInt32BE(20),1280);assert.equal(bytes[25],6);
  }
  for(const path of ['/lockup-references/','/lockup-references/unknown.png','/lockup-references/%2e%2e/package.json','/api/lockup'])assert.equal((await fetch(origin+path)).status,404);
  const good={'Content-Type':'application/json',Origin:origin};
  const send=(value,headers)=>fetch(origin+'/api/lockup',{method:'POST',headers,body:JSON.stringify(value)});
  assert.equal((await send(config,good)).status,403);
  const {token}=await(await fetch(origin+'/api/session')).json();const auth={...good,'X-MCK-Token':token};
  assert.equal((await send(config,{...auth,Origin:'https://example.invalid'})).status,403);
  assert.equal((await send(config,{...auth,'Content-Type':'text/plain'})).status,403);
  for(const bad of [{...config,path:'/tmp/a.png'},{...config,font:'Custom'},{...config,profile:'4k'},{...config,title:'A'},{...config,translation:'x'.repeat(57)},{...config,metadata:'bad\u202e'},{...config,theme:'bad'},{...config,layout:'right'},{...config,title:12},{...config,metadata:null}]){
   const r=await send(bad,auth);assert.equal(r.status,400,JSON.stringify(bad));
   assert.equal(r.headers.get('x-mck-lockup-receipt'),null);
  }
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('Static Gallery includes actual native lockup reference assets and unchanged receipt provenance',()=>{
 const parent=mkdtempSync(join(tmpdir(),'mck-lockup-pages-'));const dest=join(parent,'site');
 try{
   const result=spawnSync(process.execPath,[join(root,'scripts/build-pages.mjs'),dest],{encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);
   const manifest=readFileSync(join(dest,'lockup-references/manifest.json'));assert.deepEqual(manifest,readFileSync(join(root,'studio/lockup-references/manifest.json')));
   for(const record of JSON.parse(manifest).records)assert.equal(createHash('sha256').update(readFileSync(join(dest,'lockup-references',record.file))).digest('hex'),record.sha256);
   const html=readFileSync(join(dest,'index.html'),'utf8');assert.match(html,/data-hosted="true"/);assert.match(html,/id="panel-lockup"/);
 }finally{rmSync(parent,{recursive:true,force:true});}
});
