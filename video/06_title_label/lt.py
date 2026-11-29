import numpy as np, sys, glob, os
from PIL import Image
SP=sys.argv[1]
fs=sorted(glob.glob(SP+'/test_label/*.png'))
ims=[np.asarray(Image.open(f).convert('RGB'))[:100,:400] for f in fs]
for f,i in zip(fs,ims): print(os.path.basename(f), i.max(), np.nonzero(i.max(2).max(0)>20)[0][[0,-1]] if i.max()>20 else '-', np.nonzero(i.max(2).max(1)>20)[0][[0,-1]] if i.max()>20 else '')
Image.fromarray(np.concatenate(ims,0)).save(SP+'/lt.png')
