import subprocess, numpy as np
def frame(f,t):
    b=subprocess.run(['ffmpeg','-v','error','-ss',str(t),'-i',f,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(b,np.uint8).reshape(1080,1920,3)
for f,t in [('cube_robot_v5h_final_ending_3d.mp4',3.0),('cube_robot_v5h_final_ending.mp4',25.0),('cube_robot_v5h_final_ending.mp4',7.0),('cube_robot_v5h_final_ending_3d.mp4',53.0)]:
    a=frame(f,t); g=a.mean(2); band=g[880:1080]
    ys,xs=np.nonzero(band>150); print(f,t,'text y',ys.min()+880,ys.max()+880,'x',xs.min(),xs.max())
    rows=(band>150).sum(1); print('  rows with text:', [i+880 for i in np.nonzero(rows)[0]][::4])
    print('  bg sample', a[1060,100], a[960,60], a[1000,1880])
