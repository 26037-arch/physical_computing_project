# 1분 이내 맞추기: 대사 사이 빈 구간만 영상 배속으로 줄이고(줄 길이 = 대사 + 0.5 s), TTS 는 1배속 그대로 새 시작 시각에 놓는다.
import subprocess, math
SRC='/tmp/sub/new.mp4'            # build.py 결과(자막판, 무음 + 실물 구간 원본 소리)
TTS='/tmp/t15/t/{:02d}.wav'       # 앞뒤 무음 자른 TTS 01..15
OUT='/tmp/sub/final60.mp4'
st=[0.25,4.45,8.85,13.55,18.95,33.00,36.00,41.40,45.95,48.90,55.55,59.45,66.05,72.92,75.07]
d=[3.65,3.24,4.07,4.30,7.46,2.27,4.12,2.49,2.42,3.37,2.87,4.59,2.93,1.74,1.58]
END=76.885; PAD=0.5
segs=[(0.0,0.25,1.0)]
for a,b,x in zip(st,st[1:]+[END],d):
    L=min(b-a,x+PAD); segs.append((a,b,(b-a)/L))
def atempo(f):
    out=[]
    while f>2.0: out.append('atempo=2.0'); f/=2.0
    out.append(f'atempo={f:.4f}'); return ','.join(out)
import os
os.makedirs('/tmp/sub/seg',exist_ok=True)
t=0; starts=[]; lst=[]
for i,(a,b,f) in enumerate(segs):
    if i>0: starts.append(t)
    t+=(b-a)/f
    o=f'/tmp/sub/seg/{i:02d}.mp4'
    subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{a}','-to',f'{b}','-i',SRC,'-vf',f'setpts=(PTS-STARTPTS)/{f:.4f},fps=30','-af',f'asetpts=PTS-STARTPTS,{atempo(f)},aresample=48000','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-c:a','pcm_s16le','-ar','48000','-ac','2',o.replace('.mp4','.mkv')],check=True)
    lst.append(f"file '{o.replace('.mp4','.mkv')}'")
open('/tmp/sub/seg/list.txt','w').write('\n'.join(lst))
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i','/tmp/sub/seg/list.txt','-c','copy','/tmp/sub/seg/joined.mkv'],check=True)
fc=['[0:a]volume=0.35[bg]']
inp=['-i','/tmp/sub/seg/joined.mkv']
for i,s0 in enumerate(starts):
    inp+=['-i',TTS.format(i+1)]
    fc.append(f"[{i+1}:a]aformat=channel_layouts=stereo,aresample=48000,adelay={int(s0*1000)}:all=1[t{i}]")
fc.append('[bg]'+''.join(f'[t{i}]' for i in range(15))+'amix=inputs=16:normalize=0:duration=first,alimiter=limit=0.95[a]')
subprocess.run(['ffmpeg','-y','-v','error']+inp+['-filter_complex',';'.join(fc),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',OUT],check=True)
print('total',round(t,2)); print('starts',[round(x,2) for x in starts]); print('speed',[round(f,2) for _,_,f in segs])
