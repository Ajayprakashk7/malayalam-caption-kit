import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {planTypographyRecipe,loadCatalog,normalizeCatalog,TITLE_STYLES} from "../dist/index.js";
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

test("fixed native title instances report explicit axes and no false named effective weight",()=>{
  const expected={
    kinetic:[{tag:"SOFT",value:0},{tag:"slnt",value:-10},{tag:"wdth",value:85},{tag:"wght",value:850}],
    etched:[{tag:"wght",value:700}],
    risograph:[{tag:"opsz",value:48},{tag:"wdth",value:110},{tag:"wght",value:800}]
  };
  const catalog=loadCatalog();
  const rows=normalizeCatalog(catalog);
  for(const [style,axes] of Object.entries(expected)){
    const r=planTypographyRecipe({target:"native",role:"title",style},catalog);
    assert.equal(r.recipeVersion,2);assert.equal(r.capability,"native-fixed-style-available");
    assert.equal(r.axisMode,"fixed-title-preset");assert.equal(r.arbitraryNativeAxisOverrides,false);
    assert.deepEqual(r.requestedAxes,[]);assert.deepEqual(r.effectiveAxes,axes);
    assert.equal(r.effectiveWeight,null);assert.equal(r.requestedWeight,"bold");
    assert.equal(r.family,TITLE_STYLES[style].font);assert.equal(r.coverage,"unmeasured");
    assert.match(r.scope,/unlisted axes are not measured/);
    assert.deepEqual(rows.find(row=>row.id===style&&row.kind==="title").fixedNativeAxes,axes);
    assert.equal(r.catalogSerializedSha256,createHash("sha256").update(JSON.stringify(catalog)).digest("hex"));
    assert.throws(()=>planTypographyRecipe({target:"native",role:"title",style,axes:[axes[0]]}));
  }
  const lumen=planTypographyRecipe({target:"native",role:"title",style:"lumen"});
  assert.equal(lumen.capability,"native-style-available");assert.equal(lumen.effectiveWeight,"bold");
  assert.deepEqual(lumen.effectiveAxes,[]);assert.equal(lumen.axisMode,"named-weight-only");
});
test("fixed native variation declarations cannot drift from compiled preset or declared axis ranges",()=>{
  for(const mutate of [
    c=>delete c.title_styles.find(f=>f.id==="kinetic").native_variation,
    c=>c.title_styles.find(f=>f.id==="kinetic").native_variation="wght=850,wdth=85,slnt=-10,SOFT=0,SOFT=50",
    c=>c.title_styles.find(f=>f.id==="kinetic").native_variation="wght=9999",
    c=>c.title_styles.find(f=>f.id==="lumen").native_variation="wght=700",
    c=>c.fonts.find(f=>f.family==="Nupuram").axes=c.fonts.find(f=>f.family==="Nupuram").axes.filter(a=>a.tag!=="SOFT"),
    c=>c.fonts.find(f=>f.family==="Malini").axes.find(a=>a.tag==="opsz").max=47,
    c=>c.title_styles.find(f=>f.id==="kinetic").font="Malini",
  ]){
    const c=loadCatalog();mutate(c);
    assert.throws(()=>normalizeCatalog(c),/Invalid catalog/);
    assert.throws(()=>planTypographyRecipe({target:"native",role:"title",style:"kinetic"},c),/Invalid catalog/);
  }
});
