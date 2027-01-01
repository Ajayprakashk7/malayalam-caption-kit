/* Real FFmpeg/libass render test; requires a build with subtitles support. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,copyFileSync,readFileSync,existsSync} from 'node:fs';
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

test('generated FFmpeg command renders subtitles from quoted paths, retains audio and refuses overwrite',{
  skip:process.platform==='win32'
},()=>{
  const unusual=join(dir,"quoted 'path:[];,\\ $ &");
  const fonts=join(unusual,"fonts 'dir:[];,\\ ");
  mkdirSync(fonts,{recursive:true});
  copyFileSync(join(root,'fonts','NotoSansMalayalam-variable.ttf'),join(fonts,'NotoSansMalayalam.ttf'));
  const input=join(unusual,"source 'clip.mov");
  const ass=join(unusual,"caption 'file.ass");
  const output=join(unusual,"result 'clip.mp4");
  const video=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=black:s=360x640:r=2:d=1',
    '-f','lavfi','-i','anullsrc=sample_rate=44100:channel_layout=mono','-t','1','-c:v','libx264','-threads','1','-c:a','aac',input],{encoding:'utf8',timeout:30_000});
  assert.equal(video.status,0,video.stderr);
  const generatedAss=spawnSync(process.execPath,[cli,'ass',src,ass,'--profile','720x1280'],{encoding:'utf8'});
  assert.equal(generatedAss.status,0,generatedAss.stderr);
  const generated=spawnSync(process.execPath,[cli,'burn-in',input,ass,output,'--fonts-dir',fonts],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr);
  assert.ok(!existsSync(output));
  const render=spawnSync('/bin/sh',['-c',generated.stdout],{encoding:'utf8',timeout:45_000});
  assert.equal(render.status,0,render.stderr);
  assert.ok(render.stderr.includes('NotoSansMalayalam.ttf'),'FFmpeg must actually load the supplied font file');
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','stream=codec_type','-of','json',output],{encoding:'utf8'});
  assert.equal(probe.status,0,probe.stderr);
  assert.deepEqual(JSON.parse(probe.stdout).streams.map(s=>s.codec_type),['video','audio']);
  const frame=spawnSync('ffmpeg',['-v','error','-i',output,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'],{timeout:20_000,maxBuffer:2*1024*1024});
  assert.equal(frame.status,0,frame.stderr?.toString());
  assert.equal(frame.stdout.length,360*640*3);
  assert.ok(frame.stdout.filter(v=>v>160).length>200,'expected visible subtitle pixels on a black video');
  // Some FFmpeg versions return zero with -n for an existing output.
  // Verify the diagnostic and actual bytes, rather than the exit code.
  const before=Buffer.from('existing output must stay unchanged');
  writeFileSync(output,before);
  const second=spawnSync('/bin/sh',['-c',generated.stdout],{encoding:'utf8',timeout:20_000});
  assert.match(second.stderr,/already exists/iu);
  assert.deepEqual(readFileSync(output),before);
});

test('generated FFmpeg command handles video without audio using bundled fonts',{
  skip:process.platform==='win32'
},()=>{
  const input=join(dir,'silent.mov'),ass=join(dir,'silent.ass'),output=join(dir,'silent.mp4');
  const video=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','color=black:s=360x640:r=1:d=1',
    '-c:v','libx264','-threads','1',input],{encoding:'utf8',timeout:20_000});
  assert.equal(video.status,0,video.stderr);
  const generatedAss=spawnSync(process.execPath,[cli,'ass',src,ass,'--profile','720x1280'],{encoding:'utf8'});
  assert.equal(generatedAss.status,0,generatedAss.stderr);
  const generated=spawnSync(process.execPath,[cli,'burn-in',input,ass,output],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr);
  const render=spawnSync('/bin/sh',['-c',generated.stdout],{encoding:'utf8',timeout:45_000});
  assert.equal(render.status,0,render.stderr);
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','stream=codec_type','-of','json',output],{encoding:'utf8'});
  assert.equal(probe.status,0,probe.stderr);
  assert.deepEqual(JSON.parse(probe.stdout).streams.map(s=>s.codec_type),['video']);
  const frame=spawnSync('ffmpeg',['-v','error','-i',output,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'],{timeout:20_000,maxBuffer:2*1024*1024});
  assert.equal(frame.status,0,frame.stderr?.toString());
  assert.equal(frame.stdout.length,360*640*3);
  assert.ok(frame.stdout.filter(v=>v>160).length>200,'expected subtitle pixels from the default font directory');
});
