import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,writeFileSync,readFileSync,unlinkSync,rmSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('..',import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

test('all bundled native font families declare license SHA-256 matching packaged bytes',()=>{
  const catalog=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8'));
  for(const f of catalog.fonts)assert.equal(hash(readFileSync(join(root,f.license_file))),f.license_sha256);
});

test('native operations fail closed on tampering of any declared license, font, or unlisted font entry',async()=>{
  const fixture=mkdtempSync(join(tmpdir(),'mck-integrity-test-'));
  try{
    for(const path of ['dist','fonts','catalog.json'])cpSync(join(root,path),join(fixture,path),{recursive:true});
    writeFileSync(join(fixture,'package.json'),'{"type":"module"}');
    const native=existsSync(join(root,'native/bin/mck-pango-measure'))&&existsSync(join(root,'native/bin/mck-pango-title'));
    if(native)cpSync(join(root,'native/bin'),join(fixture,'native/bin'),{recursive:true});
    const {checkShapedWidth,renderTitle,fitCaption,recommendTypography,productionPack,editorPack,compareSpecimen,parseSubtitles,frameProfile}=await import(pathToFileURL(join(fixture,'dist/index.js')).href);
    const text='കേരളം',sample='1\n00:00:00,000 --> 00:00:04,000\n'+text;
    const p=frameProfile('720x1280'),doc=parseSubtitles(sample,'test.srt');
    const operations=[
      ()=>checkShapedWidth(doc,p,'Noto Sans Malayalam'),
      ()=>renderTitle(text,'heritage'),
      ()=>fitCaption(sample,'srt','classic',p),
      ()=>recommendTypography(text,'title','history',p),
      ()=>productionPack(text,sample,'srt','heritage','classic',p),
      ()=>editorPack({title:{kind:'legacy',text,style:'heritage'},captions:sample,format:'srt',captionStyle:'classic',profile:'720x1280'}),
    ];
    const assertRefused=()=>{
      for(const run of operations)assert.throws(run,/Bundled font or license integrity failed/);
      const r=compareSpecimen(text,{family:'Noto Sans Malayalam'}).results[0];
      assert.equal(r.status,'unavailable');assert.equal(r.integrity,'failed');assert.equal(r.horizontalFit,null);assert.equal(r.report,null);
    };
    // An older bundled license previously lacked a catalog digest; also
    // verify unrelated licenses block misleading verified native output.
    const license=join(fixture,'fonts/licenses/Baloo-OFL.txt'),original=readFileSync(license);
    writeFileSync(license,'synthetic tampered license');assertRefused();writeFileSync(license,original);
    const font=join(fixture,'fonts/NotoSansMalayalam-variable.ttf'),originalFont=readFileSync(font);
    writeFileSync(font,Buffer.concat([originalFont,Buffer.from([0])]));assertRefused();writeFileSync(font,originalFont);
    const unlisted=join(fixture,'fonts/undeclared-valid-face.ttf');
    cpSync(font,unlisted);assertRefused();unlinkSync(unlisted);
    if(process.platform!=='win32'){
      unlinkSync(license);
      symlinkSync(join(root,'fonts/licenses/Baloo-OFL.txt'),license);assertRefused();
      unlinkSync(license);writeFileSync(license,original);
    }
    if(native){
      const restored=checkShapedWidth(doc,p,'Noto Sans Malayalam');
      assert.equal(restored.fontIntegrity,'verified-bundled');
      assert.equal(restored.fallbackLines,0);
      // A user-supplied system family is permitted without silently treating
      // it as a catalog-verified font; fallback is reported independently.
      const system=checkShapedWidth(doc,p,'sans-serif','normal');
      assert.equal(system.fontIntegrity,'unverified-system');
      assert.equal(system.fontSource,'system');
      const pack=productionPack(text,sample,'srt','heritage','classic',p);
      assert.equal(pack.manifest.caption.horizontalPreflight.fontIntegrity,'verified-bundled');
    }
  }finally{rmSync(fixture,{recursive:true,force:true});}
});
