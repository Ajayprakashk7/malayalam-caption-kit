import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadCatalog,BUNDLED_FONTS} from '../dist/index.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
test('RIT redistributions preserve original bytes, exact licenses and real static weights',()=>{
 const catalog=loadCatalog();const corpus=read('fonts/coverage-corpus.txt');
 const expected={
  'RIT Karuna':{archive:'d02669d29220de523373fcb4ce6c627cabd85081a2e75ad7abe075e5ee23594e',files:[['RIT-Karuna-Bold.ttf',700,'ec34f5524d07db32a7753d5ef94dfd1ac28f91d19496ab2559b33625f086e7e0']],rfn:'Karuna'},
  'RIT Panmana':{archive:'71f68c8da8bfb3d7c6a3f28f7768711b374aeca0e546642310bff362d5ae3258',files:[['RIT-Panmana-Regular.ttf',400,'7553d5f48846c9116c4cfd5c578babacb3a44a4b66aadfe5ddcffc2c9b097d40']],rfn:'Panmana'},
  'RIT TN Joy':{archive:'3a5a9b7290136d32631c468a296978c564c663febda5d74dba6de8ed8ed3430b',files:[['RIT-tnjoy-regular.ttf',400,'8ccab2492791a96052ec04e75b4990010b5bf698a2c76643a603202f51da1ef9'],['RIT-tnjoy-bold.ttf',700,'ba0abd64bede43a9833b6fe054322b86eb87c52ab4f8e48e6fbff05de1a91b8c']],rfn:'TN Joy'},
 };
 for(const [family,data] of Object.entries(expected)){
  const f=catalog.fonts.find(x=>x.family===family);assert.ok(f);assert.ok(BUNDLED_FONTS.includes(family));
  assert.equal(f.upstream_archive_sha256,data.archive);assert.equal(f.license,'OFL-1.1');
  assert.equal(f.license_archive_entry,'fonts/LICENSE.txt');assert.match(f.license_source,/^https:\/\/gitlab\.com\/rit-fonts\//);
  const lic=read(f.license_file);assert.equal(sha(lic),f.license_sha256);assert.match(lic.toString(),/SIL OPEN FONT LICENSE Version 1\.1/i);assert.ok(lic.toString().includes(data.rfn));
  assert.equal(f.coverage.corpus_sha256,sha(corpus));assert.equal(f.coverage.corpus_cases,46);assert.equal(f.files.length,data.files.length);
  for(const [filename,weight,hash] of data.files){
   const a=f.files.find(x=>x.path==='fonts/'+filename);assert.ok(a);assert.equal(a.archive_entry,'fonts/ttf/'+filename);
   assert.equal(a.sha256,hash);const b=read(a.path);assert.equal(sha(b),hash);
   const tables=new Map();for(let i=0;i<b.readUInt16BE(4);i++){const o=12+16*i;tables.set(b.toString('ascii',o,o+4),b.readUInt32BE(o+8));}
   assert.ok(tables.has('GSUB')&&tables.has('GPOS'));assert.equal(b.readUInt16BE(tables.get('OS/2')+4),weight);
   const n=tables.get('name'),count=b.readUInt16BE(n+2),start=n+b.readUInt16BE(n+4);const names=new Map();
   for(let i=0;i<count;i++){const at=n+6+12*i;if(b.readUInt16BE(at)!==3)continue;const id=b.readUInt16BE(at+6),len=b.readUInt16BE(at+8),off=start+b.readUInt16BE(at+10);names.set(id,Buffer.from(b.subarray(off,off+len)).swap16().toString('utf16le'));}
   assert.equal(names.get(1),family);assert.equal(names.get(2),weight===700?'Bold':'Regular');assert.ok(names.get(5).includes(f.version));assert.match(names.get(13),/OFL/i);
  }
 }
 assert.ok(!catalog.fonts.some(f=>['RIT Bahadur','RIT Chingam'].includes(f.family)),'Incomplete corpus candidates must not be advertised as qualified general families');
});
