import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BUNDLED_FONTS} from '../dist/index.js';
const catalog=JSON.parse(readFileSync(new URL('../catalog.json',import.meta.url),'utf8'));
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const family of ['Malini','Nupuram','Nupuram Calligraphy'])test(family+' variable binary matches catalog and has native-shaped corpus evidence',()=>{
 const f=catalog.fonts.find(x=>x.family===family);
 assert.ok(BUNDLED_FONTS.includes(family));assert.equal(f.license,'OFL-1.1');
 assert.equal(hash(read(f.license_file)),f.license_sha256);assert.match(read(f.license_file).toString(),/SIL Open Font License/);
 const b=read(f.files[0].path);assert.equal(hash(b),f.files[0].sha256);
 const tabs=new Map();
 for(let i=0;i<b.readUInt16BE(4);i++){let p=12+i*16;tabs.set(b.toString('ascii',p,p+4),b.readUInt32BE(p+8))}
 assert.ok(tabs.has('GSUB'));assert.ok(tabs.has('gvar'));assert.ok(tabs.has('HVAR'));
 let start=tabs.get('fvar'),offset=start+b.readUInt16BE(start+4),count=b.readUInt16BE(start+8),size=b.readUInt16BE(start+10);
 let actual=[];
 for(let i=0;i<count;i++){let p=offset+i*size;actual.push({tag:b.toString('ascii',p,p+4),min:b.readInt32BE(p+4)/65536,default:b.readInt32BE(p+8)/65536,max:b.readInt32BE(p+12)/65536})}
 assert.deepEqual(actual,f.axes);
 assert.equal(f.capabilities.native_variable_axes,false);
 assert.equal(f.coverage.corpus_sha256,hash(read('fonts/coverage-corpus.txt')));
 assert.equal(f.coverage.unknown_glyphs,0);assert.equal(f.coverage.fallback_runs,0);assert.equal(f.coverage.corpus_cases,46);
});
test('COLRv1 browser-only files retain licenses and never appear in regular native families',()=>{
 assert.ok(!readdirSync(new URL('../fonts/',import.meta.url)).includes('browser'));
 for(const f of catalog.browser_only_fonts){
  assert.ok(!BUNDLED_FONTS.includes(f.family));assert.ok(!catalog.fonts.some(x=>x.family===f.family));
  assert.equal(hash(read(f.license_file)),f.license_sha256);
  assert.match(f.files[0].path,/^browser-fonts\/[^/]+\.woff2$/);
  const b=read(f.files[0].path);assert.equal(b.toString('ascii',0,4),'wOF2');
  assert.equal(hash(b),f.files[0].sha256);
  assert.equal(f.capabilities.native_title_supported,false);
  assert.equal(f.capabilities.native_color_preservation,false);
  assert.equal(f.capabilities.browser_color_preview,'verified-chromium');
 }
});
