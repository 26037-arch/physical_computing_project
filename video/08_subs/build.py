import subprocess, os
V='/home/claude/physical_computing_project/video/final/cube_robot_cfop_final.mp4'
R='/home/claude/physical_computing_project/video/final/real_demo_20261130.mp4'
B='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
# (시작, 끝, [줄들]) — 끝 = 다음 자막 시작 - 0.1
A=[(0.25,4.35,["이 로봇은 아두이노로 큐브를 섞고, 다시 맞춥니다."]),
(4.45,8.75,["풀이는 사람이 쓰는 CFOP, 네 단계로 나눠 풉니다."]),
(8.85,13.45,["이 큐브는 십자 7수부터, 모두 53수입니다."]),
(13.55,18.85,["가장 어려운 건 십자.","전부 보면 약 1억 1천만 가지입니다."]),
(18.95,32.9,["하지만 IDA*는 지금까지 쓴 수에 남은 수의 하한을 더해,","한도를 넘는 가지는 즉시 가지치기합니다."]),
(33.0,35.9,["실제로 본 건 5,797개."]),
(36.0,41.3,["스텝모터 하나로, 기울어진 컵이 큐브를 돌리고,"]),
(41.4,45.85,["후드가 위 두 층을 잡아 고정하고,"]),
(45.95,48.8,["리프터가 큐브를 넘겨 다음 면으로."]),
(48.9,55.15,["끝의 경사면은 뒤집을 때 생긴 오차가","쌓이지 않게 합니다."])]
Rs=[(0.3,4.0,["이제 실제 로봇입니다."]),
(4.2,10.6,["후드로 위 두 층을 잡은 채, 아래층을 돌리고,"]),
(10.8,17.2,["다시 큐브를 뒤집어 다른 면을 아래로 보냅니다."])]
O=[(0.3,2.35,["이것으로 소개를 마칩니다."]),(2.45,4.2,["감사합니다."])]
n=[0]
def dt(subs, off=0.0, cover=True, box=False):
    f=[]
    if cover: f.append("drawbox=x=0:y=918:w=1920:h=134:color=0x040309@1.0:t=fill")
    for a,b,lines in subs:
        ys=[975] if len(lines)==1 else [948,1004]
        for y,l in zip(ys,lines):
            n[0]+=1; p=f'/tmp/sub/t/{n[0]}.txt'; open(p,'w').write(l)
            extra=":box=1:boxcolor=0x000000@0.6:boxborderw=14" if box else ""
            f.append(f"drawtext=fontfile={B}:textfile={p}:fontsize=44:fontcolor=white:x=(w-text_w)/2:y={y}-text_h/2{extra}:enable='between(t,{a+off:.2f},{b+off:.2f})'")
    return ','.join(f)
fa=dt(A); fo=dt(O,cover=True); fr=dt(Rs,cover=False,box=True)
fc=(f"[0:v]trim=0:55.25,setpts=PTS-STARTPTS,fps=30,format=yuv420p,{fa}[va];"
    f"[0:v]trim=55.25,setpts=PTS-STARTPTS,fps=30,format=yuv420p,{fo}[vo];"
    f"[1:v]setsar=1,{fr}[vr];"
    f"anullsrc=r=48000:cl=stereo,atrim=0:55.25[sa];anullsrc=r=48000:cl=stereo,atrim=0:4.25[so];[1:a]aformat=channel_layouts=stereo,aresample=48000[ar];"
    f"[va][sa][vr][ar][vo][so]concat=n=3:v=1:a=1[v][a]")
subprocess.run(['ffmpeg','-y','-v','error','-i',V,'-i',R,'-filter_complex',fc,'-map','[v]','-map','[a]','-c:v','libx264','-crf','18','-preset','veryfast','-c:a','aac','-b:a','192k','/tmp/sub/new.mp4'],check=True)
