import subprocess, numpy as np, sys
f=sys.argv[1]; W,H=640,360
p=subprocess.Popen(['ffmpeg','-v','error','-i',f,'-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','gray','-'],stdout=subprocess.PIPE)
prev=None;i=0;vals=[]
while True:
    b=p.stdout.read(W*H)
    if len(b)<W*H: break
    a=np.frombuffer(b,np.uint8).astype(np.int16).reshape(H,W)
    # exclude subtitle band
    a2=a[:int(H*0.86)]
    vals.append(0 if prev is None else int((np.abs(a2-prev)>6).sum()))
    prev=a2;i+=1
# print runs of near-static frames (changed px < 30) longer than 0.4s
run=None
for k,v in enumerate(vals+[10**9]):
    st=v<30
    if st and run is None: run=k
    if not st and run is not None:
        if k-run>=12: print(f"static {run/30:6.2f}-{k/30:6.2f} ({(k-run)/30:.2f}s)")
        run=None
