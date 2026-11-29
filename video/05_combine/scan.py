import subprocess, numpy as np, sys
f=sys.argv[1]; W,H=480,270
p=subprocess.Popen(['ffmpeg','-v','error','-i',f,'-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','gray','-'],stdout=subprocess.PIPE)
prev=None;i=0;prevsub=None
while True:
    b=p.stdout.read(W*H)
    if len(b)<W*H: break
    a=np.frombuffer(b,np.uint8).astype(np.int16).reshape(H,W)
    sub=a[int(H*0.90):int(H*0.995), :]
    if prev is not None:
        d=np.abs(a-prev).mean(); ds=np.abs(sub-prevsub).mean()
        if d>3 or ds>2: print(f"{i/30:6.2f} full={d:5.1f} sub={ds:5.1f} submax={sub.max()}")
    prev=a;prevsub=sub;i+=1
