import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {compareSpecimen} from '../dist/catalog-query.js';
test('native specimen comparison measures equal grapheme counts with unequal widths and no text leak',()=>{
 const text='ക'.repeat(12)+'\n'+'സ്ത്രീ'.repeat(12);
 const result=compareSpecimen(text,{family:'Noto Sans Malayalam',weight:'normal'});
 assert.equal(result.results.length,1);
 const e=result.results[0];assert.equal(e.integrity,'verified');assert.equal(e.status,'measured');assert.equal(e.coverage,'supported-for-specimen');assert.equal(e.horizontalFit,false);
 assert.match(e.licenseSha256,/^[a-f0-9]{64}$/);
 assert.equal(e.report.fontSource,'bundled');assert.equal(e.report.lines[0].graphemes,12);assert.equal(e.report.lines[1].graphemes,12);
 assert.ok(e.report.lines[1].widthPx>e.report.lines[0].widthPx);
 assert.ok(!JSON.stringify(result).includes(text.split('\n')[0]));
});
test('font measurement distinguishes fallback or unknown when testing absent glyph and records no generic coverage',()=>{
 const result=compareSpecimen('മലയാളം \u{10ffff}',{family:'Noto Serif Malayalam',profile:'1080x1920'});
 const e=result.results[0];assert.equal(result.profile,'1080x1920');assert.equal(e.status,'measured');assert.ok(e.report.missingGlyphs||e.report.fallbackLines);assert.equal(e.coverage,'unsupported-for-specimen');assert.equal(e.horizontalFit,false);
 assert.match(result.scope,/not font-wide coverage/);
});
test('unlisted font asset prevents a false verified claim',()=>{
 const unexpected=fileURLToPath(new URL('../fonts/catalog-evidence-unlisted.ttf',import.meta.url));
 writeFileSync(unexpected,'not a font',{flag:'wx'});
 try{
  const e=compareSpecimen('മലയാളം',{family:'Noto Sans Malayalam'}).results[0];
  assert.equal(e.status,'unavailable');assert.equal(e.integrity,'failed');assert.equal(e.report,null);assert.equal(e.coverage,'unmeasured');assert.equal(e.horizontalFit,null);
 }finally{rmSync(unexpected);}
});
