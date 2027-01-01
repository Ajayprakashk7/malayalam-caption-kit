import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const CLI=fileURLToPath(new URL('../dist/cli.js',import.meta.url));
function run(args,options={}){
  return spawnSync(process.execPath,[CLI,...args],{encoding:'utf8',...options});
}
const temp=mkdtempSync(join(tmpdir(),'mck-burn-'));
test.after(()=>rmSync(temp,{recursive:true,force:true}));

test('burn-in prints a command without opening inputs or creating a video',()=>{
  const output=join(temp,'missing.mp4');
  const result=run(['burn-in','uncreated.mov','uncreated.ass',output],{
    cwd:temp,env:{...process.env,PATH:temp}
  });
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.stderr,'');
  assert.match(result.stdout,/^ffmpeg /u);
  assert.match(result.stdout,/subtitles=filename=/u);
  assert.match(result.stdout,/fontsdir=/u);
  assert.ok(result.stdout.includes(resolve(temp,'uncreated.mov')));
  assert.ok(result.stdout.includes(output));
  assert.ok(!existsSync(output));
  assert.match(run(['--help']).stdout,/mck burn-in/u);
});

test('burn-in POSIX command keeps every special path character inside its own argument',{
  skip:process.platform==='win32'
},()=>{
  const bin=join(temp,'ffmpeg');
  writeFileSync(bin,'#!/bin/sh\nprintf "%s\\n" "$@"\n',{mode:0o700});
  const video="vid '$(touch INJECTED) ; &.mov";
  const ass="cap's:[];,\\ \".ass";
  const output="out '$(touch INJECTED).mp4";
  const fonts="font 'dir:[];,\\ \"";
  const opts={cwd:temp,env:{...process.env,PATH:temp+":"+process.env.PATH}};
  const result=run(['burn-in',video,ass,output,'--fonts-dir',fonts],opts);
  assert.equal(result.status,0,result.stderr);
  const parsed=spawnSync('/bin/sh',['-c',result.stdout],{encoding:'utf8',...opts});
  assert.equal(parsed.status,0,parsed.stderr);
  const args=parsed.stdout.trimEnd().split('\n');
  assert.ok(args.includes('-n'));
  assert.ok(args.includes('-nostdin'));
  assert.equal(args[args.indexOf('-i')+1],resolve(temp,video));
  assert.equal(args.at(-1),resolve(temp,output));
  const filter=args[args.indexOf('-vf')+1];
  assert.match(filter,/^subtitles=filename=/u);
  assert.ok(filter.includes(':fontsdir='));
  assert.ok(filter.includes('cap'));
  assert.ok(filter.includes('font'));
  assert.ok(!existsSync(join(temp,'INJECTED')));
  assert.ok(!existsSync(join(temp,output)));
});

test('burn-in rejects malformed paths, wrong extensions, missing or duplicate flags',()=>{
  const good=['burn-in','video.mov','caption.ass','output.mp4'];
  for(const args of [
    ['burn-in','video.mov','caption.ass'],
    ['burn-in','video.mov','caption.srt','output.mp4'],
    ['burn-in','video.mov','caption.ass','output.wav'],
    ['burn-in','same.mp4','caption.ass','./same.mp4'],
    ['burn-in','-','caption.ass','output.mp4'],
    ['burn-in','video.mov','caption\n.ass','output.mp4'],
    [...good,'--fonts-dir',''],
    [...good,'--fonts-dir','foo','--fonts-dir','bar'],
    [...good,'--unknown'],
  ]){
    const result=run(args,{cwd:temp});
    assert.equal(result.status,2,JSON.stringify(args));
    assert.equal(result.stdout,'');
  }
  if(process.platform!=='win32'){
    const cwd=join(temp,'line\nbreak');
    mkdirSync(cwd);
    const result=run(good,{cwd});
    assert.equal(result.status,2,result.stderr);
    assert.equal(result.stdout,'');
  }
});
