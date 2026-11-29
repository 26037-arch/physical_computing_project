#!/usr/bin/env bash
# 5단계: 3D 영상(4단계)과 자막 수정 영상(3단계)을 1분 안으로 합친다 → cube_robot_v5h_final_combined.mp4 (59.5 s)
#  3D 0~4.4 s(제목) → 2D 4.4~36 s(CFOP·무차별·IDA*, 정지 구간 잘라 냄) → 3D 38.4 s~끝(5,797 수렴·조립·기구·엔딩)
#  두 영상에 박힌 자막을 지우고(밝기 마스크 + 정규화 합성곱 채우기) 연결어를 넣은 새 자막(SUBS)을 다시 그린다.
#  compose.py 는 저장소 최상위의 두 영상을 읽는다 (ROOT 변수):
#    cube_robot_v5h_final_ending_3d.mp4, cube_robot_v5h_final_ending.mp4
#   bash make.sh [출력.mp4]           # 전체 렌더
#   python compose.py 미리보기.mp4 90 600   # 프레임 번호만 PNG 로 미리보기
# 보조 스크립트: probe.py(자막 위치·배경색 측정), scan.py(장면·자막 변화 시각), static.py(정지 구간 찾기)
# 필요: Python + numpy + Pillow (.venv-cad), ffmpeg, C:/Windows/Fonts/NotoSansKR-VF.ttf
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
PY="$ROOT/.venv-cad/Scripts/python.exe"; [ -x "$PY" ] || PY=python
OUT="${1:-$ROOT/cube_robot_v5h_final_combined.mp4}"
"$PY" "$HERE/compose.py" "$OUT"
