"""Run via node tools/motion.cjs. Requires numpy, Pillow."""
from pathlib import Path
import hashlib
import json
import numpy as np
from PIL import Image

root = Path("docs/references/082")
art = Path("src/art")
atlas = Image.new("RGBA", (1536, 192 * 21))
atlas.paste(Image.open(art / "motion.webp").crop((0,0,1536,1536)))
manifest = {}
cast = ["merchant", "knight", "archer", "maid"]
eyes = [114,119,116,120]
def box(i):
    x,y = i%8*192,i//8*192
    return (x,y,x+192,y+192)

def place(i, img, hip, ratio, baseline=184):
    """Remove transparent gutters and register the hips over a planted sole."""
    mask = img.getchannel("A").point(lambda x: 255 if x>110 else 0)
    left, top, right, bottom = mask.getbbox()
    w = round(img.width * ratio)
    scaled = img.resize((w,round(img.height*ratio)),Image.Resampling.LANCZOS)
    a = scaled.getchannel("A").point(lambda x: 0 if x<22 else x)
    scaled.putalpha(a)
    cut = a.point(lambda x: 255 if x>110 else 0).getbbox()[3]
    tile = Image.new("RGBA",(192,192))
    x,y=96-round(hip*ratio),baseline-cut
    l,t,r,b=a.getbbox()
    assert x+l>0 and x+r<192 and y+t>0 and y+b<192,(i,x+l,x+r,y+t,y+b)
    tile.paste(scaled,(x,y))
    atlas.paste(tile,box(i))
    return dict(frame=i,hip=hip,sole=bottom,sourceBox=[left,top,right,bottom],ratio=round(ratio,5),height=baseline-t-y)

def sheet(key,start,hips,eye=None,target=None,ratio=None):
    path=root/(key+".png")
    if not path.exists(): raise ValueError(key)
    src=Image.open(path)
    assert src.mode=="RGBA" and src.width==src.height and src.width%2==0
    size=src.width//2
    frames=[]
    for i,hip in enumerate(hips):
        x,y=i%2*size,i//2*size
        # The lower hood sits one pixel across the nominal divider. Cut in the empty gutter.
        if key=="hunt-gather":
            img=src.crop((x,600 if i>1 else 0,x+size,src.height if i>1 else 600))
        else:
            img=src.crop((x,y,x+size,y+size))
        # Isolate the opaque subject, including the translucent matte in merchant-parcel.
        alpha=img.getchannel("A")
        threshold=222 if key=="merchant-parcel" else 85
        alpha=alpha.point(lambda x: 0 if x<threshold else x)
        img.putalpha(alpha)
        left,top,right,bottom=alpha.getbbox()
        assert min(left,top,size-right,size-bottom)>0,(key,i,alpha.getbbox())
        assert np.mean(np.array(alpha)==0)>.4
        scale=ratio or (target+i%2)/(bottom-eye)
        data=place(start+i,img,hip,scale)
        if eye: data["eye"]=eye
        frames.append(data)
    actor,action=key.split("-")
    refs=[(root/(actor+".png")).as_posix()]
    if action=="purchase":
        refs.append((root/(actor+"-parcel.png")).as_posix())
    if action=="gather":
        refs.append("docs/references/081/carry"+str(["wood","ore","hunt"].index(actor))+".png")
    if action=="hammer":
        refs.append((root/"hammer-ref.png").as_posix())
    elif action=="idle" and actor in ("wood","ore","hunt"):
        refs.append((root/"bran.png").as_posix())
    elif actor!="deer":
        refs.append("Owner reference: Пиксельный кузнец_ цикл ходьбы.png")
    manifest[key]=dict(references=refs,source=path.as_posix(),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                       prompt=path.with_suffix(".txt").read_text("utf-8-sig").strip(),frames=frames,
                       checks="RGBA, isolated subject, four cells, hip/sole registered, no clipping")

for i,key in enumerate(cast):
    sheet(key+"-walk",64+i*4,[[320,310,318,314],[332,308,320,311],[326,310,324,315],[309,316,313,316]][i],[136,124,138,117][i],eyes[i])
    sheet(key+"-parcel",80+i*4,[[319,309,323,314],[332,316,331,314],[320,309,321,312],[314,317,312,316]][i],[133,123,136,115][i],eyes[i])

sheet("wood-gather",96,[227,258,263,275],ratio=.257)
sheet("ore-gather",100,[249,248,264,285],ratio=.267)
sheet("hunt-gather",104,[266,252,268,283],ratio=.252)
sheet("hunt-sneak",108,[307,310,313,310],ratio=.254)
sheet("deer-trot",112,[315,313,313,310],ratio=.29)
# Arrow cut from the artist's drawn-bow pose.
a=atlas.crop(box(21)).crop((99,76,156,86))
atlas.paste(a,(96-a.width//2+box(116)[0],179+box(116)[1]))
sheet("bran-hammer",42,[330,254,275,259],ratio=.248)
sheet("bran-place",117,[310,310,310,310],ratio=.208)
for i,key in enumerate(cast):
    sheet(key+"-purchase",121+i*4,[[320,298,321,304],[308]*4,[310]*4,[308]*4][i],[134,120,132,125][i],eyes[i])

# Re-register grazing fawn at the same head scale as its standing pose.
world=Image.open(art/"world.webp")
place(137,world.crop(box(18)),97,.68)
for i,key in enumerate(cast+["bran","wood","ore","hunt"]):
    # Hip and eye line fixed for the full blink. No re-scaling on eyelid closure.
    sheet(key+"-idle",[138,142,146,150,154,158,162,60][i],
          [[315]*4,[320]*4,[306]*4,[314]*4,[312]*4,[320]*4,[320]*4,[320]*4][i],
          ratio=[.266,.266,.266,.282,.209,.265,.268,.275][i])
atlas.save(art/"motion.webp",lossless=True)
# Reuse the matching furnace stone for the raised smith station.
room=Image.open(art/"forge-room.webp")
step=room.crop((85,420,254,505))
step.save(art/"step.webp",lossless=True)
# Navigation emblems are crops of approved pixels, independent of OS emoji fonts.
forge=Image.open(art/"forge-atlas.webp").convert("RGBA")
for name,source in {
    "forge":forge.crop((768,960,960,1152)),
    "trips":world.crop(box(20)),
    "workers":world.crop(box(1)).crop((32,28,158,105)),
    "bag":world.crop(box(27)),
    "shop":atlas.crop(box(24)).crop((27,31,168,113))
}.items():
    source=source.crop(source.getchannel("A").point(lambda x:255 if x>100 else 0).getbbox())
    source.thumbnail((68,64),Image.Resampling.LANCZOS)
    source.save(art/("nav-"+name+".webp"),lossless=True)
path=art/"asset-manifest.json"
info=json.loads(path.read_text(encoding="utf-8"))
info.update(version="0.8.2",motion=dict(file="motion.webp",size=atlas.size,cell=192,pivot=[96,184],
    legacy="tools/motion.cjs slots 0-59",generator="OpenAI ImageGen with individual ECHOS references",sheets=manifest))
info["textures"]=[dict(file=f.name,sha256=hashlib.sha256(f.read_bytes()).hexdigest(),
                    size=Image.open(f).size,alpha="A" in Image.open(f).mode)
                    for f in sorted(art.glob("*.webp"))]
info["in_engine_review"]="0.8.2 Chrome, Phaser Animation Lab and gameplay. See docs/ASSET_AUDIT.md"
info["derived"]={"step.webp":"forge-room (85,420)..(254,505)",
                 "navigation":"forge-atlas 29, world 20/1/27, motion 24",
                 "arrow":"motion 21 crop (99,76)..(156,86) to 116",
                 "graze":"world 18 to motion 137"}
path.write_text(json.dumps(info,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
