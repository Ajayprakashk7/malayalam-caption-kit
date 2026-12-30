import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {planTypographyRecipe} from "../dist/index.js";
test("native role and exact named style resolve to bounded native tool without fit claim",()=>{
  const r=planTypographyRecipe({target:"native",role:"title",style:"heritage"});
  assert.equal(r.family,"Rachana");assert.equal(r.effectiveWeight,"bold");
  assert.equal(r.capability,"native-style-available");assert.equal(r.nextTool,"mck_render_title");
  assert.equal(r.coverage,"unmeasured");assert.equal(r.assetIntegrity,"catalog-declared-not-read");
  assert.match(r.license.sha256,/^[a-f0-9]{64}$/);assert.match(r.catalogSerializedSha256,/^[a-f0-9]{64}$/);
  const {recipeSha256,...body}=r;assert.equal(recipeSha256,createHash("sha256").update(JSON.stringify(body)).digest("hex"));
  assert.equal(planTypographyRecipe({target:"native",role:"caption",family:"Malini",weight:"bold"}).capability,"native-measurement-only");
});
test("variable recipe is stateless, order independent, exact range and Chromium scope",()=>{
  const input={target:"browser-preview",role:"title",family:"Nupuram",axes:[{tag:"SOFT",value:73},{tag:"wght",value:615}]};
  const a=planTypographyRecipe(input),b=planTypographyRecipe({...input,axes:[...input.axes].reverse()});
  assert.deepEqual(a,b);assert.equal(a.effectiveAxes.find(x=>x.tag==="SOFT").value,73);
  assert.equal(a.effectiveAxes.find(x=>x.tag==="wght").value,615);
  assert.equal(a.effectiveAxes.find(x=>x.tag==="wdth").value,100);
  assert.equal(a.nativeColorPreservation,false);assert.equal(a.chromiumEvidence,"verified-chromium");
  const fresh=planTypographyRecipe({...input,axes:[]});assert.equal(fresh.effectiveAxes.find(x=>x.tag==="SOFT").value,50);
  assert.notEqual(fresh.recipeSha256,a.recipeSha256);
  const color=planTypographyRecipe({target:"browser-preview",role:"title",family:"Nupuram Color"});
  assert.equal(color.capability,"browser-preview-metadata");assert.equal(color.nextTool,null);
});
test("invalid role, family, axis, controls, weight collision and arbitrary file fields rejected",()=>{
  const n={target:"native",role:"title",style:"heritage"};
  const b={target:"browser-preview",role:"title",family:"Malini"};
  for(const invalid of [
    {...n,role:"caption"},{...n,family:"Noto Sans Malayalam"},{...n,weight:"normal"},
    {target:"native",role:"title",family:"Nupuram Color"},
    {target:"native",role:"title",family:"Rachana",axes:[{tag:"wght",value:700}]},
    {target:"native",role:"caption",family:"Meera",weight:"bold"},
    {...b,axes:[{tag:"wght",value:901}]},{...b,axes:[{tag:"wght",value:NaN}]},
    {...b,axes:[{tag:"wght",value:700},{tag:"wght",value:750}]},{...b,axes:[{tag:"SOFT",value:40}]},
    {...b,axes:[{tag:"wght",value:650}],weight:"bold"},
    {...b,family:"malini"},{...b,family:"/tmp/user-font.ttf"},{...b,path:"/tmp/user-font.ttf"},
    {...b,family:"Nupuram Color",role:"caption"},{...b,profile:"900x1600"},
    {...b,style:"heritage"},{...b,axes:[{tag:"wght",value:700,css:"bad"}]}
  ])assert.throws(()=>planTypographyRecipe(invalid));
});
