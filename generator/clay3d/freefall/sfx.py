import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
m,sr=sf.read('mix.wav'); n=int(39.75*sr); m=np.pad(m,((0,max(0,n-len(m))),(0,0)))[:n]; r=np.random.default_rng(3); fx=np.zeros(n)
def put(x,t,g):
    i=int(t*sr); x=x[:n-i]; fx[i:i+len(x)]+=x*g
def whoosh(d,lo,hi,up=.5):
    k=int(d*sr); x=r.standard_normal(k); out=np.zeros(k); B=24
    for b in range(B):
        c=lo*(hi/lo)**(b/(B-1)); y=sosfilt(butter(2,[c*.8,c*1.25],'band',fs=sr,output='sos'),x); u=np.linspace(0,1,k); pos=np.where(u<up,u/up,1-(u-up)/(1-up)); out+=y*np.exp(-((pos-b/(B-1))/.16)**2)
    u=np.linspace(0,1,k); return out/np.abs(out).max()*np.sin(np.pi*u)**.8
def pop(f=420,d=.09):
    t=np.arange(int(d*sr))/sr; return np.sin(2*np.pi*(f*t+f*2.2*t*t))*np.exp(-t*38)
def boing(d=.9):
    t=np.arange(int(d*sr))/sr; return np.sin(2*np.pi*95*t+7*np.sin(2*np.pi*8.5*t)*np.exp(-t*3))*np.exp(-t*4.5)
def tick(): t=np.arange(int(.03*sr))/sr; return np.sin(2*np.pi*2400*t)*np.exp(-t*220)
def slow(d):  # tape slow-down
    t=np.arange(int(d*sr))/sr; f=300*np.exp(-t*2.3)+45; return np.sin(2*np.pi*np.cumsum(f)/sr)*np.minimum(1,t*30)*np.exp(-t*1.6)
put(pop(200,.12),.85,.5); put(whoosh(2.6,250,2200,.75),.85,.32); put(slow(1.3),3.3,.3)
put(pop(300),4.77+1.1,.3); put(whoosh(.55,300,1500),4.77+1.2,.25); put(slow(1.6),4.77+1.65,.32)
put(whoosh(2.5,250,1800,.85),9.9+.5,.32); put(boing(),9.9+2.95,.5); put(pop(500),9.9+1.15,.25)
for i in range(3): put(whoosh(3.2,300,900),13.75,.10)
put(slow(1.2),17.1+.1,.28); [put(pop(f),17.1+2.5+i*.08,.22) for i,f in enumerate((500,700))]
put(whoosh(.4,400,2500),20.55,.2); put(pop(380),22.1,.3)
put(whoosh(.9,300,1300),23.88+.3,.16); put(whoosh(1.4,250,1700,.8),23.88+1.4,.22); [put(pop(f),23.88+t,.25) for f,t in ((420,1.1),(560,2.15),(420,2.6))]
[put(tick(),29.03+.1+i*.25,.22) for i in range(7)]; put(pop(260,.12),30.8,.4); [put(pop(380+i*28,.07),29.03+1.95+.85+i*.16,.22) for i in range(8)]
[put(pop(340+i*18,.06),33.05+.15+i*.035,.12) for i in range(20)]
put(boing(.7)*.7,35.4,.3); put(pop(560),35.95,.28); put(pop(300,.12),37.5,.3); [put(pop(f,.4),37.8+i*.12,.16) for i,f in enumerate((523,659,784))]
o=m+fx[:,None]*.42; o*=.92/np.abs(o).max(); o[-int(.6*sr):]*=np.linspace(1,0,int(.6*sr))[:,None]; sf.write('mix2.wav',o,sr); print(len(o)/sr, 20*np.log10(np.sqrt((fx**2).mean())*.42/np.sqrt((m**2).mean())))
