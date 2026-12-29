import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, symlinkSync, linkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { parseTimestamp, parseSubtitles, writeSubtitles, convert, graphemes, graphemeCount, breakLines, fixDocument, checkDocument, generateAss, karaokeText } from "../dist/index.js";

const srt=(text,start="00:00:00,000",end="00:00:03,000")=>"1\n"+start+" --> "+end+"\n"+text+"\n";
const cue=(text,startMs=0,endMs=3000)=>({index:1,text,startMs,endMs});
const doc=(...cues)=>({format:"srt",cues});
const ass=(raw)=>"[Script Info]\nTitle: Test\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"+raw;
const CLI=new URL("../dist/cli.js",import.meta.url);
const run=(args,input)=>spawnSync(process.execPath,[fileURLToPath(CLI),...args],{input,encoding:"utf8",timeout:3000});
function withTemp(fn){
  const dir=mkdtempSync(join(tmpdir(),"mck-safety-"));
  try{return fn(dir)} finally{rmSync(dir,{recursive:true,force:true})}
}

test("invalid flags fail fast, never hang or silently bypass QC",()=>{
  for(const args of [["fix","-","-","--max-line","0"],["check","-","--max-cps","bogus"],["check","-","--max-line","Infinity"],["check","-","--max-lines","1.5"],["check","-","--unknown"],["check","-","--max-line"],["check","-","--format","xml"],["check","-","--profile","does-not-exist"],["check","-","--profile","reel","--profile","broadcast"],["check","-","--min-gap","-1"]]){
    const r=run(args,srt("മഴ"));assert.equal(r.status,2,args.join(" "));assert.equal(r.error,undefined);
  }
});
test("exclusive writes refuse original, hardlink, symlink and any existing output",()=>withTemp(dir=>{
  const p=join(dir,"a.srt"),same=join(dir,"same.srt"),linked=join(dir,"linked.srt"),existing=join(dir,"existing.srt"),out=join(dir,"out.srt");
  const text=srt("മഴ");writeFileSync(p,text);symlinkSync(p,same);linkSync(p,linked);writeFileSync(existing,"keep");
  for(const path of [p,same,linked,existing])assert.equal(run(["fix",p,path]).status,2);
  assert.equal(readFileSync(p,"utf8"),text);assert.equal(readFileSync(existing,"utf8"),"keep");
  assert.equal(run(["fix",p,out]).status,0);assert.equal(readFileSync(out,"utf8"),text);
  assert.equal(run(["fix",p,out]).status,2);
}));
test("fix refuses invalid output and never makes file on overlap or impossible cue",()=>withTemp(dir=>{
  const input=join(dir,"bad.srt"),output=join(dir,"out.srt");
  const overlap=srt("മഴ")+"\n2\n00:00:01,000 --> 00:00:04,000\nവന്നു.\n";
  writeFileSync(input,overlap);assert.equal(run(["fix",input,output]).status,1);assert.equal(existsSync(output),false);
  writeFileSync(input,srt("മലയാളം ".repeat(40).trim(),"00:00:00,000","00:00:00,030"));
  assert.equal(run(["fix",input,output]).status,2);assert.equal(existsSync(output),false);
}));
test("invalid UTF-8, oversized file, cue and token limits fail closed",()=>withTemp(dir=>{
  const input=join(dir,"big.srt");writeFileSync(input,Buffer.alloc(8*1024*1024+1,65));
  assert.equal(run(["check",input]).status,2);
  assert.equal(run(["check","-"],Buffer.from([0xff,0xfe,0x41])).status,2);
  assert.throws(()=>parseSubtitles(srt("അ".repeat(8193)),"a.srt"),/limit/);
  assert.throws(()=>breakLines("a ".repeat(513).trim(),{maxGraphemesPerLine:200,maxLines:2}),/token limit/);
}));
test("timestamp syntax and ranges validated",()=>{
  for(const v of ["00:99:99,000","99:99.999","1:2:03","00:00:01,1","100:00:00,000","00:01:02.5"])assert.throws(()=>parseTimestamp(v),v);
  assert.throws(()=>parseSubtitles(srt("മഴ","00:00:00.000","00:00:03.000"),"a.srt"));
  assert.equal(parseTimestamp("00:59:59,999"),3599999);
});
test("malformed or zero-cue documents rejected",()=>{
  assert.throws(()=>parseSubtitles("WEBVTTdogs","a.vtt"),/header/);
  assert.throws(()=>parseSubtitles("WEBVTT\n\n","a.vtt"),/No subtitle/);
  assert.throws(()=>parseSubtitles("[Script Info]\nTitle: Test","a.ass"),/missing Events/);
  assert.throws(()=>parseSubtitles("","a.srt"),/No subtitle/);
});
test("word-preserving reflow has hard line limits and refuses impossible layout",()=>{
  assert.throws(()=>breakLines("1234567890 ABCDEFGHIJ",{maxGraphemesPerLine:8,maxLines:2}),/word exceeds/i);
  assert.throws(()=>breakLines("aaaaaa bbbbbb cccccc",{maxGraphemesPerLine:10,maxLines:2}),/cannot fit/i);
  const text="മഴ പെയ്യുന്നു വീട്ടിൽ പോകാം";
  const lines=breakLines(text,{maxGraphemesPerLine:10,maxLines:4});
  assert.equal(lines.join(" "),text);assert.ok(lines.every(l=>graphemeCount(l)<=10));assert.ok(lines.length<=4);
});
test("Indic conjunct, ZWJ/chillus, emoji and flags are preserved as cluster units",()=>{
  for(const s of ["ക്ക്","ന്\u200d","ൻ","ക്ഷ","സ്ത്രീ","❤️","👩\u200d💻","🇮🇳"])assert.deepEqual(graphemes(s),[s],s);
  const text="ക്ക് ന്\u200d ൻ ❤️ 👩\u200d💻 🇮🇳";
  const lines=breakLines(text,{maxGraphemesPerLine:5,maxLines:5});assert.equal(lines.join(" "),text);
});
test("orphan repair cannot insert spacing to hide a defect",()=>{
  for(const t of ["ക\nി","ക ി"]){
    assert.throws(()=>fixDocument(doc(cue(t))),/Orphaned/);
    assert.ok(checkDocument(doc(cue(t))).issues.some(i=>i.rule==="orphaned-sign"));
  }
});
test("styled source and dual-speaker lines never silently reflow",()=>{
  const styled=parseSubtitles(ass("Dialogue: 0,0:00:00.00,0:00:04.00,Default,,0,0,0,,{\\pos(100,100)}മഴ.\\Nവന്നു."),"a.ass");
  assert.match(writeSubtitles(fixDocument(styled).document,"ass"),/\\pos\(100,100\)/);
  const speaker="- മഴ.\n- വേണ്ട.";
  assert.equal(fixDocument(doc(cue(speaker))).document.cues[0].text,speaker);
  assert.throws(()=>fixDocument(doc(cue(speaker)), {profile:{maxGraphemesPerLine:2,maxLines:2}}),/manual reflow/);
});
test("VTT mapping preserved; metadata conversion requires explicit acceptance",()=>{
  const vtt="WEBVTT - metadata\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:900000\n\nvoice\n00:00.000 --> 00:02.000 line:80%\n<v അമ്മ>മഴ</v>\n";
  assert.match(writeSubtitles(parseSubtitles(vtt,"a.vtt"),"vtt"),/X-TIMESTAMP-MAP/);
  assert.throws(()=>convert(vtt,"ass","a.vtt"),/metadata/);
  const result=convert(vtt,"ass","a.vtt",true);
  assert.match(result,/Dialogue: 0,0:00:00.00,0:00:02.00,Default,/);
});
test("ASS comments rejected by default instead of lost silently",()=>{
  const input=ass("Dialogue: 0,0:00:00.00,0:00:03.00,Default,,0,0,0,,മഴ.\nComment: 0,0:00:00.00,0:00:03.00,Default,,0,0,0,,note");
  assert.throws(()=>parseSubtitles(input,"a.ass"),/Comment event/);
  assert.equal(parseSubtitles(input,"a.ass",true).cues.length,1);
});
test("ASS quantization explicitly lossy, no zero-length cue created",()=>{
  const input=srt("മഴ","00:00:00,001","00:00:00,009");
  assert.throws(()=>convert(input,"ass","a.srt"),/represent exact/);
  assert.match(convert(input,"ass","a.srt",true),/0:00:00\.00,0:00:00\.01/);
  assert.throws(()=>writeSubtitles(doc(cue("മഴ",10,10)),"srt"),/positive duration/);
});
test("karaoke positive duration, exact total, preserves line breaks",()=>{
  const long="അ".repeat(100)+" അ അ\nഅ അ";
  const text=karaokeText(cue(long,0,100));
  const tags=[...text.matchAll(/\{\\k(-?\d+)\}/g)].map(m=>+m[1]);
  assert.equal(tags.length,5);assert.ok(tags.every(t=>t>0));assert.equal(tags.reduce((a,b)=>a+b),10);
  assert.match(text,/\\N/);
  assert.throws(()=>karaokeText(cue("അ അ",0,10)),/too short/);
});
test("unsafe ASS font and plain text markup rejected",()=>{
  assert.throws(()=>generateAss(doc(cue("മഴ")),{font:"Mal,40\nInjected: 1"}),/font/);
  assert.throws(()=>generateAss(doc(cue("{\\pos(0,0)}mal")),{}),/markup/);
});
test("markup tags do not trigger false mixed-script issue",()=>{
  const result=checkDocument(doc(cue("<i>മലയാളം</i>")));
  assert.ok(!result.issues.some(i=>i.rule==="mixed-script"));
});
test("stdout fix preserves exact timing and no hidden file",()=>{
  const text=srt("മഴ");const r=run(["fix","-","-"],text);assert.equal(r.status,0);assert.equal(r.stdout,text);
});

test("ASS visual flags are bounded and preserve cue text and timing",()=>{
  const input=srt("മഴ പെയ്യുന്നു.");
  const r=run(["ass","-","-","--profile","720x1280","--font-size","28","--margin-x","60","--margin-bottom","240"],input);
  assert.equal(r.status,0,r.stderr);
  assert.match(r.stdout,/Noto Sans Malayalam,28,/);
  assert.match(r.stdout,/,60,60,240,1/);
  assert.match(r.stdout,/WrapStyle: 0/);
  const parsed=parseSubtitles(r.stdout,"a.ass");
  assert.equal(parsed.cues[0].text,"മഴ പെയ്യുന്നു.");
  assert.deepEqual([parsed.cues[0].startMs,parsed.cues[0].endMs],[0,3000]);
  for (const flags of [["--font-size","0"],["--font-size","1.5"],["--font-size","-1"],
      ["--font-size","99999999999999999999"],["--margin-x","540"],["--margin-bottom","1920"],
      ["--font-size","900","--margin-x","100"],["--margin-bottom","1900"],
      ["--font-size","32","--font-size","30"],["--margin-x"]]) {
    const bad=run(["ass","-","-",...flags],input);
    assert.equal(bad.status,2,flags.join(" "));assert.equal(bad.stdout,"");
  }
  assert.equal(run(["check","-","--font-size","42"],input).status,2);
  const badTiming=srt("മഴ","00:00:00,000","00:00:00,020");
  assert.equal(run(["ass","-","-","--font-size","30"],badTiming).status,2);
});
