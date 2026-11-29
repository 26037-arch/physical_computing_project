import numpy as np, sys
SP=sys.argv[1]
a=np.fromfile(SP+'/strip.raw',np.uint8).reshape(-1,70,400,3).astype(np.float32)
g=a.mean(3)
N=len(g); print('N',N)
bg=np.median(g.reshape(N,-1),1)
sig=np.clip(g-bg[:,None,None]-12,0,None)
tot=sig.sum((1,2))
# column extents of bright pixels
for i in range(0,N,6):
    m=sig[i]>10
    xs=np.nonzero(m.any(0))[0]; ys=np.nonzero(m.any(1))[0]
    print(i, f'{i/30:5.2f}', int(bg[i]), int(tot[i]), (xs.min()+30, xs.max()+30, ys.min()+25, ys.max()+25) if len(xs) else None)
