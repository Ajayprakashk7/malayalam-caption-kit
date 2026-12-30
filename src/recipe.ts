import {createHash} from "node:crypto";
import {loadCatalog,type Catalog,type FontRecord,type BrowserOnlyFontRecord,type TitleRecord} from "./catalog.js";
import {normalizeCatalog} from "./catalog-query.js";
import {fixedNativeTitleAxes} from "./native-variation.js";
import {typographyNames} from "./typography.js";

export const TYPOGRAPHY_RECIPE_VERSION=2;
const sha=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const validString=(v:unknown,max=128):v is string=>typeof v==="string"&&v.length>0&&v.length<=max&&v===v.trim()&&!/[\x00-\x1f\x7f]/u.test(v);
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const has=(v:object,k:string)=>Object.hasOwn(v,k);
const validSha=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{64}$/u.test(v);
function requireValue(condition:unknown,message:string):asserts condition{if(!condition)throw Error(message);}
export interface RecipeInput {
  target:"native"|"browser-preview";
  role:"title"|"caption";
  family?:string;
  style?:string;
  weight?:"normal"|"bold";
  profile?:"720x1280"|"1080x1920";
  axes?:{tag:string;value:number}[];
}
/** Plan only, against one immutable catalog. No text/profile persistence, no
 * file access except the default canonical catalog, no rendering or network.
 * All digests returned here are declarations; verify bytes during execution. */
export function planTypographyRecipe(input:unknown,catalog:Catalog=loadCatalog()){
  requireValue(plain(input)&&Object.keys(input).every(k=>["target","role","family","style","weight","profile","axes"].includes(k)),"Invalid recipe fields");
  const {target,role,style,family,weight,profile="720x1280",axes=[]}=input;
  requireValue(target==="native"||target==="browser-preview","Invalid recipe target");
  requireValue(role==="title"||role==="caption","Invalid recipe role");
  requireValue(profile==="720x1280"||profile==="1080x1920","Invalid frame profile");
  requireValue(family===undefined||validString(family),"Invalid font family");
  requireValue(style===undefined||validString(style,64),"Invalid style");
  requireValue(weight===undefined||weight==="normal"||weight==="bold","Invalid weight");
  requireValue(Array.isArray(axes)&&axes.length<=16,"Invalid axis settings");
  normalizeCatalog(catalog);
  const nativeStyles=role==="title"?catalog.title_styles:catalog.caption_styles;
  const preset=style===undefined?undefined:nativeStyles.find(s=>s.id===style);
  requireValue(style===undefined||preset,"Style is not an exact ID for the requested role");
  requireValue(!preset||role!=="caption"||typographyNames().includes(preset.id as ReturnType<typeof typographyNames>[number]),"Caption style is not compiled");
  requireValue(target!=="browser-preview"||style===undefined,"Browser preview accepts exact family/axes, not native effects");
  requireValue(family!==undefined||preset,"Choose an exact family or native style");
  requireValue(!preset||family===undefined||family===preset.font,"Style and family disagree");
  requireValue(!preset||weight===undefined||weight===preset.weight,"Style fixes its weight");
  const selectedFamily=family??preset!.font;
  const native=catalog.fonts.find(f=>f.family===selectedFamily);
  const browser=(catalog.browser_only_fonts??[]).find(f=>f.family===selectedFamily);
  requireValue(!!native!==!!browser,"Unknown or ambiguous exact font family");
  requireValue(!browser||target==="browser-preview","Browser-only font cannot be used by native rendering");
  requireValue(!browser||role==="title","Browser-only color fonts are display previews, not production captions");
  requireValue(target!=="native"||axes.length===0,"Native renderer supports named weights and fixed title instances, never arbitrary variation-axis overrides");
  const font=(native??browser)! as FontRecord|BrowserOnlyFontRecord;
  const availableAxes=font.axes??[];
  requireValue(availableAxes.length<=16&&new Set(availableAxes.map(a=>a.tag)).size===availableAxes.length&&availableAxes.every(a=>/^[A-Za-z0-9]{4}$/u.test(a.tag)&&[a.min,a.default,a.max].every(Number.isFinite)&&a.min<=a.default&&a.default<=a.max),"Invalid declared axis ranges");
  const requests=new Map<string,number>();
  for(const a of axes){
    requireValue(plain(a)&&Object.keys(a).length===2&&has(a,"tag")&&has(a,"value")&&typeof a.tag==="string"&&/^[A-Za-z0-9]{4}$/u.test(a.tag)&&typeof a.value==="number"&&Number.isFinite(a.value),"Invalid axis value");
    const range=availableAxes.find(r=>r.tag===a.tag);
    requireValue(range&&!requests.has(a.tag)&&a.value>=range.min&&a.value<=range.max,"Unknown, duplicate or out-of-range axis");
    requests.set(a.tag,a.value);
  }
  const presetAxes=target==="native"&&role==="title"&&preset&&native?fixedNativeTitleAxes(preset as TitleRecord,native):[];
  const requestedWeight=weight??preset?.weight??null;
  const defaultWeight=native?(native.weights.includes("normal")?"normal":native.weights[0]):null;
  const effectiveWeight=requests.has("wght")||presetAxes.some(a=>a.tag==="wght")?null:requestedWeight??defaultWeight;
  const weightAxis=availableAxes.find(a=>a.tag==="wght");
  if(native&&requestedWeight)requireValue(native.weights.includes(requestedWeight),"Font does not ship requested weight");
  if(browser&&requestedWeight)requireValue(weightAxis,"Static browser-only color font has no verified named weight change");
  if(target==="browser-preview"&&weightAxis&&requestedWeight){
    const numeric=requestedWeight==="normal"?400:700;
    requireValue(numeric>=weightAxis.min&&numeric<=weightAxis.max,"Named weight exceeds declared axis range");
    requireValue(!requests.has("wght")||requests.get("wght")===numeric,"Explicit named weight and wght conflict");
  }
  const effectiveAxes=target==="browser-preview"?availableAxes.map(a=>({tag:a.tag,value:requests.get(a.tag)??(a.tag==="wght"&&requestedWeight?(requestedWeight==="normal"?400:700):a.default)})).sort((a,b)=>a.tag<b.tag?-1:a.tag>b.tag?1:0):presetAxes;
  const requestedAxes=[...requests].map(([tag,value])=>({tag,value})).sort((a,b)=>a.tag<b.tag?-1:a.tag>b.tag?1:0);
  requireValue(Array.isArray(font.files)&&font.files.length>0&&font.files.length<=16&&font.files.every(f=>validSha(f.sha256)&&(native?/^fonts\/[A-Za-z0-9_-]+\.ttf$/u:/^browser-fonts\/[A-Za-z0-9_.-]+\.woff2$/u).test(f.path))&&validSha(font.license_sha256)&&/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(font.license_file),"Invalid declared asset provenance");
  const capability=target==="browser-preview"?"browser-preview-metadata":presetAxes.length?"native-fixed-style-available":preset?"native-style-available":"native-measurement-only";
  const nextTool=target==="browser-preview"?null:preset?(role==="title"?"mck_render_title":"mck_export_captions"):"mck_compare_fonts";
  const chromiumEvidence=browser?.capabilities.browser_color_preview??native?.capabilities?.browser_variable_preview??null;
  const out={recipeVersion:TYPOGRAPHY_RECIPE_VERSION,catalogVersion:catalog.schema_version,catalogSerializedSha256:sha(catalog),target,role,profile,family:font.family,
    style:preset?.id??null,requestedWeight, effectiveWeight:target==="native"?effectiveWeight:effectiveWeight??(requests.has("wght")?null:defaultWeight),
    requestedAxes,effectiveAxes,declaredAxes:availableAxes,
    axisMode:target==="browser-preview"?"browser-configuration":presetAxes.length?"fixed-title-preset":"named-weight-only",arbitraryNativeAxisOverrides:false,
    capability,chromiumEvidence:target==="browser-preview"?chromiumEvidence:null,
    nativeColorPreservation:false,coverage:"unmeasured",assetIntegrity:"catalog-declared-not-read",
    assets:font.files.map(({path,sha256})=>({path,sha256})),license:{name:font.license,path:font.license_file,sha256:font.license_sha256},
    nextTool,scope:target==="browser-preview"?"Preview metadata only; no native rendering or new browser-render evidence."
       :presetAxes.length?"Named native style applies listed fixed axes; unlisted axes are not measured or asserted. Optional native helpers and asset integrity required; no text fit or render performed."
      :preset?"Named native style available; optional helpers and verified assets required; no text fit or render performed."
      :"Only native horizontal measurement is supported for this family/weight selection. No custom native render claimed."};
  return {...out,recipeSha256:sha(out)};
}
