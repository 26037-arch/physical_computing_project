# 월요일 절차 — 실물 클립 넣고 다시 렌더 (마감 11/30 18:00)

지금 영상의 '실제 풀이' 장면은 3D 대체 화면(V5H 로봇 모델 안 시드 1 풀이, "simulation")이고 무음이다.

## 역할

| 누가 | 할 일 |
|---|---|
| **사용자** | 풀이 전 과정을 **통으로 한 번** 찍어 **업로드만** 한다 (+ 원하면 사진, TTS 음성 `01`~`10`). |
| **Claude (이 원격 환경)** | 아래 1~5 단계 전부: 복사·변환, 구간 잡기, 세로/회전 확인 스틸, 렌더, 확인, 커밋. |

## 1. 업로드 파일을 public/clips 로 복사 (Claude)

업로드는 `/mnt/user-data/uploads/` 에 들어온다. 이름 앞에 해시가 붙을 수 있으니 먼저 목록을 본다.

```bash
ls -lt /mnt/user-data/uploads/ | head -20
cd /home/claude/physical_computing_project/v5/video
# 폰 영상(.mov/.mp4, HEVC 포함)을 H.264 mp4 로 변환하며 복사. 소리는 뺀다.
ffmpeg -y -i "/mnt/user-data/uploads/<풀이 영상>" -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -an public/clips/solve.mp4
# TTS 가 왔으면 (mp3 또는 wav, 줄 번호 01~10)
cp "/mnt/user-data/uploads/<…01.mp3>" public/tts/01.mp3   # … 10 까지
```

- 파일이 없으면 3D 대체 화면(V5H 로봇 모델 안에서 시드 1 풀이, "simulation")이 들어간다.
- 클립·TTS 원본은 `.gitignore` 로 커밋되지 않는다(최종 mp4 만 커밋).
- 길이·해상도·회전: `ffprobe -v error -show_entries stream=width,height:stream_side_data=rotation:format=duration -of default=nw=1 public/clips/solve.mp4`

## 2. 구간 잡기 — `v5/video/clips.json` (Claude)

통 영상 하나에서 초 단위 `[시작, 끝]` 4구간을 잡는다.

```json
"solve": {
  "file": "clips/solve.mp4",
  "start":     [3.0, 5.0],
  "timelapse": [5.0, 250.0],
  "flip":      [61.2, 64.2],
  "end":       [251.0, 254.0]
}
```

| 구간 | 무엇 | 장면 안 자리 |
|---|---|---|
| start | 장착된 섞인 큐브, `V` 직후 첫 동작 (실시간 ~2 s) | 07 줄 앞 60% |
| timelapse | 풀이 첫 동작 ~ 마지막 동작 (배속 자동, 화면 구석 `×N`) | 07 끝 ~ 08 앞, 08 뒤 ~ 09 앞 |
| flip | 뒤집기 1회 (리프터 올라감 → 큐브 넘어감 → 제자리) 앞뒤 0.3 s 여유 | 08 줄 뒷부분(약 3.5 s). 짧으면 슬로모션(최소 1/8) |
| end | LCD `SOLVED!` + 완성 큐브 (~3 s) | 09 줄 뒤 ~ 장면 끝 |

- flip 이 timelapse 안에 있으면 타임랩스가 flip 앞·뒤로 나뉘어 ① → ② 앞 → ③ → ② 뒤 → ④ 순서가 된다. 구간 사이는 6프레임 디졸브.
- 구간 찾기:
  - LCD 가 바뀌는 시점(장면 변화)으로 대략 위치: `ffmpeg -i public/clips/solve.mp4 -vf "select='gt(scene,0.08)',showinfo" -f null - 2>&1 | grep -o "pts_time:[0-9.]*" | head -50`
  - 뒤집기 시점 확인용 스틸 (1 s 간격 썸네일 묶음): `ffmpeg -i public/clips/solve.mp4 -vf "fps=1,scale=320:-1,tile=8x8" -frames:v 4 /tmp/contact_%02d.png` → 열어 보고 리프터가 올라간 칸 번호(= 초)를 찾는다. 그 근처를 `-vf fps=10` 으로 다시 뽑아 0.1 s 단위로 잡는다.
  - `SOLVED!` 는 시리얼 모니터의 `SOLVED ok=1` 줄이 찍힌 시각과 같다.
- `cropX: [왼쪽, 오른쪽]`(원본 가로 비율 0~1 중 남길 범위), `rotate`(0/90/180/270, 폰 회전 정보가 틀렸을 때만).

## 3. 세로/회전 확인 스틸 (Claude, 약 40 s)

```bash
node scripts/timing.mjs && node scripts/stills.mjs solve
```

`stills/solve_1-start.png`, `solve_2-timelapse.png`, `solve_3-flip-lift.png`, `solve_3-flip-fall.png`, `solve_4-solved.png` 를 직접 연다.
- 옆으로 누웠거나 거꾸로면 → `rotate`.
- 로봇이 작거나 치우쳤으면 → `cropX`.
- flip 스틸에 리프터가 올라간 모습이 없으면 → `flip` 구간을 다시 잡는다.
- "simulation" 이 보이면 파일 이름·경로가 틀린 것.

## 4. 렌더 (Claude, 명령 하나)

```bash
cd /home/claude/physical_computing_project/v5/video
npm run render
```

- 결과: `submission/1반_6팀_1103김재혁_1105나준우_영상.mp4` (1920×1080, 30 fps, H.264 yuv420p, TTS 가 있으면 AAC).
- 렌더 시간 실측(이 환경, 약 57 s 영상): **약 3분 10초**(장면별 12~48 s). 실물 클립이 있으면 그 장면이 10 s 정도 더 걸린다.
- TTS 처리는 자동:
  - 각 파일 앞뒤 무음(-45 dB 이하)을 잘라 `out/tts/NN.wav` 로 쓰고 그 길이로 타이밍을 잡는다(원본은 그대로).
  - 그래도 60 s 를 넘으면 TTS 를 atempo 로 **최대 1.08배**까지 빠르게 하고 그 배수를 출력한다.
  - 1.08배로도 넘으면 렌더를 시작하지 않고 종료코드 1. **기존 제출 mp4 는 바뀌지 않는다**(최종 길이 검사도 제출 파일 교체 전에 한다). → 사용자에게 TTS 를 더 빠르게 다시 만들어 달라고 요청.
- `npm run check` 도 60 s 초과·대본/데이터 불일치를 잡는다.
- 클립 하나만 바꿨고 TTS 는 그대로면 그 장면만: `node scripts/timing.mjs && node scripts/render.mjs solve` (나머지는 `out/scenes/` 재사용). TTS 를 넣거나 바꿨으면 장면 길이가 바뀌므로 반드시 전체 `npm run render`.
- `node_modules` 가 없으면 먼저 `npm ci`. 브라우저는 `/usr/bin/google-chrome`(바꾸려면 `REMOTION_BROWSER=...`).

## 5. 확인·커밋 (Claude)

```bash
ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate:format=duration -of default=nw=1 ../../submission/1반_6팀_1103김재혁_1105나준우_영상.mp4
```
- 1920×1080, 30 fps, 길이 ≤ 60 s, TTS 가 있으면 audio 스트림이 있는지 본다.
- 클립 장면 프레임 몇 장을 `ffmpeg -ss <초> -i ... -frames:v 1` 로 뽑아 직접 본다.
- 커밋: 최종 mp4 + `clips.json` + 바뀐 `stills/*.png`.

## 촬영 가이드 (사용자, 월요일 16~17시) — 통으로 한 번

- **가로** 1920×1080 이상, 30 또는 60 fps. **삼각대 고정**, 로봇 **정면에서 약간 위 45°** (컵·후드·리프터와 LCD 가 다 보이게).
- 큐브는 **흰색 아래 · 초록 앞**. 배경 정리, 조명은 위에서 고르게.
- 순서 (시리얼 모니터, 115200):
  1. `L` → 후드가 뒤로 젖혀짐 → 큐브를 넣고 → `L` (장착)
  2. **녹화 시작**
  3. `S 1` (시드 1 섞기 — 영상 앞 장면들과 같은 큐브) → 섞기가 끝나면
  4. `V` (풀기) → `SOLVED!` 가 뜨고 **3초 더** 찍은 뒤 녹화 끝
- 4~5분짜리 한 파일이면 된다. 중간에 끊지 않는다. 업로드 → Claude 가 1~5 단계를 해서 약 10분 안에 끝난다.
- 시리얼 창이 화면에 같이 보이면 좋다(명령이 실제로 나가는 근거).
