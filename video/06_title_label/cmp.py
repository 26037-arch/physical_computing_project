import numpy as np, sys
from PIL import Image
SP=sys.argv[1]
a=np.asarray(Image.open(SP+'/orig_0090.png').convert('RGB')).astype(int)
b=np.asarray(Image.open(SP+'/test_full/f0090.png').convert('RGB')).astype(int)
d=np.abs(a-b).mean(2)
for name,(y0,y1,x0,x1) in {'cube':(200,850,1150,1850),'title':(330,480,140,1150),'s1':(490,620,140,1150),'all_above_880':(100,880,0,1920)}.items():
    print(name, d[y0:y1,x0:x1].mean().round(2), np.percentile(d[y0:y1,x0:x1],99).round(1))
Image.fromarray(np.clip(d*4,0,255).astype(np.uint8)).save(SP+'/diff90.png')
