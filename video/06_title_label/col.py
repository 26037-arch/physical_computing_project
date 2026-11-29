import numpy as np, sys
SP=sys.argv[1]
a=np.fromfile(SP+'/strip.raw',np.uint8).reshape(-1,70,400,3).astype(float)
for i in (60,300,700,1200,1300,1500):
    f=a[i]; g=f.mean(2); m=g>np.percentile(g,99.5)
    print(i, f[m].mean(0).round(), 'bg', np.median(f.reshape(-1,3),0))
