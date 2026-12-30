import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSubtitles} from '../dist/index.js';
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
test('all bundled typography presets measure Malayalam without global installation',()=>{
  writeFileSync(source,cue('കേരളത്തിന്റെ കഥകൾ\nകാലം മറന്നിട്ടില്ല.'));
  const r=spawnSync(process.execPath,[cli,'compare',source,'--profile','720x1280','--format','json'],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  const j=JSON.parse(r.stdout);
  assert.equal(j.length,8);
  assert.ok(j.every(x=>x.fontSource==='bundled'&&!x.missingGlyphs&&!x.fallbackLines));
  assert.ok(j.every(x=>x.lines.every(l=>l.fits)));
});
test('fit gates protect outputs and adaptive sizing preserves timing',()=>{
  const sample=fileURLToPath(new URL('../examples/sample-fixed.srt',import.meta.url));
  const out=join(dir,'verified.ass'), fitted=join(dir,'fitted.ass');
  const args=[cli,'ass',sample];
  const reject=spawnSync(process.execPath,[...args,out,'--profile','720x1280','--typography','high-contrast','--verify-fit'],{encoding:'utf8'});
  assert.equal(reject.status,2,reject.stderr);
  assert.throws(()=>readFileSync(out));
  const ok=spawnSync(process.execPath,[...args,fitted,'--profile','720x1280','--typography','cinema','--fit'],{encoding:'utf8'});
  assert.equal(ok.status,0,ok.stderr);
  assert.match(ok.stderr,/Pango fit:/);
  const ass=readFileSync(fitted,'utf8');
  assert.match(ass,/Style: Default,Noto Serif Malayalam,\d+,/);
  const original=parseSubtitles(readFileSync(sample,'utf8'),sample);
  const output=parseSubtitles(ass,fitted);
  assert.deepEqual(output.cues.map(c=>[c.startMs,c.endMs]),original.cues.map(c=>[c.startMs,c.endMs]));
  assert.deepEqual(output.cues.map(c=>c.text.replace(/\s+/g,' ')),original.cues.map(c=>c.text.replace(/\s+/g,' ')));
});
test('bundled variable fonts have measurable normal versus bold glyph widths',async()=>{
  const {checkShapedWidth,parseSubtitles,VERTICAL_720}=await import('../dist/index.js');
  const d=parseSubtitles(cue('കേരളത്തിന്റെ ചരിത്രം'),'sample.srt');
  for(const font of ['Noto Sans Malayalam','Anek Malayalam','Noto Serif Malayalam']){
    const a=checkShapedWidth(d,VERTICAL_720,font,'normal'),b=checkShapedWidth(d,VERTICAL_720,font,'bold');
    assert.ok(a.lines[0].fits&&b.lines[0].fits);
    assert.notEqual(a.lines[0].widthPx,b.lines[0].widthPx,font);
  }
});

test('four newly bundled SMC fonts shape the bounded 46-line Malayalam corpus without fallback',async()=>{
  const {checkShapedWidth,parseSubtitles,VERTICAL_720,VERTICAL_1080}=await import('../dist/index.js');
  const corpus=readFileSync(fileURLToPath(new URL('../fonts/coverage-corpus.txt',import.meta.url)),'utf8').trimEnd().split('\n');
  assert.equal(corpus.length,46);
  const d=parseSubtitles(cue(corpus.join('\n')),'corpus.srt');
  for(const profile of [VERTICAL_720,VERTICAL_1080]){
    const reports=[];
    for(const [family,weight] of [['Gayathri','normal'],['Gayathri','bold'],['Meera','normal'],['AnjaliOldLipi','normal'],['Karumbi','normal']]){
      const r=checkShapedWidth(d,profile,family,weight);
      assert.equal(r.fontSource,'bundled');
      assert.equal(r.lines.length,corpus.length);
      assert.equal(r.missingGlyphs,0,family+' missing glyphs');
      assert.equal(r.fallbackLines,0,family+' fallback');
      assert.ok(r.lines.every(l=>l.widthPx>0&&l.heightPx>0&&l.fits),'bounded corpus must fit: '+family);
      reports.push(r);
      console.log(family,weight,profile.name,corpus.length+' cases', 'maxWidthPx='+Math.max(...r.lines.map(l=>l.widthPx)));
    }
    assert.ok(reports[0].lines.some((l,i)=>l.widthPx!==reports[1].lines[i].widthPx),'Gayathri static normal and bold need different measurements');
  }
});
test('studio native compare measures two exact bundled families and reports unsupported or over-width text honestly',async()=>{
  const {startStudio}=await import('../dist/index.js');
  const {server,origin}=await startStudio();
  try{
    const {token}=await (await fetch(origin+'/api/session')).json();
    const headers={'Content-Type':'application/json','Origin':origin,'X-MCK-Token':token};
    const selections=[{family:'Gayathri',weight:'bold'},{family:'Meera',weight:'normal'}];
    async function measure(text,fontSizePx){
      const result=await fetch(origin+'/api/compare',{method:'POST',headers,body:JSON.stringify({text,profile:'720x1280',fontSizePx,selections})});
      assert.equal(result.status,200);return result.json();
    }
    const valid=await measure('കേരളത്തിന്റെ കഥകൾ',32);
    assert.ok(valid.results.every(x=>x.status==='measured'&&x.integrity==='verified'&&x.coverage==='supported-for-specimen'&&x.horizontalFit===true&&x.report.fontSource==='bundled'));
    assert.notEqual(valid.results[0].report.lines[0].widthPx,valid.results[1].report.lines[0].widthPx);
    const overflow=await measure('കേരളത്തിന്റെ കഥകൾ '.repeat(4),256);
    assert.ok(overflow.results.every(x=>x.status==='measured'&&x.horizontalFit===false&&x.report.overflow===1));
    const unsupported=await measure('മലയാളം \u0378',32);
    assert.ok(unsupported.results.every(x=>x.status==='measured'&&x.horizontalFit===false));
    assert.ok(unsupported.results.every(x=>x.coverage!=='supported-for-specimen'));
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('RIT qualified families cover the full bounded corpus in actual native weights',async()=>{
 const {checkShapedWidth,parseSubtitles,VERTICAL_720,VERTICAL_1080}=await import('../dist/index.js');
 const corpus=readFileSync(fileURLToPath(new URL('../fonts/coverage-corpus.txt',import.meta.url)),'utf8').trimEnd().split('\n');
 const doc=parseSubtitles(cue(corpus.join('\n')),'rit-corpus.srt');
 for(const profile of [VERTICAL_720,VERTICAL_1080]){
  const reports=[];
  for(const [family,weight] of [['RIT Karuna','bold'],['RIT Panmana','normal'],['RIT TN Joy','normal'],['RIT TN Joy','bold'],['Cocolata','normal'],['Cocolata','bold'],['Nupuram Dots','normal']]){
   const report=checkShapedWidth(doc,profile,family,weight);
   assert.equal(report.fontIntegrity,'verified-bundled');assert.equal(report.lines.length,46);
   assert.equal(report.missingGlyphs,0,family);assert.equal(report.fallbackLines,0,family);
   assert.ok(report.lines.every(l=>l.widthPx>0&&l.heightPx>0&&l.fits),family);
   reports.push(report);console.log(family,weight,profile.name,Math.max(...report.lines.map(l=>l.widthPx)));
  }
  assert.ok(reports[2].lines.some((l,i)=>l.widthPx!==reports[3].lines[i].widthPx),'TN Joy normal/bold must resolve distinct face metrics');
  assert.ok(reports[4].lines.some((l,i)=>l.widthPx!==reports[5].lines[i].widthPx),'Cocolata variable normal and bold widths must differ');
 }
});

test('expanded RIT corpus uses actual declared family/weight; display-only refuses rare substituted glyphs and renders checked specimens',async()=>{
 const {checkShapedWidth,parseSubtitles,VERTICAL_720,renderTitle,loadCatalog}=await import('../dist/index.js');
 const evidence=JSON.parse(readFileSync(fileURLToPath(new URL('../docs/rit-expansion-evidence.json',import.meta.url)),'utf8'));
 const corpus=readFileSync(fileURLToPath(new URL('../fonts/coverage-corpus.txt',import.meta.url)),'utf8').trimEnd().split('\n');
 const doc=parseSubtitles(cue(corpus.join('\n')),'rit-expanded.srt');const catalog=loadCatalog();
 for(const fact of evidence.records){
  for(const size of [32,48]){
   const report=checkShapedWidth(doc,{...VERTICAL_720,fontSize:size},fact.family,fact.weight);
   assert.equal(report.fontIntegrity,'verified-bundled');assert.equal(report.lines.length,46);
   const failures=report.lines.filter(l=>l.unknownGlyphs||l.fallback).map(l=>l.line);
   assert.deepEqual(failures,fact.failed_cases.map(f=>f[0]),fact.family);
  }
  const style=catalog.title_styles.find(x=>x.font===fact.family&&x.id.startsWith('rit-'));
  if(style){
   assert.ok(renderTitle('നിഴലിന്റെ\nദേശങ്ങൾ',style.id).png.length>1000);
   if(fact.failed_cases.length)assert.throws(()=>renderTitle(fact.failed_cases[0][1],style.id),e=>e.details.code==='TITLE_GLYPH_COVERAGE');
  }
 }
});
