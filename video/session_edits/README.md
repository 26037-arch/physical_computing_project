# Codex 세션에서 복원한 영상 코드

2026년 11월 27일에 이 저장소에서 진행한 영상 편집 세션 두 개에서 복원했다. 14:27 세션은 휴대폰 영상의 자막과 기구 모션을 수정한 뒤 엔딩을 세 차례 편집했다. 15:14 세션은 합본의 한글 표기 일부를 영어와 숫자로 바꿨다.

| 폴더 | 작업 | 입력 영상 |
|---|---|---|
| [`edit/`](edit) | CFOP 표기, 컵 자막, 로봇 3D 모션 편집 | `KakaoTalk_20261127_094259285_h264.mp4` |
| [`ending/`](ending) | 시드 1 섞기·풀이를 보여주는 3D 엔딩 | `KakaoTalk_20261127_094259285_edited.mp4` |
| [`five/`](five) | 마지막 두 번의 뒤집기와 마지막 한 수를 보여주는 엔딩 | `KakaoTalk_20261127_094259285_final.mp4` |
| [`outro/`](outro) | 앞 단계 엔딩의 배속과 자막 수정 | `KakaoTalk_20261127_094259285_last5.mp4` |
| [`subtitles/`](subtitles) | 합본의 영문·숫자 자막 교체 | `cube_robot_v5h_final.mp4` |

입력 영상은 당시 파일 이름이다. 휴대폰 원본과 `cube_robot_v5h_final.mp4`는 현재 저장소에 없다. 자막 위치와 합성 시각은 해당 입력의 1920×1080, 30 fps 프레임을 기준으로 한다.

## 실행 환경

저장소 루트에서 PowerShell로 실행한다. Node.js, Chrome 또는 Chrome Headless Shell, FFmpeg, NumPy와 Pillow가 설치된 Python, `C:/Windows/Fonts/NotoSansKR-VF.ttf`가 필요하다. Chrome 실행 파일 경로는 `$env:VIDEO_CHROME`으로 지정할 수 있다.

3D 렌더러는 `video/session_edits/three/`의 `three.module.js`, `three.core.js`를 읽는다. 세션에서 사용한 버전은 three.js 0.187.0이다. 이 작업 공간에서는 로컬에 남아 있던 배포 파일에서 꺼냈다. 같은 버전의 패키지를 사용할 경우 `build/`에 있는 두 파일을 해당 폴더에 복사한다.

외부 영상 없이 3D 프레임 하나를 렌더링할 수 있다. `all`을 전달하면 `edit/`은 합성용 PNG 시퀀스, `ending/`과 `five/`는 `demo.mp4`를 생성한다.

```powershell
node video/session_edits/edit/render.cjs 1180
node video/session_edits/ending/render.cjs 11
node video/session_edits/five/render.cjs 14
```

## 당시 편집 순서

아래 명령은 입력 영상과 당시의 자막 타이밍을 사용한다. FFmpeg는 새 영상 파일을 만들며 출력 파일이 이미 있으면 중단한다.

```powershell
$work = 'video/session_edits'
$inputVideo = 'KakaoTalk_20261127_094259285_h264.mp4'
$python = '.venv-cad/Scripts/python.exe'

# CFOP 자막과 기구 모션 합성
ffmpeg -n -ss 9 -i $inputVideo -frames:v 1 "$work/edit/sub9.png"
ffmpeg -n -i $inputVideo -vf 'crop=1920:90:0:970,scale=480:22,format=gray' -f rawvideo "$work/edit/sub.raw"
& $python "$work/edit/subtitles.py"
node "$work/edit/render.cjs" all
ffmpeg -n -i $inputVideo -framerate 30 -start_number 152 -i "$work/edit/cfop/f%d.png" -framerate 30 -start_number 1149 -i "$work/edit/motion/f%d.png" -framerate 30 -start_number 1149 -i "$work/edit/cup/f%d.png" -/filter_complex "$work/edit/compose.ffgraph" -map '[out]' -map '0:a?' -c:v libx264 -preset medium -crf 15 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a copy -movflags +faststart KakaoTalk_20261127_094259285_edited.mp4

# 54.1초까지의 영상을 각 3D 엔딩과 이어 붙이기
node "$work/ending/render.cjs" all
ffmpeg -n -i KakaoTalk_20261127_094259285_edited.mp4 -map 0:v -an -frames:v 1623 -c:v copy "$work/ending/lead.mp4"
ffmpeg -n -f concat -safe 0 -i "$work/ending/concat.txt" -map 0:v:0 -c:v copy -movflags +faststart -video_track_timescale 15360 KakaoTalk_20261127_094259285_final.mp4

node "$work/five/render.cjs" all
ffmpeg -n -i KakaoTalk_20261127_094259285_final.mp4 -map 0:v -an -frames:v 1623 -c:v copy "$work/five/lead.mp4"
ffmpeg -n -f concat -safe 0 -i "$work/five/concat.txt" -map 0:v:0 -c:v copy -movflags +faststart -video_track_timescale 15360 KakaoTalk_20261127_094259285_last5.mp4

# 마지막 5초 배속과 자막 편집
& $python "$work/outro/captions.py"
ffmpeg -n -i KakaoTalk_20261127_094259285_last5.mp4 -map 0:v -an -frames:v 1623 -c:v copy "$work/outro/lead.mp4"
ffmpeg -n -ss 54.1 -i KakaoTalk_20261127_094259285_last5.mp4 -framerate 30 -i "$work/outro/caption_frames/f%03d.png" -/filter_complex "$work/outro/ending.ffgraph" -map '[out]' -c:v libx264 -preset medium -crf 15 -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -video_track_timescale 15360 -movflags +faststart "$work/outro/ending.mp4"
ffmpeg -n -f concat -safe 0 -i "$work/outro/concat.txt" -map 0:v:0 -c:v copy -movflags +faststart -video_track_timescale 15360 KakaoTalk_20261127_094259285_last5_polished.mp4

# 별도로 제작한 합본의 영어·숫자 자막 편집
ffmpeg -n -i cube_robot_v5h_final.mp4 -vf 'crop=1920:170:0:910,format=gray' -an -f rawvideo "$work/subtitles/.caption_gray.bin"
& $python "$work/subtitles/edit.py"
```
