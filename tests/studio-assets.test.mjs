import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,writeFileSync,unlinkSync,rmSync,symlinkSync,readFileSync,renameSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex');
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const font='fonts/NotoSansMalayalam-variable.ttf';
const art='docs/images/film-title-kinetic.png';
const canary=Buffer.from('SYNTHETIC_STUDIO_NOT_A_PUBLIC_ASSET');
async function fixture(fn){
 const base=mkdtempSync(join(tmpdir(),'mck-studio-assets-')),app=join(base,'app');
 try{
  for(const item of ['dist','fonts','browser-fonts','studio','docs','catalog.json','package.json','scripts/build-pages.mjs','LICENSE','THIRD-PARTY.md','mcp/tool-contract.json'])cpSync(join(root,item),join(app,item),{recursive:true});
  const outside=join(base,'outside.txt');writeFileSync(outside,canary);
  const {startStudio}=await import(pathToFileURL(join(app,'dist/studio.js')).href);
  await fn(app,outside,startStudio);
 }finally{rmSync(base,{recursive:true,force:true});}
}
const close=async s=>{s.server.closeAllConnections();await new Promise(r=>s.server.close(r));};
test('Studio refuses a symlinked allowlisted local native font before opening its server',()=>fixture(async(app,outside,startStudio)=>{
 const path=join(app,font);unlinkSync(path);symlinkSync(outside,path);
 await assert.rejects(async()=>{const s=await startStudio();await close(s);},/asset|integrity|unsafe/i);
}));
test('Studio serves only verified snapshotted font and art bytes after source path replacement',()=>fixture(async(app,outside,startStudio)=>{
 const expectedFont=readFileSync(join(app,font)),expectedArt=readFileSync(join(app,art));
 const s=await startStudio();
 try{
  for(const item of [font,art]){const p=join(app,item);unlinkSync(p);symlinkSync(outside,p);}
  for(const [url,expected] of [['/'+font,expectedFont],['/title-references/film-title-kinetic.png',expectedArt]]){
   const r=await fetch(s.origin+url);assert.equal(r.status,200);
   const received=Buffer.from(await r.arrayBuffer());
   assert.ok(!received.equals(canary),'Synthetic outside bytes exposed by allowlisted URL');
   assert.equal(sha(received),sha(expected));
  }
 }finally{await close(s);}
}));
test('Studio refuses tampered native font and license bytes before opening its server',()=>fixture(async(app,_outside,startStudio)=>{
 const p=join(app,font);const bytes=readFileSync(p);writeFileSync(p,canary);
 await assert.rejects(async()=>{const s=await startStudio();await close(s);},/asset|integrity|unsafe/i);writeFileSync(p,bytes);
 const license=join(app,'fonts/licenses/Baloo-OFL.txt');writeFileSync(license,canary);
 await assert.rejects(async()=>{const s=await startStudio();await close(s);},/asset|integrity|unsafe/i);
}));

test('Studio refuses symlinked ancestor directories and oversized ordinary static assets',()=>fixture(async(app,outside,startStudio)=>{
 const fonts=join(app,'fonts'),alias=join(dirname(outside),'outside-fonts');renameSync(fonts,alias);symlinkSync(alias,fonts,'dir');
 await assert.rejects(async()=>{const s=await startStudio();await close(s);},/asset|integrity|unsafe/i);
 unlinkSync(fonts);renameSync(alias,fonts);
 writeFileSync(join(app,'studio/style.css'),Buffer.alloc(16*1024*1024+1));
 await assert.rejects(async()=>{const s=await startStudio();await close(s);},/asset|integrity|unsafe/i);
}));

test('static Pages build refuses altered native license and symlinked source assets even when exact bytes match',()=>fixture(async(app,outside)=>{
 const license=join(app,'fonts/licenses/Baloo-OFL.txt'),original=readFileSync(license);
 const run=(name)=>spawnSync(process.execPath,[join(app,'scripts/build-pages.mjs'),join(dirname(outside),name)],{encoding:'utf8',timeout:15000});
 writeFileSync(license,canary);
 assert.notEqual(run('bad-license').status,0,'Tampered native license accepted for static publication');
 writeFileSync(license,original);
 const p=join(app,font),bytes=readFileSync(p);writeFileSync(outside,bytes);unlinkSync(p);symlinkSync(outside,p);
 assert.notEqual(run('symlink-asset').status,0,'Symlink accepted for static publication');
 unlinkSync(p);writeFileSync(p,bytes);
 const good=run('valid-build');assert.equal(good.status,0,good.stderr);
 assert.equal(sha(readFileSync(join(dirname(outside),'valid-build',font))),sha(bytes));
}));
