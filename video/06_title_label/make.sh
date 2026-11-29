#!/usr/bin/env bash
# 6단계(최종): 합친 영상의 제목과 왼쪽 위 구간 표시를 고친다 → cube_robot_cfop_final.mp4 (59.5 s)
#  - 0~132 프레임: 제목 '큐브 풀이 로봇 V5H' → 'CFOP 큐브 풀이 로봇'
#    (새 제목 페이지 화면 - 옛 제목 페이지 화면) 차이만 원래 영상에 더해, 날아 들어오는 효과·페이드를 그대로 둔다
#  - 모든 프레임: 'V5H / 0x ...' 표시를 지우고 '0x ...' 를 32 px(기존 22 px)로 다시 그린다
#    3D 구간은 페이지가 그린 표시(해독 효과 포함), 2D 구간은 원래 표시 밝기로 투명도를 맞춘다
#   bash make.sh <cube_robot_v5h_final_combined.mp4> [출력.mp4]
# 보조 스크립트: an.py(표시 밝기·위치 분석), tile.py, col.py, intr.py, cmp.py, lt.py (확인용)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
PY="$ROOT/.venv-cad/Scripts/python.exe"; [ -x "$PY" ] || PY=python
SRC="${1:?합친 영상}"; OUT="${2:-cube_robot_cfop_final.mp4}"
T="$(mktemp -d)"; SP="$(cygpath -m "$T" 2>/dev/null || echo "$T")"   # Windows 경로로 (node·python 이 읽도록)
MV="$ROOT/video/04_motion3d/mv"

# 3D 페이지 준비 (4단계와 같은 준비물)
cp "$ROOT/models/robot_v5h/assembly_web.json" "$MV/"
bash "$ROOT/video/tools/make_fonts.sh" "$MV" >/dev/null
# 옛 제목 페이지 사본
cp -r "$MV" "$SP/mv_old"; rm -rf "$SP/mv_old/frames"
sed -i "s/const TITLE = 'CFOP 큐브 풀이 로봇';/const TITLE = '큐브 풀이 로봇 V5H';/" "$SP/mv_old/app.js"

# 왼쪽 위 표시 띠 (2D 구간 투명도 계산용)
ffmpeg -v error -y -i "$SRC" -vf "crop=400:70:30:25" -f rawvideo -pix_fmt rgb24 "$SP/strip.raw"

# 제목 프레임(새/옛)과 구간 표시 그림 (jobs_*.json: 프레임 이름 ↔ 페이지 시각)
( cd "$MV" && node cap.js --mode full  --jobs jobs_f1.json --out "$SP/full" --port 9611 \
          && node cap.js --mode full  --jobs jobs_f2.json --out "$SP/full" --port 9622 \
          && node cap.js --mode label --jobs jobs_l.json  --out "$SP/lab"  --port 9633 \
          && node cap.js --mode label --jobs jobs_t.json  --out "$SP/lab"  --port 9644 )
( cd "$SP/mv_old" && node cap.js --mode full --jobs "$MV/jobs_f1.json" --out "$SP/full_old" --port 9655 \
                  && node cap.js --mode full --jobs "$MV/jobs_f2.json" --out "$SP/full_old" --port 9666 )

"$PY" "$HERE/edit.py" "$SP" "$SRC" "$OUT"
ffprobe -v error -show_entries format=duration:stream=nb_frames -of compact "$OUT"
rm -rf "$SP"
