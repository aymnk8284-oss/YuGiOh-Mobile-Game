from PIL import Image,ImageFilter
import numpy as np,os
os.makedirs('public',exist_ok=True)
np.random.seed(5)
img=Image.open('sanctum.png').convert('RGB').resize((3840,2160),Image.Resampling.LANCZOS)
a=np.array(img,dtype='f')
y,x=np.mgrid[-320:320,-320:320]/4
r=np.hypot(x,y*1.2)
t=np.clip((80-r)/27,0,1); t=t*t*(3-2*t)
b=a[760:1400,1600:2240]
b[:]=a[np.rint(1080+y*4*(1+.27*t)).astype(int),np.rint(1920+x*4*(1+.03*t)).astype(int)]
r=np.hypot(x,y*1.23)
b+= (np.exp(-(r/14)**2)+.38*np.exp(-((r-24)/5)**2)+.13*np.exp(-(r/45)**2))[...,None]*[0,97,89]
def mix(c,v):
 global view
 view[:]+= (c-view)*np.clip(v,0,1)[...,None]
def band(d,w):return np.clip((w-abs(d))*4+.5,0,1)
def metal(light):return light[...,None]*[195,146,75]+np.maximum(light[...,None]-1,0)*[0,37,85]
for s in [-1,1]:
 view=a[1048:1112,1920+min(0,s*1144):1920+max(0,s*1144)]
 y,x=np.mgrid[-32:32,0:1144]/4
 if s<0:x=286-x
 m=(x>42)*(x<280)*(abs(x-85)>33)
 light=.79+.16*np.cos(x*.23)+np.random.normal(0,.11,x.shape)
 mix(0,band(y,2.1)*m*.72);mix(metal(light),band(y,.72)*m);mix(metal(light),band(abs(y)-2.6,.27)*m*.8)
 for pos in [143,243,275]:
  d=abs(x-pos)*.68+abs(y)
  mix(9,band(d,5.8));mix(metal(light*1.3),band(d,4.7));mix(20,band(d,3));mix(metal(light),band(d,1.6))
clean=np.asarray(img,dtype="f")[860:1380,1090:1530].copy()
def zone(cx,cy,w=67,h=66,side=False,extra=False):
 global view
 k=.00022
 ix=int(1920+4*cx/(1-k*cy));iy=int(1080+4*cy/(1-k*cy))
 view=a[iy-260:iy+260,ix-220:ix+220]
 Y,X=np.mgrid[iy-260:iy+260,ix-220:ix+220].astype('f')/4
 Y-=270;X-=480
 x=X/(1+k*Y)-cx;y=Y/(1+k*Y)-cy
 u=abs(x)-w/2+6;v=abs(y)-h/2+5
 d=np.hypot(u.clip(0),v.clip(0))+np.minimum(np.maximum(u,v),0)-5.5
 nx,ny=np.gradient(d)[1]*4,np.gradient(d)[0]*4
 lam=.54*nx+.82*ny
 grain=np.random.normal(0,1,d.shape)
 noise=np.array(Image.fromarray(np.random.rand(48,40).astype('f')).resize((440,520),Image.Resampling.BICUBIC))-.5
 d+=noise*.21+grain*.052
 rock=view.copy();lum=rock.mean(2)
 reflect=.84+.17*np.cos(x*.14+y*.08+cx)+.14*np.sin(y*.27+x*.13)+noise*.32+grain*.085+(lum-50)*.003
 mix(3, np.exp(-np.maximum(d,0)/2.3)*.52)
 mix(rock*1.05+np.maximum(-lam[...,None],0)*50,band(d-2.65,.52)*.74)
 mix(4,band(d,2.12)*.88)
 mix(metal(reflect*.86),band(d-1.65,.33))
 thick=1.32 if side else .92
 mix(metal(reflect+lam*np.clip(d/thick,-1,1)*.64),band(d,thick))
 mix(metal(reflect+0.48),band(d+.12,.23)*.86)
 deep=1.4 if side else 1
 ao=np.clip(1-np.exp(np.minimum(0,d+2.3*deep)/(3.6*deep))*.95,0,1)
 if cy>0 and abs(cx)>=170:
  patch=clean
  rock=patch[:,::-1] if cx<0 else patch
 floor=(rock*.59+[3,5,6]+grain[...,None]*2.6)*ao[...,None]
 mix(floor,np.clip((-d-thick-.2)*3,0,1))
 mix(rock*.6+np.maximum(lam[...,None],0)*[55,49,39],band(d+2.46,1.05)*.82)
 mix(0,band(d+3.65,.46)*.56)
 for sx in [-1,1]:
  for sy in [-1,1]:
   p=x*sx-w/2;q=y*sy-h/2
   deco=abs(p+1.45)+abs(q+1.45)
   mix(10,band(deco,2.44));mix(metal(reflect+.29),band(deco,1.94));mix(55,band(deco,.77))
 if extra or side:
  t=abs(x)*.48+abs(abs(y)-h/2)
  mix(10,band(t,3.6));mix(metal(reflect+.28),band(t,3));mix(24,band(t,1.82));mix(metal(reflect+.45),band(t,.95))
for s in [-1,1]:
 for row in (79,155):
  for j in range(-2,3):zone(j*85,s*row)
 zone(85*s,0,extra=True)
 for j in [-1,1]:zone(s*245,j*96,58,90,side=True)
img=Image.fromarray(a.clip(0,255).astype('uint8')).filter(ImageFilter.UnsharpMask(1.6,65,3))
img.save('public/duel-arena.png');img.resize((1280,720),Image.Resampling.LANCZOS).save('preview.jpg',quality=95)
