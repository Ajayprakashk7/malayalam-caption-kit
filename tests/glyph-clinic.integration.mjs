import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {inspectGlyphs,checkShapedWidth,parseSubtitles,VERTICAL_720,VERTICAL_1080,graphemes,loadCatalog} from '../dist/index.js';
const cue=text=>`1\n00:00:00,000 --> 00:00:05,000\n${text}\n`;
const doc=text=>parseSubtitles(cue(text),'sample.srt');
const cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url));
const specimen='A ഠ ൠ സ്ത്രീ ൻ ക്‍ മലയാളം';
test('actual Dyuthi fallback identifies the exact rare Malayalam glyph and Pango family',()=>{
  for(const profile of [VERTICAL_720,VERTICAL_1080])for(const weight of ['normal','bold']){
    const d=doc(specimen), report=inspectGlyphs(d,profile,'Dyuthi',weight,{includeText:true});
    const issue=report.lines[0].issues.find(x=>x.sourceText==='ൠ');
    assert.ok(issue?.substituted);
    assert.equal(issue.unknownGlyphs,0);
    assert.notEqual(issue.actualFamily,'Dyuthi');
    assert.deepEqual(issue.codepoints,['U+0D60']);
    assert.equal(issue.startByte,Buffer.byteLength('A ഠ '));
    assert.equal(issue.endByte,issue.startByte+3);
    assert.deepEqual(graphemes(specimen).slice(issue.graphemeStart,issue.graphemeEnd),['ൠ']);
    assert.ok(!report.lines[0].fits);
    assert.equal(report.alternatives.length,3);
    for(const a of report.alternatives){
      const verified=checkShapedWidth(d,profile,a.font,a.weight);
      assert.ok(verified.lines.every(x=>x.fits));
      assert.equal(verified.lines[0].widthPx,a.maxWidthPx);
      assert.equal(a.engine,'pango');
      assert.equal(a.scope,'full-input-same-profile-and-size');
      assert.equal(a.measuredLines,verified.lines.length);
      assert.equal(a.passingLines,verified.lines.length);
      assert.deepEqual([a.missingGlyphs,a.fallbackLines,a.overflow],[0,0,0]);
      assert.equal(a.fontSizePx,profile.fontSize);
      assert.equal(a.usableWidthPx,verified.usableWidthPx);
      assert.deepEqual(a.frame,{width:profile.playResX,height:profile.playResY});
      assert.equal(a.fontIntegrity,verified.fontIntegrity);
      const catalog=loadCatalog().fonts.find(f=>f.family===a.font);
      assert.equal(a.provenance.status,'catalog-declared-verified-local-assets');
      assert.equal(a.provenance.license,catalog.license);
      assert.equal(a.provenance.upstream,catalog.source);
      assert.equal(a.provenance.licenseSha256,catalog.license_sha256);
      assert.deepEqual(a.provenance.assets,catalog.files.map(({path,sha256})=>({path,sha256})));
    }
  }
});
test('actual unknown glyph counted and byte-indexed after Malayalam and supplementary UTF8',()=>{
  const text='മലയാളം \u{10ffff}',report=inspectGlyphs(doc(text),VERTICAL_720,'Noto Sans Malayalam','normal',{includeText:true});
  const issue=report.lines[0].issues.find(x=>x.unknownGlyphs>0);
  assert.deepEqual(issue.codepoints,['U+10FFFF']);
  assert.equal(issue.startByte,Buffer.byteLength('മലയാളം '));
  assert.equal(issue.endByte,Buffer.byteLength(text));
  assert.equal(report.lines[0].unknownGlyphs,report.lines[0].issues.reduce((n,i)=>n+i.unknownGlyphs,0));
  assert.deepEqual(report.alternatives,[]);
});
test('RTL run glyph order still maps logical source offsets; no fabricated coverage',()=>{
  const text='A שלום ൠ',report=inspectGlyphs(doc(text),VERTICAL_720,'Dyuthi','normal',{includeText:true});
  const issues=report.lines[0].issues;
  assert.ok(issues.some(i=>i.unknownGlyphs>0));
  assert.ok(issues.some(i=>i.sourceText==='ൠ'&&i.substituted));
  for(let i=0;i<issues.length;i++){
    const x=issues[i];
    assert.equal(Buffer.from(text).subarray(x.startByte,x.endByte).toString(),x.sourceText);
    if(i)assert.ok(issues[i-1].endByte<=x.startByte);
  }
});
test('chillu, conjunct, ZWJ and mixed Latin that shape in native font are not falsely flagged',()=>{
  const report=inspectGlyphs(doc('A മലയാളം സ്ത്രീ ൻ ക്‍ ക്ഷ'),VERTICAL_720,'Noto Sans Malayalam','normal');
  assert.deepEqual(report.lines[0].issues,[]);
  assert.ok(report.lines[0].fits);
  assert.deepEqual(report.alternatives,[]);
});
test('default report excludes text and codepoints, retains duplicate line cue positions',()=>{
  const input=cue(specimen)+'\n2\n00:00:05,100 --> 00:00:08,000\n'+specimen+'\n';
  const report=inspectGlyphs(parseSubtitles(input,'sample.srt'),VERTICAL_720,'Dyuthi','normal');
  assert.deepEqual(report.lines.map(x=>x.cue),[1,2]);
  assert.deepEqual(report.lines[0].issues,report.lines[1].issues);
  for(const a of report.alternatives){assert.equal(a.measuredLines,2);assert.equal(a.passingLines,2);}
  assert.throws(()=>inspectGlyphs(doc(specimen),{...VERTICAL_720,playResY:"PRIVATE_HEIGHT"},"Dyuthi","normal"),/Invalid/);
  assert.ok(!JSON.stringify(report).includes('ൠ'));
  assert.ok(!JSON.stringify(report).includes('codepoints'));
  assert.ok(!JSON.stringify(report).includes('sourceText'));
});
test('CLI returns diagnostic JSON and nonzero for failed original, protects parse errors',()=>{
  const args=[cli,'glyph-clinic','-','--font','Dyuthi','--weight','normal','--profile','720x1280'];
  const run=spawnSync(process.execPath,args,{input:cue(specimen),encoding:'utf8'});
  assert.equal(run.status,1,run.stderr);
  assert.ok(JSON.parse(run.stdout).lines[0].issues.length);
  assert.ok(!run.stdout.includes('ൠ'));
  const disclosed=spawnSync(process.execPath,[...args,'--include-text'],{input:cue(specimen),encoding:'utf8'});
  assert.equal(disclosed.status,1);
  assert.ok(disclosed.stdout.includes('ൠ'));
  const invalid=spawnSync(process.execPath,args,{input:'PRIVATE_TOKEN_1234\ninvalid',encoding:'utf8'});
  assert.equal(invalid.status,2);
  assert.ok(!invalid.stderr.includes('PRIVATE_TOKEN_1234'));
});
test('rejects system font, markup, over-bound and invalid weight safely',()=>{
  assert.throws(()=>inspectGlyphs(doc('A'),'bad','Dyuthi'),/Invalid/);
  assert.throws(()=>inspectGlyphs(doc('A'),VERTICAL_720,'Missing font'),/bundled/);
  assert.throws(()=>inspectGlyphs(doc('<i>A</i>'),VERTICAL_720,'Dyuthi'),/plain/);
  assert.throws(()=>inspectGlyphs(doc(Array(257).fill('A').join('\n')),VERTICAL_720,'Dyuthi'),/limit/);
  assert.throws(()=>inspectGlyphs(doc('A'),VERTICAL_720,'Dyuthi','invalid'),/weight/);
});

test('clinic bounds expanded duplicate issues before report allocation and rejects zero-width or unsupported controls',()=>{
  const repeated='\u{10ffff}'.repeat(128);
  const source=Array.from({length:64},(_,i)=>`${i+1}\n00:00:00,000 --> 00:00:05,000\n${repeated}\n`).join('\n');
  assert.throws(()=>inspectGlyphs(parseSubtitles(source,'sample.srt'),VERTICAL_720,'Noto Sans Malayalam','normal'),/issue limit/);
  const big='മലയാളം'.repeat(400);
  const occurrence=Array.from({length:40},(_,i)=>`${i+1}\n00:00:00,000 --> 00:00:05,000\n${big}\n`).join('\n');
  assert.throws(()=>inspectGlyphs(parseSubtitles(occurrence,'sample.srt'),VERTICAL_720,'Noto Sans Malayalam','normal'),/occurrence text limit/);
  assert.throws(()=>inspectGlyphs(doc('\u200d'),VERTICAL_720,'Noto Sans Malayalam','normal'),/zero-width/);
  for(const text of ['A\u0085B','A\u009fB','A\u202eB','A\u2067B'])assert.throws(()=>inspectGlyphs(doc(text),VERTICAL_720,'Noto Sans Malayalam','normal'),/unsupported controls/);
  const mixed=inspectGlyphs(doc('A שלום ൠ ൠ ൻ ന്‍ ന്‌ സ്ത്രീ'),VERTICAL_720,'Dyuthi','normal',{includeText:true});
  for(const i of mixed.lines[0].issues)assert.equal(Buffer.from('A שלום ൠ ൠ ൻ ന്‍ ന്‌ സ്ത്രീ').subarray(i.startByte,i.endByte).toString(),i.sourceText);
});
test('clinic rejects malformed direct API cue indices before exposing caller data',()=>{
  const malformed={...doc('A'),cues:[{...doc('A').cues[0],index:'PRIVATE_SYNTHETIC_PATH'}]};
  assert.throws(()=>inspectGlyphs(malformed,VERTICAL_720,'Dyuthi','normal'),/Invalid parsed cue/);
  assert.throws(()=>inspectGlyphs({...doc('A'),format:'unknown'},VERTICAL_720,'Dyuthi','normal'),/plain SRT/);
});
