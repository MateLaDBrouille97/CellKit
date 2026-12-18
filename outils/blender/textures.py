import numpy as np
from PIL import Image
N=512; rng=np.random.default_rng(7)
yy,xx=np.mgrid[0:N,0:N]/N
def voronoi(n, aniso=(1,1)):
    pts=rng.random((n,2)); d1=np.full((N,N),9.0); d2=np.full((N,N),9.0)
    for ox in (-1,0,1):
        for oy in (-1,0,1):
            for p in pts:
                d=np.hypot((xx-p[0]-ox)*aniso[0],(yy-p[1]-oy)*aniso[1])
                m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); d1=np.where(m,d,d1)
    return d1,d2
def bruit(freq, amp=1.0):
    # bruit de valeur périodique
    g=rng.random((freq,freq)); fx=xx*freq; fy=yy*freq
    x0=np.floor(fx).astype(int)%freq; y0=np.floor(fy).astype(int)%freq
    x1=(x0+1)%freq; y1=(y0+1)%freq; tx=fx-np.floor(fx); ty=fy-np.floor(fy)
    tx=tx*tx*(3-2*tx); ty=ty*ty*(3-2*ty)
    a=g[y0,x0]*(1-tx)+g[y0,x1]*tx; b=g[y1,x0]*(1-tx)+g[y1,x1]*tx
    return (a*(1-ty)+b*ty)*amp
def normale(h, force, nom):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*force; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*force
    n=np.dstack([-gx,gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    Image.fromarray(((n*0.5+0.5)*255).astype(np.uint8)).save(f'tex/{nom}.jpg', quality=88)
# feuille : cellules de l'épiderme bombées + sillons + stomates
d1,d2=voronoi(90); e=np.clip((d2-d1)/0.03,0,1); h=e*e*(3-2*e)*0.8+0.2*(1-d1/(0.5*(d1+d2)))
st=rng.random((26,2))
for p in st:
    for ox in (-1,0,1):
        for oy in (-1,0,1):
            r=np.hypot(xx-p[0]-ox,(yy-p[1]-oy)*1.6); h-=0.5*np.exp(-(r/0.008)**2); h+=0.35*np.exp(-((r-0.014)/0.006)**2)
h+=bruit(8,0.25); normale(h,5,'feuille')
# tige : fibres longitudinales (axe V) + cellules allongées
d1,d2=voronoi(70,(3.5,0.6)); e=np.clip((d2-d1)/0.04,0,1); h=e*e*(3-2*e)+0.12*np.sin(xx*2*np.pi*48+bruit(6,3))+bruit(16,0.2)
normale(h,3,'tige')
# racine : stries + poils absorbants (petits reliefs allongés)
h=0.2*np.sin(xx*2*np.pi*30+bruit(5,4))+bruit(24,0.5)
for p in rng.random((140,2)):
    for ox in (-1,0,1):
        for oy in (-1,0,1):
            h+=0.9*np.exp(-(((xx-p[0]-ox)/0.004)**2+((yy-p[1]-oy)/0.03)**2))
normale(h,6,'racine')
# pétale : cellules coniques (papilles) en dôme
d1,d2=voronoi(200); h=np.exp(-(d1/0.034)**2)+bruit(10,0.1); normale(h,4,'petale')
print('ok')
