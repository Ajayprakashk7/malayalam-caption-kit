import test from 'node:test';
import assert from 'node:assert/strict';
import {renderTitle,loadCatalog,TITLE_STYLES} from '../dist/index.js';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'mck-film-title-proof-'));
test.after(()=>rmSync(dir,{recursive:true,force:true}));
const samples={kinetic:'മിന്നലിന്റെ വഴി',etched:'കല്ലിന്റെ ഓർമ്മ',risograph:'നഗരത്തിന്റെ താളം',lumen:'മൗനത്തിന്റെ വെളിച്ചം'};
const catalog=loadCatalog();
for(const [style,text] of Object.entries(samples))for(const [w,h] of [[720,1280],[1080,1920]])test(style+' native '+w+' actual all-alpha footprint',()=>{
 const r=renderTitle(text,style,w,h);const file=join(dir,style+'-'+w+'.png');writeFileSync(file,r.png);
 const decoded=spawnSync('ffmpeg',['-v','error','-i',file,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{maxBuffer:12*1024*1024,timeout:20000});
 assert.equal(decoded.status,0,decoded.stderr?.toString());assert.equal(decoded.stdout.length,w*h*4);
 let visible=0,minX=w,minY=h,maxX=-1,maxY=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(decoded.stdout[(y*w+x)*4+3]){
   visible++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
 }
 assert.ok(visible>2000&&visible<w*h*.35);
 assert.ok(minX>=w*.075&&maxX<w*.925&&minY>=h*.265&&maxY<h*.735);
 const f=catalog.title_styles.find(x=>x.id===style);
 assert.equal(f.font,TITLE_STYLES[style].font);assert.equal(f.native_variation,TITLE_STYLES[style].variation);
 assert.match(f.motion_note,/PNG is static/);
 const declared=catalog.fonts.find(x=>x.family===f.font);
 if(f.native_variation)for(const axis of f.native_variation.split(',')){
   const [tag,value]=axis.split('='),a=declared.axes.find(x=>x.tag===tag);
   assert.ok(a&&Number(value)>=a.min&&Number(value)<=a.max,axis);
 }
 // The exposed reference assets are native PNGs, not a browser mock.
 if(w===720){
   const png=readFileSync(new URL('../docs/images/film-title-'+style+'.png',import.meta.url));
   assert.equal(png.readUInt32BE(16),720);assert.equal(png.readUInt32BE(20),1280);assert.equal(png[25],6);
 }
});
test('All four reject unsupported glyphs and oversized titles without fallback',()=>{
 for(const style of Object.keys(samples))for(const text of ['കേരളം 𐀀','ിഅ','ക'.repeat(85)])assert.throws(()=>renderTitle(text,style));
});
