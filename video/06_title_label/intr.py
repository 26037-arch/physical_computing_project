import numpy as np, sys
from PIL import Image
SP=sys.argv[1]
a=np.fromfile(SP+'/strip.raw',np.uint8).reshape(-1,70,400,3)
g=a.astype(float).mean(3)
# frames where bright pixels exist outside x in [34,260] (strip coords) i.e. intrusions
out=[]
for i in range(len(a)):
    m=g[i]>g[i].mean()+25
    m[:, 30:232]=False
    if m.sum()>3: out.append(i)
print(len(out), out[:80])
rows=[np.clip(a[i].astype(int)*2,0,255).astype(np.uint8) for i in out[:12]]
if rows: Image.fromarray(np.concatenate(rows,0)).save(SP+'/intr.png')
