import {withVerifiedFontSet} from "./font-integrity.js";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,statSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {bundledFontsDirectory} from "./typography.js";
import {graphemeCount,startsWithOrphanSign} from "./grapheme.js";

export const LOCKUP_THEMES={monsoon:"Gayathri",heritage:"Rachana",noir:"Anek Malayalam"} as const;
export interface TitleLockupInput {title:string;translation:string;metadata?:string;theme?:keyof typeof LOCKUP_THEMES;layout?:"center"|"lower-left"}
export interface LockupBounds {left:number;top:number;right:number;bottom:number}
export interface LockupRole {role:"metadata"|"title"|"translation";font:string;fontSize:number;alpha:LockupBounds;visiblePixels:number}
export interface LockupReceipt {width:number;height:number;safe:LockupBounds;visiblePixels:number;roles:LockupRole[]}
function field(value:unknown,max:number,lines:number,optional=false):string{
  if(typeof value!=="string")throw Error("Lockup text must be a string");
  const normalized=value.replace(/\r\n/g,"\n");
  if(Buffer.byteLength(normalized)>1024||/[\x00-\x09\x0b-\x1f\x7f-\x9f\u061c\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\ufeff\uFFFD]|\p{Surrogate}/u.test(normalized))
    throw Error("Title lockup contains unsupported controls or oversized text");
  const text=normalized.trim();
  if(optional&&!text&&!normalized.includes("\n"))return "";
  if(!text||graphemeCount(text)>max||normalized.split("\n").length>lines||
    normalized.split("\n").some(l=>!l.trim()||startsWithOrphanSign(l.trim())))
    throw Error("Title lockup contains unsupported or oversized text; shorten the affected role");
  return text;
}
const int=(x:unknown):x is number=>Number.isSafeInteger(x);
function rect(x:unknown):x is LockupBounds{
  if(!x||typeof x!=="object")return false;
  const b=x as LockupBounds;return [b.left,b.top,b.right,b.bottom].every(int)&&b.left>=0&&b.top>=0&&b.right>=b.left&&b.bottom>=b.top;
}
export function renderTitleLockup(input:TitleLockupInput,width=720,height=1280):{png:Buffer;receipt:LockupReceipt;theme:keyof typeof LOCKUP_THEMES;layout:"center"|"lower-left"}{
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["title","translation","metadata","theme","layout"].includes(k)))throw Error("Invalid lockup input");
  const theme=input.theme??"monsoon",layout=input.layout??"center";
  if(typeof theme!=="string"||typeof layout!=="string"||!Object.hasOwn(LOCKUP_THEMES,theme)||!["center","lower-left"].includes(layout))throw Error("Invalid lockup theme or layout");
  if(!((width===720&&height===1280)||(width===1080&&height===1920)))throw Error("Invalid lockup profile");
  const title=field(input.title,56,2),translation=field(input.translation,56,1),metadata=field(input.metadata??"",24,1,true);
  if(!/\p{Script=Malayalam}/u.test(title)||!/\p{Script=Latin}/u.test(translation))throw Error("Lockup requires Malayalam title and Latin-script translation");
  return withVerifiedFontSet(()=>{
    const temp=mkdtempSync(join(tmpdir(),"mck-lockup-")),output=join(temp,"title.png");
    try{
      const helper=fileURLToPath(new URL("../native/bin/mck-pango-title-lockup",import.meta.url));
      const r=spawnSync(helper,[theme,layout,String(width),String(height),bundledFontsDirectory(),output],
        {input:Buffer.from(title+"\0"+translation+"\0"+metadata+"\0","utf8"),encoding:"utf8",timeout:30_000,maxBuffer:65536,windowsHide:true});
      if(r.error||r.status!==0)throw Error("Lockup render failed. Check native helpers, glyph coverage and role lengths; fit is required.");
      const receipt=JSON.parse(r.stdout) as LockupReceipt;
      const expected=metadata?["metadata","title","translation"]:["title","translation"];
      const safe={left:Math.ceil(width*.11),top:Math.ceil(height*.18),right:Math.floor(width*(layout==="lower-left"?.78:.89))-1,bottom:Math.floor(height*.76)-1};
      if(receipt.width!==width||receipt.height!==height||!rect(receipt.safe)||
        Object.keys(safe).some(k=>safe[k as keyof LockupBounds]!==receipt.safe[k as keyof LockupBounds])||
        !int(receipt.visiblePixels)||receipt.visiblePixels<=0||receipt.visiblePixels>width*height*.35||
        !Array.isArray(receipt.roles)||receipt.roles.length!==expected.length)throw Error("Invalid lockup renderer receipt");
      let pixels=0,previous=-1;
      for(const [i,role] of receipt.roles.entries()){
        if(role.role!==expected[i]||role.font!==(role.role==="title"?LOCKUP_THEMES[theme]:"Noto Sans Malayalam")||
          !int(role.fontSize)||role.fontSize<=0||!rect(role.alpha)||role.alpha.left<safe.left||role.alpha.right>safe.right||
          role.alpha.top<safe.top||role.alpha.bottom>safe.bottom||role.alpha.top<=previous||!int(role.visiblePixels)||role.visiblePixels<=0)
          throw Error("Invalid role coverage or alpha bounds");
        previous=role.alpha.bottom;pixels+=role.visiblePixels;
      }
      const primary=receipt.roles.find(x=>x.role==="title")!,secondary=receipt.roles.find(x=>x.role==="translation")!,eyebrow=receipt.roles.find(x=>x.role==="metadata");
      if(pixels!==receipt.visiblePixels||primary.fontSize<secondary.fontSize*1.9||(eyebrow&&secondary.fontSize<eyebrow.fontSize*1.3))throw Error("Invalid lockup hierarchy");
      if(statSync(output).size>8*1024*1024)throw Error("Lockup PNG exceeds size limit");
      const png=readFileSync(output);
      if(png.length<33||!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||
         png.readUInt32BE(16)!==width||png.readUInt32BE(20)!==height||png[25]!==6)
        throw Error("Lockup renderer did not produce required RGBA PNG");
      return {png,receipt,theme,layout};
    }finally{rmSync(temp,{recursive:true,force:true});}
  });
}
