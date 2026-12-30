import type {VerticalProfile} from "./assgen.js";
import {fileURLToPath} from "node:url";

export type FontWeight = "normal"|"bold";
export const BUNDLED_FONTS = ["Noto Sans Malayalam","Noto Serif Malayalam","Anek Malayalam","Manjari","Dyuthi","Rachana","Chilanka","Baloo Chettan 2","Gayathri","Meera","AnjaliOldLipi","Karumbi","Malini","Nupuram","Nupuram Calligraphy","RIT Karuna","RIT Panmana","RIT TN Joy","Cocolata","Nupuram Dots","RIT Ala","RIT Keram","RIT Lasya","RIT Indira","RIT Thaara","RIT Lekha","RIT Ezhuthu","RIT Kutty","RIT Sundar","RIT Uroob","RIT Keraleeyam","RIT Meera New","RIT Rachana"] as const;
export const bundledFontsDirectory = () => fileURLToPath(new URL("../fonts/",import.meta.url));
const PRESETS = {
  classic: {font:"Noto Sans Malayalam",weight:"bold",scale:1,outline:1,shadow:1,primary:"&H00FFFFFF",secondary:"&H00606060"},
  cinema: {font:"Noto Serif Malayalam",weight:"normal",scale:1,outline:1,shadow:1,primary:"&H00E5F3FF",secondary:"&H00606060"},
  modern: {font:"Anek Malayalam",weight:"bold",scale:1.0625,outline:1,shadow:0.5,primary:"&H00FFFFFF",secondary:"&H00606060"},
  editorial: {font:"Manjari",weight:"normal",scale:1,outline:1,shadow:0.5,primary:"&H00FFFFFF",secondary:"&H00606060"},
  "high-contrast": {font:"Noto Sans Malayalam",weight:"bold",scale:1.125,outline:1.5,shadow:1,primary:"&H00FFFFFF",secondary:"&H00606060"},
  "documentary": {font:"Gayathri",weight:"bold",scale:1,outline:1,shadow:.5,primary:"&H00F1FFF5",secondary:"&H00606060"},
  "classic-text": {font:"Meera",weight:"normal",scale:1,outline:1,shadow:.5,primary:"&H00FFFFFF",secondary:"&H00606060"},
  "traditional": {font:"AnjaliOldLipi",weight:"normal",scale:1,outline:1,shadow:.5,primary:"&H00E9F4FF",secondary:"&H00606060"},
} as const;
export type TypographyName = keyof typeof PRESETS;
export function typographyNames(): TypographyName[]{return Object.keys(PRESETS) as TypographyName[];}
export function typographyStyle(name:string){
  if(!Object.hasOwn(PRESETS,name)) throw new Error("Unknown typography preset: "+name);
  return {...PRESETS[name as TypographyName]};
}
export function typographyProfile(name:string,base:VerticalProfile):VerticalProfile{
  const s=typographyStyle(name);
  return {...base,fontSize:Math.round(base.fontSize*s.scale),outline:Math.round(base.outline*s.outline),shadow:Math.round(base.shadow*s.shadow)};
}
