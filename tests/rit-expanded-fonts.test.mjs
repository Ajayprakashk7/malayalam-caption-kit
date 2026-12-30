import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadCatalog,BUNDLED_FONTS,TITLE_STYLES} from '../dist/index.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
test('thirteen reviewed RIT records preserve original tagged release TTF and OFL digests; related and partial coverage accurately disclosed',()=>{
  const catalog=loadCatalog(),evidence=JSON.parse(read('docs/rit-expansion-evidence.json')), families=[...new Set(evidence.records.map(x=>x.family))];
  assert.equal(families.length,13);assert.equal(evidence.records.length,14);
  assert.equal(evidence.corpus_sha256,sha(read('fonts/coverage-corpus.txt')));
  const onlyPartial=['RIT Ala','RIT Indira','RIT Keram','RIT Lasya','RIT Lekha'];
  const revisions={'RIT Meera New':'Meera','RIT Rachana':'Rachana'};
  for(const family of families){
    const font=catalog.fonts.find(x=>x.family===family);assert.ok(font);assert.ok(BUNDLED_FONTS.includes(family));
    const facts=evidence.records.filter(x=>x.family===family);
    assert.equal(font.files.length,facts.length);
    assert.equal(font.related_family,revisions[family]);
    assert.equal(font.coverage_class,onlyPartial.includes(family)?'display-only-partial':'bounded-corpus-qualified');
    const license=read(font.license_file);assert.equal(sha(license),font.license_sha256);
    assert.match(license.toString(),/SIL OPEN FONT LICENSE[^]*?1\.1/i);
    for(const fact of facts){
      assert.equal(font.upstream_archive_sha256,fact.archive_sha256);assert.equal(font.license_sha256,fact.license_sha256);
      const asset=font.files.find(x=>x.path==='fonts/'+fact.file);assert.equal(asset.sha256,fact.sha256);assert.equal(sha(read(asset.path)),fact.sha256);
      assert.equal(asset.archive_entry,'fonts/ttf/'+fact.file);assert.match(asset.upstream_url,/^https:\/\/gitlab\.com\/rit-fonts\/.+\/-\/jobs\/artifacts\/.+\/download\?job=build-tag$/);
      const b=read(asset.path);const tables=new Map();for(let i=0;i<b.readUInt16BE(4);i++){const o=12+16*i;tables.set(b.toString('ascii',o,o+4),b.readUInt32BE(o+8));}
      assert.ok(tables.has('GSUB')&&tables.has('GPOS'));assert.equal(b.readUInt16BE(tables.get('OS/2')+4),fact.weight==='bold'?700:400);
    }
    if(onlyPartial.includes(family)){assert.ok(font.coverage.fallback_runs>0);assert.ok(!catalog.caption_styles.some(x=>x.font===family));}
    if(!revisions[family]){const style=catalog.title_styles.find(x=>x.font===family);assert.equal(TITLE_STYLES[style.id].font,family);}
  }
});
