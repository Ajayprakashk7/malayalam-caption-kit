import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {TITLE_STYLES,renderTitle,startStudio} from '../dist/index.js';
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

test('title fit diagnostic identifies overflow versus glyph failure and leaves failed CLI output absent',()=>{
  const samples=['മലയാളം ഭാഷ മനോഹരമാണ്','അന്താരാഷ്ട്രീകരണത്തിന്റെ ഫലം'];
  for(const [i,text] of samples.entries()){
    const input=join(dir,'wide-'+i+'.txt'),out=join(dir,'wide-'+i+'.png');
    writeFileSync(input,text);
    const r=spawnSync(process.execPath,[cli,'title',input,out,'--title-style','noir'],{encoding:'utf8'});
    assert.equal(r.status,2,r.stderr);assert.ok(!existsSync(out));assert.equal(readFileSync(input,'utf8'),text);
    const f=JSON.parse(r.stderr).error.fitFailure;
    assert.equal(f.code,'TITLE_INK_OVERFLOW');assert.equal(f.scope,'native-title-ink-and-art');
    assert.ok(f.inkWidthPx>f.usableWidthPx);assert.equal(f.usableWidthPx,561);
    assert.equal(f.unknownGlyphs,0);assert.equal(f.fallback,false);assert.equal(f.sourceChanged,false);
    assert.ok(!r.stderr.includes(text));
    assert.ok(renderTitle(text,'heritage').png.length>1000); // different style, same wording
  }
  assert.throws(()=>renderTitle('\u{10ffff}','noir'),e=>e.details.code==='TITLE_GLYPH_COVERAGE'&&e.details.unknownGlyphs>0);
});
test('authenticated local Studio title API returns actual fit diagnosis not a PNG',async()=>{
  const {server,origin}=await startStudio();
  try{
    const {token}=await (await fetch(origin+'/api/session')).json();
    const headers={'Content-Type':'application/json',Origin:origin,'X-MCK-Token':token};
    const text='മലയാളം ഭാഷ മനോഹരമാണ്';
    const result=await fetch(origin+'/api/title',{method:'POST',headers,body:JSON.stringify({text,style:'noir',profile:'720x1280'})});
    assert.equal(result.status,400);assert.match(result.headers.get('content-type'),/json/);
    const f=(await result.json()).fitFailure;assert.equal(f.code,'TITLE_INK_OVERFLOW');assert.ok(f.inkWidthPx>f.usableWidthPx);assert.equal(f.artifactCreated,false);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
