from PIL import Image,ImageFilter,ImageEnhance,ImageDraw
import numpy as np, os,random
os.makedirs('public',exist_ok=True)
random.seed(22)
S=4
size=(3840,2160)
base=Image.open('grove.png').convert('RGB').resize(size,Image.Resampling.LANCZOS)
base=ImageEnhance.Color(base).enhance(1.12)
base=ImageEnhance.Sharpness(base).enhance(1.45)
tile=Image.open('tile.png').convert('RGB').resize((800,800)).crop((6,6,794,794))
well=Image.open('well.png').convert('RGB').resize((1120,1120)).crop((139,139,981,981))
mask=Image.eval(well.convert('L'),lambda i:min(255,i*8))
ImageDraw.Draw(mask).ellipse((75,75,767,767),255)
well.putalpha(mask)
sh=Image.new('L',size);top=Image.new('RGBA',size)
def place(p,x,y,w,h,angle=0,z=3):
 p=p.convert('RGBA').resize((round(w*S),round(h*S)),Image.Resampling.LANCZOS)
 if angle:p=p.rotate(angle,Image.Resampling.BICUBIC,expand=True)
 l=int((480+x)*S-p.width/2);t=int((270+y)*S-p.height/2)
 a=p.getchannel('A');sh.paste(205,(l-z*3,t+z*4),a)
 side=ImageEnhance.Brightness(p).enhance(.52)
 for j in range(z*3,0,-2):top.paste(side,(l,t+j),a)
 top.paste(p,(l,t),a)
def slab(x,y,w,h,octagon=False,light=1):
 p=tile.transpose(4).convert('RGBA')
 a=Image.new('L',p.size);d=ImageDraw.Draw(a)
 if octagon:d.polygon([(0,230),(230,0),(558,0),(787,230),(787,558),(558,787),(230,787),(0,558)],255)
 else:d.rounded_rectangle((0,0,787,787),20,255)
 p.putalpha(a)
 p=ImageEnhance.Brightness(p).enhance(light*random.uniform(1.02,1.13))
 place(p,x,y,w,h,random.uniform(-1,1),2)
for s in [-1,1]:
 k=1+s*.055
 for j in range(-2,3):
  slab(j*78*k,9+s*80,75*k,68*k,False,.96 if abs(j)==2 else 1)
  slab(j*78*k,9+s*147,65*k,48*k,True,.88)
 slab(-s*232*k,9+s*80,58*k,56*k,True,.88)
 place(well,s*231*k,9+s*76,56*k,51*k,z=5)
 place(well,s*225*k,9+s*137,60*k,56*k,z=5)
 slab(s*78,9,75,73)
 for direction in [-1,1]:
  p=tile.crop((120,120,668,668)).resize((500,500))
  backing=tile.resize((500,690));backing.paste(p,(0,95))
  place(backing,direction*299*k,6+s*189,65*k,82*k,16*direction*s,7)
for j in range(-5,6):
 p=tile.crop((180,85,608,133))
 place(p,j*56,9,56,7,0,1)
shadow=Image.fromarray((np.asarray(sh.filter(ImageFilter.GaussianBlur(8)))*.62+np.asarray(sh.filter(ImageFilter.GaussianBlur(24)))*.38).astype('uint8'))
base=Image.composite(Image.new('RGB',size,(23,16,4)),base,shadow)
shade=np.asarray(base.filter(ImageFilter.GaussianBlur(26)).convert('L').resize((960,540)),dtype='f')
shade=Image.fromarray(np.clip(254-(135-shade)*.82,158,255).astype('uint8')).resize(size)
alpha=top.getchannel('A');top=Image.composite(top,Image.new('RGBA',size,(0,0,0,0)),shade);top.putalpha(alpha)
base.save('public/forest.webp',quality=94);top.save('public/stones.webp',quality=96)
base.paste(top,(0,0),alpha);base.resize((1280,720),Image.Resampling.LANCZOS).save('view.jpg',quality=96);base.save('public/duel-arena.png')
