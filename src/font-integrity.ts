/** Verification of the locally shipped native font and license set.
 * This is an integrity check against the installed catalog, not independent
 * upstream authenticity or resistance to concurrent hostile filesystem changes.
 */
import { createHash } from "node:crypto";
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync, readdirSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalog, type Catalog } from "./catalog.js";
import { BUNDLED_FONTS } from "./typography.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const digest = /^[a-f0-9]{64}$/u;
const fontPath = /^fonts\/[A-Za-z0-9_-]+\.ttf$/u;
const licensePath = /^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u;
interface VerifiedAsset { sha256:string; bytes:Buffer }
export type VerifiedFontSet = ReadonlyMap<string,VerifiedAsset>;
let active:VerifiedFontSet|null = null;

function verifyFile(path:string,expected:string):VerifiedAsset {
  const target=resolve(root,path);
  const actualPath=realpathSync(target);
  if(!actualPath.startsWith(realpathSync(root)+sep)||actualPath!==target||!lstatSync(target).isFile())throw Error("Unsafe asset");
  const fd=openSync(target,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
  try{
    const info=fstatSync(fd);
    if(!info.isFile()||info.size>16*1024*1024)throw Error("Invalid asset size");
    const bytes=Buffer.alloc(info.size);
    let offset=0;
    while(offset<bytes.length){
      const count=readSync(fd,bytes,offset,bytes.length-offset,null);
      if(!count)throw Error("Asset changed while reading");
      offset+=count;
    }
    if(readSync(fd,Buffer.alloc(1),0,1,null)!==0)throw Error("Asset changed while reading");
    const sha256=createHash("sha256").update(bytes).digest("hex");
    if(sha256!==expected)throw Error("Asset digest mismatch");
    return {sha256,bytes};
  } finally {closeSync(fd);}
}

function verifySet(catalog:Catalog):VerifiedFontSet {
  try{
    if(catalog.fonts.length!==BUNDLED_FONTS.length)throw Error("Unexpected font count");
    const expected=new Map<string,string>(),families=new Set<string>(),paths=new Set<string>();
    const declare=(path:string,sha:string,pattern:RegExp,shared:boolean)=>{
      if(!pattern.test(path)||!digest.test(sha)||paths.has(path.toLowerCase())&&(!shared||expected.get(path)!==sha))throw Error("Invalid declaration");
      expected.set(path,sha);
      paths.add(path.toLowerCase());
    };
    for(const f of catalog.fonts){
      if(!BUNDLED_FONTS.some(family=>family===f.family)||families.has(f.family)||!Array.isArray(f.files)||!f.files.length||f.files.length>16)throw Error("Unexpected native family");
      families.add(f.family);
      for(const file of f.files)declare(file.path,file.sha256,fontPath,false);
      if(!f.license_sha256)throw Error("Missing declared license digest");
      declare(f.license_file,f.license_sha256,licensePath,true);
    }
    const fontsDir=resolve(root,"fonts"),licensesDir=resolve(fontsDir,"licenses");
    if(realpathSync(fontsDir)!==fontsDir||realpathSync(licensesDir)!==licensesDir)throw Error("Unsafe font directory");
    for(const entry of readdirSync(fontsDir,{withFileTypes:true})){
      if(entry.name==="licenses"){
        if(!entry.isDirectory()||entry.isSymbolicLink())throw Error("Unsafe license directory");
        for(const license of readdirSync(licensesDir,{withFileTypes:true})){
          if(!license.isFile()||!expected.has("fonts/licenses/"+license.name))throw Error("Undeclared license entry");
        }
      }else if(["README.md","SHA256SUMS.txt","coverage-corpus.txt"].includes(entry.name)){
        if(!entry.isFile())throw Error("Unsafe auxiliary entry");
      }else if(!entry.isFile()||!expected.has("fonts/"+entry.name))throw Error("Undeclared font entry");
    }
    const assets=new Map<string,VerifiedAsset>();
    let total=0;
    for(const [path,hash] of expected){
      const asset=verifyFile(path,hash);
      total+=asset.bytes.length;
      if(total>64*1024*1024)throw Error("Font set exceeds size limit");
      assets.set(path,asset);
    }
    return assets;
  }catch{throw Error("Bundled font or license integrity failed; restore the reviewed package. No native bundled-font result is verified.");}
}

/** Synchronous native operation boundary. Nested helpers reuse the same
 * verification snapshot; there is no cross-request cache. Do not use with an
 * async callback. Only internal native engine functions call this helper. */
export function withVerifiedFontSet<T>(operation:(assets:VerifiedFontSet)=>T):T {
  if(active)return operation(active);
  active=verifySet(loadCatalog());
  try{return operation(active);}
  finally{active=null;}
}
