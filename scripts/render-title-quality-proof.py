"""Make complete-glyph editorial comparison sheets from verified local audit PNGs.

Uses the known audited before/after SHA-256 values and lossless rectangular
crops of the nonzero alpha bounds (plus transparent margin). No external art,
fonts, network, generative output or changes to the source title artwork.
Requires ffmpeg. The generated HTML is self-contained; print/screenshot with a
local browser using the declared viewport.
"""
import argparse
import base64
import hashlib
import html
import json
from pathlib import Path
import subprocess

ROOT=Path(__file__).resolve().parent.parent
GROUPS=(
    ("ember","electric","monsoon","brush"),
    ("kinetic","risograph","rit-lasya","rit-indira"),
    ("rit-kutty","rit-ala","press","rit-lekha"),
)
EDITORIAL=("ember","rit-thaara","press","rit-ala","monsoon","rit-indira","rit-ezhuthu","rit-uroob","rit-lasya")
def sha(b): return hashlib.sha256(b).hexdigest()
def decode(file):
    return subprocess.check_output(["ffmpeg","-v","error","-i",str(file),"-frames:v","1","-pix_fmt","rgba","-f","rawvideo","-"])
def read_verified(source,width,height,expected):
    if sha(source.read_bytes())!=expected: raise ValueError("Source PNG does not match audited SHA-256")
    rgba=decode(source)
    if len(rgba)!=width*height*4:raise ValueError("Unexpected RGBA size")
    points=[i//4 for i in range(3,len(rgba),4) if rgba[i]>0]
    if not points: raise ValueError("Empty title artwork")
    return rgba,(min(p%width for p in points),min(p//width for p in points),max(p%width for p in points),max(p//width for p in points))

def exact_crop(source,destination,width,height,expected,shared_bounds,rgba,own_bounds):
    """Check identical decoded pixels with a shared before/after crop rectangle."""
    left,top,right,bottom=shared_bounds
    if not(left<=own_bounds[0] and top<=own_bounds[1] and right>=own_bounds[2] and bottom>=own_bounds[3]):raise ValueError("Visible pixels outside comparison bounds")
    w,h=right-left+1,bottom-top+1
    subprocess.run(["ffmpeg","-v","error","-i",str(source),"-vf",f"crop={w}:{h}:{left}:{top}:exact=1","-frames:v","1","-pix_fmt","rgba","-n",str(destination)],check=True)
    reference=b"".join(rgba[(y*width+left)*4:(y*width+right+1)*4] for y in range(top,bottom+1))
    if decode(destination)!=reference: raise ValueError("Lossless crop pixel comparison failed")
    return {"left":left,"top":top,"width":w,"height":h,"source_sha256":expected,"crop_sha256":sha(destination.read_bytes()),"original_visible_bounds":own_bounds}

def embed(path): return "data:image/png;base64,"+base64.b64encode(path.read_bytes()).decode("ascii")
def scene(style):
    if style in ("press","rit-lekha"): return "light"
    if style in ("monsoon","brush","rit-kutty"): return "teal"
    if style in ("risograph","rit-indira"): return "neutral"
    return "dark"
def make():
    parser=argparse.ArgumentParser()
    parser.add_argument("before",type=Path);parser.add_argument("after",type=Path);parser.add_argument("output",type=Path)
    args=parser.parse_args()
    out=args.output
    if out.exists() or out.is_symlink() or not out.parent.is_dir():raise SystemExit("Use a new output directory")
    out.mkdir()
    proof=json.loads((ROOT/"docs/title-quality-audit.json").read_text())
    records={r["style"]:r for r in proof["records"] if r["profile"]=="1080x1920"}
    catalog={r["id"]:r for r in json.loads((ROOT/"catalog.json").read_text())["title_styles"]}
    wanted=set(EDITORIAL).union(*map(set,GROUPS))
    crops={};receipts=[]
    requested=set().union(*map(set,GROUPS))
    for style in sorted(wanted):
        sources=[]
        for phase,source_root in [("before",args.before),("after",args.after)]:
            if phase=="before" and style not in requested:continue
            source=source_root/(style+"-1080.png")
            expected=records[style][phase]["pngSha256"]
            rgba,bounds=read_verified(source,1080,1920,expected)
            sources.append((phase,source,expected,rgba,bounds))
        shared=(max(0,min(x[4][0] for x in sources)-12),max(0,min(x[4][1] for x in sources)-12),
                min(1079,max(x[4][2] for x in sources)+12),min(1919,max(x[4][3] for x in sources)+12))
        for phase,source,expected,rgba,bounds in sources:
            dest=out/(phase+"-"+style+".png")
            meta=exact_crop(source,dest,1080,1920,expected,shared,rgba,bounds)
            crops[(phase,style)]=dest
            receipts.append({"style":style,"phase":phase,**meta})
    (out/"crop-receipts.json").write_text(json.dumps({"schema_version":1,"scope":"exact decoded RGBA crop; no visible source pixels removed","records":receipts},indent=2)+"\n")
    css="""*{box-sizing:border-box}body{margin:0;background:#f6f3ea;color:#202820;font:16px system-ui,sans-serif;width:1500px;height:1320px;padding:54px 58px}header{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:35px;border-bottom:1px solid #b9c1b3;padding-bottom:24px}.eyebrow{font-size:12px;letter-spacing:2.8px;text-transform:uppercase;color:#657166;font-weight:700}.headline{margin:9px 0 9px;font-size:45px;line-height:1.04;letter-spacing:-1.8px;font-weight:600}p{margin:0;color:#657166;font-size:15px}.page{font-size:13px;color:#657166;letter-spacing:1.5px}.columns,.row{display:grid;grid-template-columns:175px 1fr 1fr;gap:18px}.columns{font-size:12px;color:#707c70;text-transform:uppercase;letter-spacing:2px;margin:0 0 12px;font-weight:650}.row{border-top:1px solid #d7dcd1;padding:17px 0;align-items:center}.row .title{font-size:20px;font-weight:650;letter-spacing:-0.5px}.row .font{font-size:13px;color:#727d70;line-height:1.45;margin-top:5px}.row .use{font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#8a7162;margin-top:12px}.frame{height:175px;border-radius:7px;display:flex;justify-content:center;align-items:center;padding:13px 19px;overflow:visible}.frame img{display:block;max-width:100%;max-height:100%;object-fit:contain;width:auto;height:auto}.dark{background:#202731}.teal{background:#3d6062}.light{background:#ece2d1}.neutral{background:#5a5c53}.meta{font-size:13px;color:#687568;display:flex;justify-content:space-between;margin:7px 3px 0}.meta b{color:#28372d;font-weight:650}.fine{font-size:12px;color:#748174;line-height:1.5}footer{border-top:1px solid #b9c1b3;padding-top:14px;margin-top:12px;display:flex;justify-content:space-between}"""
    containment='<script>window.addEventListener("load",()=>{const images=[...document.querySelectorAll("img")];const bad=images.filter(x=>{const a=x.getBoundingClientRect(),b=x.parentElement.getBoundingClientRect();return !x.complete||!x.naturalWidth||a.left<b.left+8||a.right>b.right-8||a.top<b.top+8||a.bottom>b.bottom-8});const f=document.querySelector("footer").getBoundingClientRect();document.body.dataset.proofLayout=JSON.stringify({images:images.length,bad:bad.length,footerBottom:Math.round(f.bottom),viewportHeight:innerHeight,scrollHeight:document.documentElement.scrollHeight});});</script>'
    for i,group in enumerate(GROUPS,1):
        rows=[]
        for sid in group:
            st=catalog[sid];r=records[sid];background=scene(sid);ix=1 if background=="light" else 2 if background=="teal" else 0
            cards=[]
            for phase in ("before","after"):
                v=r[phase]["contrast"][ix];pct=100*v["fractionBelow3"]
                cards.append(f'<div><div class="frame {background}"><img src="{embed(crops[(phase,sid)])}" alt="{html.escape(sid)} complete native title"></div><div class="meta"><span>Face contrast <b>{v["p10"]:.2f}:1</b> (p10)</span><span>{pct:.1f}% below 3:1</span></div></div>')
            label="light scene" if background=="light" else "controlled midtone" if background=="teal" else "paper field" if background=="neutral" else "dark scene"
            rows.append(f'<div class="row"><div><div class="title">{html.escape(sid.replace("rit-","").title())}</div><div class="font">{html.escape(st["font"])}</div><div class="use">{label}</div></div>'+''.join(cards)+'</div>')
        page=f'<!doctype html><meta charset=utf-8><style>{css}</style><header><div><div class="eyebrow">Malayalam Type Studio / Native title art</div><h1 class="headline">A more considered title.</h1><p>1080p master artwork · identical text and glyph geometry · representative scene fields.</p></div><div class="page">COMPARISON {i:02d} / 03</div></header><div class="columns"><span>Typeface &amp; scene</span><span>Previous</span><span>Revised</span></div>'+''.join(rows)+'<footer class="fine"><span>Complete glyphs at the same scale within each pair. Metrics from the corresponding procedural swatch.</span><span>Contrast proxy only · human footage review still required.</span></footer>'
        (out/f"comparison-{i}.html").write_text(page+containment)
    # Separate editorial specimen sheet: no metrics, debug tags or claim of
    # film quality. The type itself is the artwork, with appropriate fields.
    ec="""*{box-sizing:border-box}body{width:1500px;height:1340px;padding:52px 62px;margin:0;background:#f6f3ea;color:#182921;font:16px system-ui,sans-serif}header{display:flex;justify-content:space-between;border-bottom:1px solid #ced0c4;padding-bottom:20px;margin-bottom:25px}h1{font-size:52px;letter-spacing:-2px;font-weight:600;margin:0}.kicker{color:#7c897e;letter-spacing:2.5px;text-transform:uppercase;font-size:12px;font-weight:700;margin:0 0 8px}p{margin:8px 0;color:#657568}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.sample{min-width:0}.art{height:272px;padding:22px 26px;display:flex;align-items:center;justify-content:center;border-radius:4px;overflow:visible}.art img{display:block;max-width:100%;max-height:100%;object-fit:contain;width:auto;height:auto}.dark{background:#202731}.teal{background:#3d6062}.light{background:#ece2d1}.neutral{background:#5a5c53}.cap{margin:7px 0 4px;display:flex;justify-content:space-between;font-size:14px;color:#5c6b60}.cap strong{font-weight:650;color:#233229}footer{margin-top:19px;padding-top:13px;border-top:1px solid #c6cec1;color:#718074;font-size:13px;display:flex;justify-content:space-between}"""
    tiles=[]
    for i,sid in enumerate(EDITORIAL,1):
        st=catalog[sid];background=scene(sid)
        tiles.append(f'<div class="sample"><div class="art {background}"><img src="{embed(crops[("after",sid)])}" alt="{html.escape(sid)} complete native title"></div><div class="cap"><strong>{html.escape(st["font"])}</strong><span>{i:02d} · {html.escape(sid.replace("rit-","").title())}</span></div></div>')
    page='<!doctype html><meta charset=utf-8><style>'+ec+'</style><header><div><div class="kicker">A Malayalam type collection</div><h1>Letters with character.</h1><p>Selected native Unicode title treatments · original licensed Malayalam typefaces.</p></div><div class="kicker">Specimen set / 01</div></header><div class="grid">'+''.join(tiles)+'</div><footer><span>Malayalam Type Studio · actual native PNG artwork</span><span>Fit and background are scene-specific; inspect the final composition.</span></footer>'
    (out/"editorial-specimen.html").write_text(page+containment)
    print(f"Verified {len(receipts)} lossless complete-glyph crops; HTML pages 1500×1320 (comparison), 1500×1340 (editorial).")
if __name__=="__main__":make()
