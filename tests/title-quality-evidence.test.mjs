import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCatalog} from '../dist/index.js';
test('recorded native appearance revision preserves measured glyph geometry and explicitly versions artwork changes',()=>{
  const proof=JSON.parse(readFileSync(new URL('../docs/title-quality-audit.json',import.meta.url),'utf8'));
  const catalog=loadCatalog(),names=new Set(proof.records.map(x=>x.style));
  assert.equal(proof.records.length,50);assert.equal(names.size,25);assert.equal(proof.geometryUnchangedCount,50);
  assert.equal(proof.records.filter(x=>x.artChanged).length,34);
  for(const row of proof.records){
    const title=catalog.title_styles.find(x=>x.id===row.style);assert.ok(title);
    assert.equal(row.geometryUnchanged,true);assert.match(row.sourceFaceMaskSha256,/^[a-f0-9]{64}$/);
    assert.equal(row.before.facePixels,row.after.facePixels);assert.equal(row.before.fontSize,row.after.fontSize);
    assert.equal(row.artChanged,row.before.pngSha256!==row.after.pngSha256);
    assert.equal(row.artChanged,title.art_revision==='2.2-display-quality');
    const intended=row.style==='press'||row.style==='rit-lekha'?1:0;
    assert.ok(row.after.contrast[intended].p10>=3);assert.ok(row.after.contrast[intended].fractionBelow3<=.10);
    assert.match(title.background_guidance,/footage/);
  }
});
