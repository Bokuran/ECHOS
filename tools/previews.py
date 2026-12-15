"""Make QA contact sheets and animated GIFs from the actual Phaser clip registry."""
import json
from pathlib import Path
import subprocess
import sys
from PIL import Image,ImageDraw,ImageOps

out=Path(sys.argv[1] if len(sys.argv)>1 else 'screenshots/previews')
out.mkdir(parents=True,exist_ok=True)
code="""import {clips,atlasKey,avatarScale} from './src/clips.ts'
import {grip} from './src/forge-art-layout.ts'
console.log(JSON.stringify(Object.fromEntries(Object.entries(clips).map(([id,actions])=>
 [id,Object.fromEntries(Object.entries(actions).map(([action,frames])=>[action,frames.map(f=>[
 atlasKey(id,f),f,avatarScale(id),id==='bran'&&['place','carry'].includes(action)?grip(f):null
 ])]))]))))"""
registry=json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',code]))
art=Path('src/art')
atlases={k:Image.open(art/(k.replace('echos-','')+'.webp')).convert('RGBA') for k in ['motion','world','echos-forge-atlas']}
def crop(tex,n):
    atlas=atlases[tex]
    x,y=n%(atlas.width//192)*192,n//(atlas.width//192)*192
    return atlas.crop((x,y,x+192,y+192))
def frame(data):
    tex,n,s,grip=data
    forge=tex=='echos-forge-atlas'
    a=crop(tex,n)
    # Tongs source is left-facing.
    if forge and 5<=n<=8:a=ImageOps.mirror(a)
    w=round(192*s)
    o=Image.new("RGBA",(192,174))
    o.alpha_composite(a.resize((w,w),Image.Resampling.NEAREST),(96-w//2,154-round((172 if forge else 184)*s)))
    if grip:
        o.alpha_composite(crop('echos-forge-atlas',21).resize((96,96)),(48+grip[0],106+grip[1]))
    return o
def gif(name,frames,times):
    frames[0].save(out/(name+'.gif'),save_all=True,append_images=frames[1:],loop=0,duration=times,disposal=2)
allrows=[]
for id,actions in registry.items():
    montage=Image.new('RGB',(890,174*len(actions)),'#30211f')
    seq=[];dur=[]
    for row,(action,frames) in enumerate(actions.items()):
        y=row*174
        g=ImageDraw.Draw(montage)
        g.text((8,y+65),id,fill='#ffdc8a',font_size=17)
        g.text((8,y+86),action,fill='white',font_size=16)
        loop=[]
        for i,data in enumerate(frames):
            a=frame(data)
            x=118+192*i
            g.line((x,y+154,x+191,y+154),'#a97751')
            g.line((x+96,y+145,x+96,y+160),'#fde2b3')
            montage.paste(a,(x,y),a)
            g.text((x+9,y+8),str(data[1]),fill='#cfab83')
            tile=Image.new('RGB',(192,192),'#614639')
            tile.paste(a,(0,0),a)
            ImageDraw.Draw(tile).text((9,169),id+' / '+action,fill='#ffdfa2',font_size=14)
            loop.append(tile)
        times=([1100,70,100,380] if action=='idle' and len(loop)==4 else [130 if action in ('walk','parcel','carry','sneak') else 235]*len(loop))
        gif(id+'-'+action,loop,times)
        for _ in range(2 if action in ('walk','parcel','carry','sneak','work','hammer') else 1):
            seq.extend(loop);dur.extend(times)
        allrows.append(montage.crop((0,y,890,y+174)))
    montage.save(out/(id+'.png'))
    gif(id,seq,dur)
for part in range(0,len(allrows),14):
    group=allrows[part:part+14]
    o=Image.new('RGB',(1110,109*7),'#30211f')
    for j,row in enumerate(group):
        o.paste(row.resize((555,109)),(j//7*555,j%7*109))
    o.save(out/('review-%d.png'%(part//14)))
print('Rendered',len(registry),'subjects /',len(allrows),'clips')
