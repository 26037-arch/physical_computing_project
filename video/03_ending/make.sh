#!/usr/bin/env bash
# 3단계: 자막 수정 + 새 엔딩 → cube_robot_v5h_final_ending.mp4 (59.87 s)
#  - 14 s / 20 s / 34 s 자막을 고친 문구로 다시 쓴다 (subs.txt: 배경색 상자로 덮고 drawtext)
#  - 54.0 s 부터 0.5 s 교차 페이드로 render/ 의 3D 엔딩(마지막 컵 회전 + 카메라 회전 + GitHub·이름·제목)으로 넘어간다
#  - 마무리 자막 t1.txt(54.45~56.6 s), t2.txt(56.8 s~끝)
# 입력 영상 cube_robot_v5h_final_subtitles_fixed.mp4 는 이 저장소 밖에서 만든 영상이다.
#   bash make.sh <cube_robot_v5h_final_subtitles_fixed.mp4> <출력.mp4>
# 필요: ffmpeg, node, Chrome(C:/Program Files/Google/Chrome), fontTools
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
SRC="${1:?원본 영상}"; OUT="${2:-cube_robot_v5h_final_ending.mp4}"
SRC="$(cd "$(dirname "$SRC")" && pwd)/$(basename "$SRC")"; OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"

# 렌더 페이지 준비물 (저장소에 넣지 않은 파일)
cp "$ROOT/models/robot_v5h/assembly_web.json" "$HERE/render/"
bash "$ROOT/video/tools/make_fonts.sh" "$HERE/render" >/dev/null
cp "$HERE/render/NotoKR600.ttf" "$HERE/"
cp /c/Windows/Fonts/consola.ttf "$HERE/render/"      # Microsoft 글꼴이라 저장소에 넣지 않는다

# 엔딩 5.867 s 를 30 fps 로 렌더 (render/frames/f_0000.png ...)
( cd "$HERE/render" && rm -rf frames && node render.js --fps 30 --out frames )

# 합성: final2.txt 안의 textfile=*.txt, fontfile=NotoKR600.ttf 는 이 폴더 기준 상대 경로다
cd "$HERE"
ffmpeg -v error -y -i "$SRC" -framerate 30 -i render/frames/f_%04d.png -/filter_complex final2.txt \
  -map "[v]" -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration:stream=nb_frames -of compact "$OUT"
