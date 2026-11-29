import numpy as np, sys
from PIL import Image
SP=sys.argv[1]
a=np.fromfile(SP+'/strip.raw',np.uint8).reshape(-1,70,400,3)
for name,rng in [('t1',range(130,166,2)),('t2',range(398,434,2))]:
    rows=[np.clip(a[i].astype(int)*3,0,255).astype(np.uint8) for i in rng]
    im=np.concatenate(rows,0); Image.fromarray(im).save(f'{SP}/{name}.png')
    print(name,[ (i,int(a[i].astype(float).mean())) for i in rng])
