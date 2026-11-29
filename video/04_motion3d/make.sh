#!/usr/bin/env bash
# 4단계: 3D 모션 그래픽 영상 → cube_robot_v5h_final_ending_3d.mp4 (약 63 s)
#  mv/index.html + app.js 가 three.js 로 장면 전체(제목·CFOP 풀이·IDA* 3D 나무·로봇 조립·컵/후드/리프터·경사면 슬로 모션·엔딩)를
#  시간 t 의 함수 renderAt(t) 로 그린다. render.js 가 헤드리스 Chrome 에서 프레임마다 화면을 찍는다.
#  data.js 는 v5/sim 풀이기로 seed 1 을 다시 풀어 만든 실제 값(53수, 크로스 노드 5,797개 등)이다.
#   bash make.sh [출력.mp4]
# 필요: node 18+, Chrome(C:/Program Files/Google/Chrome), ffmpeg, fontTools
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
OUT="${1:-$HERE/cube_robot_v5h_final_ending_3d.mp4}"
MV="$HERE/mv"

# 준비물 (저장소에 넣지 않은 파일)
cp "$ROOT/models/robot_v5h/assembly_web.json" "$MV/"
bash "$ROOT/video/tools/make_fonts.sh" "$MV" >/dev/null
# data.js 는 저장소에 들어 있다. 풀이기를 바꿨다면 다시 만든다:  node mv/gen_data.js

# 프레임 렌더 (세 작업으로 나눠 병렬)
cd "$MV"; rm -rf frames
node render.js --fps 30 --from 0    --to 640  --out frames --port 9501 > r1.log 2>&1 &
node render.js --fps 30 --from 640  --to 1280 --out frames --port 9502 > r2.log 2>&1 &
node render.js --fps 30 --from 1280           --out frames --port 9503 > r3.log 2>&1
wait
ls frames | wc -l

ffmpeg -v error -y -framerate 30 -i frames/f_%04d.png -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
