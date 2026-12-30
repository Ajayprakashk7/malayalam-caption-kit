import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {loadCatalog,startStudio,BUNDLED_FONTS} from '../dist/index.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const catalog=loadCatalog();
test('Axis Lab offers exact browser-only assets, no generic static file access',async()=>{
 const {server,origin}=await startStudio();
 try{
   const home=await (await fetch(origin)).text();
   for(const id of ['nav-variation','variation-view','axis-family','axis-text','axis-sliders','axis-reset','axis-default','axis-current','axis-css','axis-copy','axis-colour-cards'])assert.equal((home.match(new RegExp('id="'+id+'"','g'))??[]).length,1);
   for(const f of catalog.browser_only_fonts){
    assert.ok(!BUNDLED_FONTS.includes(f.family));
    for(const a of f.files){
      const r=await fetch(origin+'/'+a.path);
      assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'font/woff2');
      assert.equal(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'),a.sha256);
    }
    const lic=await fetch(origin+'/'+f.license_file);assert.equal(lic.status,200);
    assert.equal(createHash('sha256').update(Buffer.from(await lic.arrayBuffer())).digest('hex'),f.license_sha256);
   }
   for(const path of ['/browser-fonts/','/browser-fonts/SHA256SUMS.txt','/browser-fonts/unknown.woff2','/fonts/browser/Nupuram-Color.colrv1.woff2','/browser-fonts/%2e%2e/package.json'])assert.equal((await fetch(origin+path)).status,404,path);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('Static Axis Lab includes same exact allowlisted assets and licenses, package includes separate directory',()=>{
 const parent=mkdtempSync(join(tmpdir(),'mck-axis-build-'));const dest=join(parent,'site');
 try{
   const result=spawnSync(process.execPath,[join(root,'scripts/build-pages.mjs'),dest],{encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);
   for(const f of catalog.browser_only_fonts){
    for(const a of f.files)assert.equal(createHash('sha256').update(readFileSync(join(dest,a.path))).digest('hex'),a.sha256);
    assert.equal(createHash('sha256').update(readFileSync(join(dest,f.license_file))).digest('hex'),f.license_sha256);
   }
   const html=readFileSync(join(dest,'index.html'),'utf8');assert.match(html,/id="variation-view"/);assert.match(html,/data-hosted="true"/);
   assert.ok(JSON.parse(readFileSync(join(root,'package.json'),'utf8')).files.includes('browser-fonts'));
 }finally{rmSync(parent,{recursive:true,force:true});}
});
