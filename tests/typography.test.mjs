import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {generateAss,parseSubtitles,typographyNames,typographyStyle,typographyProfile,VERTICAL_720,bundledFontsDirectory} from '../dist/index.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const doc=parseSubtitles('1\n00:00:00,000 --> 00:00:05,000\nകേരളത്തിന്റെ കഥകൾ\nകാലം മറന്നിട്ടില്ല.\n','sample.srt');
test('five presets use genuine distinct families and preserve cue content and time',()=>{
  assert.equal(typographyNames().length,5);
  assert.equal(new Set(typographyNames().map(n=>typographyStyle(n).font)).size,4);
  for(const name of typographyNames()){
    const s=typographyStyle(name);
    const p=typographyProfile(name,VERTICAL_720);
    const output=parseSubtitles(generateAss(doc,{profile:VERTICAL_720,typography:name}),'out.ass');
    const fields=output.styles[0].fields;
    assert.equal(fields.Fontname,s.font);
    assert.equal(Number(fields.Fontsize),p.fontSize);
    assert.equal(fields.Bold,s.weight==='bold'?'-1':'0');
    assert.equal(fields.PrimaryColour,s.primary);
    assert.equal(output.cues[0].startMs,doc.cues[0].startMs);
    assert.equal(output.cues[0].endMs,doc.cues[0].endMs);
    assert.equal(output.cues[0].text.replace(/\s+/g,' '),doc.cues[0].text.replace(/\s+/g,' '));
  }
});
test('invalid preset and weight are refused; old defaults are preserved',()=>{
  assert.throws(()=>typographyStyle('__proto__'));
  assert.throws(()=>generateAss(doc,{weight:'not-a-weight'}));
  const old=generateAss(doc,{profile:VERTICAL_720});
  assert.match(old,/Style: Default,Noto Sans Malayalam,32,/);
  assert.equal(typographyProfile('classic',VERTICAL_720).outline,4);
});
test('bundled OFL fonts and license texts match upstream manifest',()=>{
  const dir=bundledFontsDirectory();
  assert.match(dir,/fonts[/\\]$/);
  const rows=readFileSync(join(dir,'SHA256SUMS.txt'),'utf8').trim().split('\n');
  assert.equal(rows.length,17);
  for(const line of rows){
    const [_,hash,path]=line.match(/^([a-f0-9]{64})  (fonts\/[^\r\n]+)$/);
    assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),hash);
  }
  for(const f of ['Noto-OFL.txt','Anek-OFL.txt','Manjari-OFL.txt','Chilanka-OFL.txt','Dyuthi-LICENSE.txt','Rachana-LICENSE.txt','Baloo-OFL.txt'])assert.match(readFileSync(join(dir,'licenses',f),'utf8'),/SIL Open Font License/i);
});
test('AI catalog includes every shipped style; fonts and SHA-256 are consistent',async()=>{
  const {TITLE_STYLES,BUNDLED_FONTS}=await import('../dist/index.js');
  const catalog=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8'));
  assert.equal(catalog.schema_version,1);
  assert.deepEqual(new Set(catalog.fonts.map(f=>f.family)),new Set(BUNDLED_FONTS));
  assert.deepEqual(new Set(catalog.caption_styles.map(s=>s.id)),new Set(typographyNames()));
  assert.deepEqual(new Set(catalog.title_styles.map(s=>s.id)),new Set(Object.keys(TITLE_STYLES)));
  for(const f of catalog.fonts){
    assert.equal(f.license,'OFL-1.1');
    assert.ok(readFileSync(join(root,f.license_file)).length>0);
    for(const asset of f.files)assert.equal(createHash('sha256').update(readFileSync(join(root,asset.path))).digest('hex'),asset.sha256);
  }
  for(const s of catalog.title_styles)assert.equal(s.font,TITLE_STYLES[s.id].font);
});
