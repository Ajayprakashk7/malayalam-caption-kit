/* Real FFmpeg/libass render test; requires a build with subtitles support. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {typographyNames} from '../dist/index.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const cli=join(root,'dist','cli.js');
const dir=mkdtempSync(join(tmpdir(),'mck-render-'));
const src=join(dir,'sample.srt');
writeFileSync(src,'1\n00:00:00,000 --> 00:00:02,000\nകേരളത്തിന്റെ കഥകൾ\nകാലം മറന്നിട്ടില്ല.\n');
test.after(()=>rmSync(dir,{recursive:true,force:true}));
for(const style of typographyNames())test(`actual libass renders ${style} inside safe horizontal bounds`,()=>{
  const ass=join(dir,style+'.ass');
  const generated=spawnSync(process.execPath,[cli,'ass',src,ass,'--typography',style,'--profile','720x1280','--verify-fit'],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr);
  const rendered=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=black:s=720x1280:r=24:d=1','-vf',`subtitles=${ass}:fontsdir=fonts`,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'],{cwd:root,maxBuffer:8*1024*1024,timeout:20_000});
  assert.equal(rendered.status,0,rendered.stderr?.toString());
  assert.equal(rendered.stdout.length,720*1280*3);
  let minX=720,maxX=-1,minY=1280,maxY=-1,n=0;
  for(let y=0;y<1280;y++)for(let x=0;x<720;x++){
    const i=(y*720+x)*3;
    if(Math.max(rendered.stdout[i],rendered.stdout[i+1],rendered.stdout[i+2])>32){
      n++; minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
  }
  assert.ok(n>300,`expected visible Malayalam pixels, got ${n}`);
  assert.ok(minX>=40&&maxX<=680&&minY>=700&&maxY<=1100,`render bounds ${minX},${minY},${maxX},${maxY}`);
});
