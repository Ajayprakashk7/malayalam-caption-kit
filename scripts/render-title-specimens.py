"""Generate a contact sheet from exact native title outputs (optional Pillow)."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parent.parent
styles=[
 ("ember","Mythic bronze","#18110b"),("noir","Steel thriller","#11212d"),
 ("heritage","Period brass","#252019"),("electric","Action colour","#221325"),
 ("ink","Handwritten","#242832"),("graphic","Warm coral","#292222"),
 ("monsoon","Sea-glass documentary","#102d2e"),("press","Charcoal editorial","#e7e0d3"),
 ("archive","Weathered archive","#312619"),("brush","Handwritten terracotta","#272326"),
]
sheet=Image.new("RGB",(1440,360*5))
draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc",18)
with TemporaryDirectory(prefix="mck-specimen-") as tmp:
 src=Path(tmp)/"title.txt";src.write_text("നിഴലിന്റെ\nദേശങ്ങൾ",encoding="utf-8")
 for i,(style,name,bg) in enumerate(styles):
  out=Path(tmp)/(style+".png")
  subprocess.run(["node",str(root/"dist/cli.js"),"title",str(src),str(out),"--title-style",style,"--profile","720x1280"],check=True)
  img=Image.open(out).convert("RGBA")
  bounds=img.getbbox();assert bounds
  glyph=img.crop(bounds)
  glyph.thumbnail((640,288),Image.Resampling.LANCZOS)
  x=(i%2)*720;y=(i//2)*360
  draw.rectangle((x,y,x+719,y+359),fill=bg)
  sheet.paste(glyph,(x+(720-glyph.width)//2,y+47+(300-glyph.height)//2),glyph)
  draw.text((x+24,y+16),style.upper()+"  ·  "+name,font=font,fill="#202b30" if style=="press" else "#e3e8ed")
sheet.save(root/"docs/images/cinematic-title-reference.png",optimize=True)
