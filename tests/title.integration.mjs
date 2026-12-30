import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {TITLE_STYLES,renderTitle} from '../dist/index.js';
const dir=mkdtempSync(join(tmpdir(),'mck-title-proof-'));
const cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url));
const src=join(dir,'title.txt');
writeFileSync(src,'നിഴലിന്റെ\nദേശങ്ങൾ\n');
test.after(()=>rmSync(dir,{recursive:true,force:true}));
for(const style of Object.keys(TITLE_STYLES))test(`title ${style}: visible, transparent, safe bounds`,()=>{
  const out=join(dir,style+'.png');
  const r=spawnSync(process.execPath,[cli,'title',src,out,'--title-style',style],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  const png=readFileSync(out);
  assert.equal(png.readUInt32BE(16),720);
  assert.equal(png.readUInt32BE(20),1280);
  assert.equal(png[25],6);
  const decoded=spawnSync('ffmpeg',['-v','error','-i',out,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{maxBuffer:8*1024*1024,timeout:20_000});
  assert.equal(decoded.status,0,decoded.stderr?.toString());
  assert.equal(decoded.stdout.length,720*1280*4);
  let n=0, transparent=0,minX=720,maxX=-1,minY=1280,maxY=-1;
  for(let y=0;y<1280;y++)for(let x=0;x<720;x++){
    const a=decoded.stdout[(y*720+x)*4+3];
    if(a===0)transparent++;
    if(a>32){n++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  }
  assert.ok(n>3000&&transparent>720*1280*.65);
  assert.ok(minX>=55&&maxX<=665&&minY>=340&&maxY<=940,`bounds: ${minX},${minY},${maxX},${maxY}`);
  const again=spawnSync(process.execPath,[cli,'title',src,out,'--title-style',style],{encoding:'utf8'});
  assert.equal(again.status,2);assert.deepEqual(readFileSync(out),png);
});
test('1080 profile and invalid text/style/unsupported glyphs',()=>{
  const r=renderTitle('കേരളം','heritage',1080,1920);
  assert.equal(r.png.readUInt32BE(16),1080);
  assert.equal(r.png.readUInt32BE(20),1920);
  for(const text of ['','a\nb\nc\nd','ിഅ','\u{10ffff}','ക'.repeat(100),'\u202Eകേരളം']){
    assert.throws(()=>renderTitle(text,'ember'));
  }
  assert.throws(()=>renderTitle('കേരളം','__proto__'));
});
test('all fourteen 1080p styles are decodable with nonempty alpha inside frame',()=>{
  for(const style of Object.keys(TITLE_STYLES)){
    const out=join(dir,style+'-1080.png');
    writeFileSync(out,renderTitle('നിഴലിന്റെ\nദേശങ്ങൾ',style,1080,1920).png);
    const r=spawnSync('ffmpeg',['-v','error','-i',out,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{maxBuffer:10*1024*1024,timeout:20_000});
    assert.equal(r.status,0,r.stderr?.toString());
    assert.equal(r.stdout.length,1080*1920*4);
    let visible=0, minX=1080,maxX=-1,minY=1920,maxY=-1;
    for(let y=0;y<1920;y++)for(let x=0;x<1080;x++){
      if(r.stdout[(y*1080+x)*4+3]>32){visible++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
    }
    assert.ok(visible>6000&&visible<1080*1920*.35,style);
    assert.ok(minX>=80&&maxX<=1000&&minY>=510&&maxY<=1410,`${style}: ${minX},${minY},${maxX},${maxY}`);
  }
});
