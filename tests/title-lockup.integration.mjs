import test from 'node:test';
import assert from 'node:assert/strict';
import {renderTitleLockup} from '../dist/index.js';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=mkdtempSync(join(tmpdir(),'mck-lockup-test-'));
test.after(()=>rmSync(dir,{recursive:true,force:true}));
const samples=[
 {theme:'monsoon',title:'മഴയുടെ ഓർമ്മ',translation:'MONSOON MEMORY',metadata:'EPISODE 01',layout:'lower-left'},
 {theme:'heritage',title:'കടലിന്റെ കഥ',translation:'THE SEA REMEMBERS',metadata:'CHAPTER 03',layout:'center'},
 {theme:'noir',title:'നിഴലിന്റെ\nദേശം',translation:'THE LAND OF SHADOWS',layout:'lower-left'}
];
for(const sample of samples)for(const [w,h] of [[720,1280],[1080,1920]])test(sample.theme+' '+w+' alpha proof and measured hierarchy',()=>{
 const result=renderTitleLockup(sample,w,h),receipt=result.receipt;
 const output=join(dir,sample.theme+'-'+w+'.png');writeFileSync(output,result.png);
 const decoded=spawnSync('ffmpeg',['-v','error','-i',output,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{timeout:20000,maxBuffer:12*1024*1024});
 assert.equal(decoded.status,0,decoded.stderr?.toString());assert.equal(decoded.stdout.length,w*h*4);
 const bounds=receipt.roles.map(()=>({left:w,right:-1,top:h,bottom:-1,count:0}));
 let n=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(decoded.stdout[(y*w+x)*4+3]){
  n++;const band=receipt.roles.findIndex(r=>y>=r.alpha.top&&y<=r.alpha.bottom);
  assert.ok(band>=0,'Unexpected visible pixel outside role bands');const b=bounds[band];
  b.left=Math.min(b.left,x);b.right=Math.max(b.right,x);b.top=Math.min(b.top,y);b.bottom=Math.max(b.bottom,y);b.count++;
 }
 assert.equal(n,receipt.visiblePixels);assert.ok(n>2000&&n<w*h*.35);
 for(const [i,r] of receipt.roles.entries()){
  const {count,...box}=bounds[i];assert.deepEqual(box,r.alpha);assert.equal(count,r.visiblePixels);
  assert.ok(box.left>=receipt.safe.left&&box.right<=receipt.safe.right&&box.top>=receipt.safe.top&&box.bottom<=receipt.safe.bottom);
  if(i)assert.ok(box.top>bounds[i-1].bottom);
 }
 const title=receipt.roles.find(r=>r.role==='title'),translation=receipt.roles.find(r=>r.role==='translation'),meta=receipt.roles.find(r=>r.role==='metadata');
 assert.ok(title.fontSize>=translation.fontSize*1.9);assert.equal(translation.font,'Noto Sans Malayalam');
 if(meta)assert.ok(translation.fontSize>=meta.fontSize*1.3);
 if(sample.layout==='lower-left'){
  assert.ok(receipt.roles.every(r=>Math.abs(r.alpha.left-title.alpha.left)<=4));
  assert.ok(receipt.roles[0].alpha.top>=h*.5);
  assert.ok(receipt.safe.right<=w*.78);
 }else for(const r of receipt.roles)assert.ok(Math.abs((r.alpha.left+r.alpha.right)/2-w/2)<=5);
});
test('Actual engine fails closed on too-long role or unsupported glyph without silent fallback',()=>{
 const valid=samples[0];
 for(const bad of [{...valid,title:'മലയാളം'.repeat(7)},{...valid,translation:'W'.repeat(54)},{...valid,translation:'MALAYALAM 🦄'},{...valid,translation:'MALAYALAM 𐀀'}])assert.throws(()=>renderTitleLockup(bad),/failed|oversized/);
});
test('CLI lockup emits JSON receipt and refuses overwriting existing output',()=>{
 const cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url));const src=join(dir,'lockup.json'),dest=join(dir,'cli.png');
 writeFileSync(src,JSON.stringify(samples[0]));
 const args=[cli,'lockup',src,dest,'720x1280'];let first=spawnSync(process.execPath,args,{encoding:'utf8'});
 assert.equal(first.status,0,first.stderr);assert.equal(JSON.parse(first.stdout).width,720);
 const prior=readFileSync(dest);const second=spawnSync(process.execPath,args,{encoding:'utf8'});
 assert.equal(second.status,2);assert.deepEqual(readFileSync(dest),prior);
});
