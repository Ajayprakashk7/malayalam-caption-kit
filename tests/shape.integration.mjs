import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url));
const font=process.env.MCK_TEST_FONT??'Noto Sans Malayalam';
const dir=mkdtempSync(join(tmpdir(),'mck-shape-'));
const source=join(dir,'input.srt');
function run(text,args=[]){
  writeFileSync(source,text);
  const result=spawnSync(process.execPath,[cli,'shape',source,'--font',font,'--profile','720x1280','--format','json','--weight','normal',...args],{encoding:'utf8'});
  assert.equal(readFileSync(source,'utf8'),text);
  return result;
}
const cue=(text)=>'1\n00:00:00,000 --> 00:00:05,000\n'+text+'\n';
test.after(()=>rmSync(dir,{recursive:true,force:true}));
test('native Pango distinguishes equal-grapheme widths and checks Malayalam',()=>{
  const r=run(cue('W'.repeat(30)+'\n'+'i'.repeat(30)+'\nമലയാളം'));
  assert.equal(r.status,1,r.stderr);
  const j=JSON.parse(r.stdout);
  assert.equal(j.usableWidthPx,612);
  assert.equal(j.lines[0].graphemes,j.lines[1].graphemes);
  assert.ok(j.lines[0].widthPx>j.lines[1].widthPx);
  assert.ok(j.lines[0].widthPx>612);
  assert.ok(j.lines[1].widthPx<612);
  assert.equal(j.lines[2].unknownGlyphs,0);
  assert.equal(j.lines[2].fallback,false);
  assert.equal(j.lines[2].fits,true);
  assert.ok(!r.stdout.includes('മലയാളം'),'report must not expose caption text');
});
test('Malayalam conjuncts and simple clusters have different shaped widths',()=>{
  const r=run(cue('ക'.repeat(12)+'\n'+'സ്ത്രീ'.repeat(12)));
  assert.ok(r.status===0||r.status===1,r.stderr);
  const j=JSON.parse(r.stdout);
  assert.equal(j.lines[0].graphemes,12);
  assert.equal(j.lines[1].graphemes,12);
  assert.ok(j.lines[1].widthPx>j.lines[0].widthPx);
  assert.ok(j.lines.every(l=>!l.unknownGlyphs&&!l.fallback));
});
test('same line twice preserves both cue positions',()=>{
  const r=run(cue('മലയാളം')+'\n2\n00:00:05,100 --> 00:00:08,000\nമലയാളം\n');
  assert.equal(r.status,0,r.stderr);
  const j=JSON.parse(r.stdout);
  assert.deepEqual(j.lines.map(x=>x.cue),[1,2]);
  assert.equal(j.lines[0].widthPx,j.lines[1].widthPx);
});
test('nonexistent font never gives an all-clear',()=>{
  writeFileSync(source,cue('മലയാളം'));
  const r=spawnSync(process.execPath,[cli,'shape',source,'--font','Missing Font Example 8c9f2c','--format','json'],{encoding:'utf8'});
  assert.equal(r.status,1,r.stderr);
  assert.equal(JSON.parse(r.stdout).fallbackLines,1);
});
test('default bold models the generated ASS style and invalid weights fail',()=>{
  writeFileSync(source,cue('മലയാളം'));
  const args=[cli,'shape',source,'--font',font,'--format','json'];
  const bold=spawnSync(process.execPath,args,{encoding:'utf8'});
  assert.equal(bold.status,0,bold.stderr);
  assert.equal(JSON.parse(bold.stdout).weight,'bold');
  assert.equal(spawnSync(process.execPath,[...args,'--weight','invalid'],{encoding:'utf8'}).status,2);
});
test('unknown glyph or fallback is flagged',()=>{
  const r=run(cue('മലയാളം \u{10ffff}'));
  assert.equal(r.status,1,r.stderr);
  const j=JSON.parse(r.stdout);
  assert.ok(j.missingGlyphs||j.fallbackLines);
});
test('markup and invalid profile fail rather than mismeasure',()=>{
  assert.equal(run(cue('<i>മലയാളം</i>')).status,2);
  assert.equal(run(cue('മലയാളം'),['--font-size','0']).status,2);
});
