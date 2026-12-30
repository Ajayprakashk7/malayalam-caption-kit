import type { FontRecord, TitleRecord } from "./catalog.js";
import { TITLE_STYLES, type TitleStyle } from "./title.js";

export interface FixedNativeAxis { tag:string; value:number; }

function requireVariation(value:unknown,message:string):asserts value {
  if(!value)throw Error("Invalid catalog: "+message);
}
/**
 * Only immutable named renderer presets support native variation. A caller
 * cannot pass this string to a renderer or supply replacement settings.
 * The returned values describe settings explicitly applied by the preset,
 * not measured runtime font-axis values or defaults for unspecified axes.
 */
export function fixedNativeTitleAxes(style:TitleRecord,font:FontRecord):FixedNativeAxis[] {
  requireVariation(Object.hasOwn(TITLE_STYLES,style.id),"unknown native title preset");
  const compiled=TITLE_STYLES[style.id as TitleStyle];
  requireVariation(compiled.font===style.font&&font.family===style.font,"native preset font differs from renderer");
  const expected="variation" in compiled?compiled.variation:undefined;
  requireVariation(style.native_variation===expected,"native variation differs from compiled preset");
  if(expected===undefined)return [];
  requireVariation(typeof style.native_variation==="string"&&style.native_variation.length>0&&style.native_variation.length<=256,"invalid native variation");
  const parts=style.native_variation.split(",");
  requireVariation(parts.length<=16,"too many fixed native axes");
  const ranges=font.axes??[];
  requireVariation(Array.isArray(ranges)&&ranges.length<=16&&new Set(ranges.map(a=>a.tag)).size===ranges.length&&ranges.every(a=>a&&/^[A-Za-z0-9]{4}$/u.test(a.tag)&&[a.min,a.default,a.max].every(Number.isFinite)&&a.min<=a.default&&a.default<=a.max),"invalid declared axis ranges");
  const seen=new Set<string>(),result:FixedNativeAxis[]=[];
  for(const part of parts){
    const match=/^([A-Za-z0-9]{4})=(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)$/u.exec(part);
    requireVariation(match,"malformed fixed native axis");
    const [,tag,raw]=match;
    const value=Number(raw),range=ranges.find(a=>a.tag===tag);
    requireVariation(range&&!seen.has(tag)&&Number.isFinite(value)&&value>=range.min&&value<=range.max,"duplicate, undeclared or out-of-range fixed native axis");
    seen.add(tag);result.push({tag,value});
  }
  return result.sort((a,b)=>a.tag<b.tag?-1:a.tag>b.tag?1:0);
}
