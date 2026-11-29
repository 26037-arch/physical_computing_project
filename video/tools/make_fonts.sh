#!/usr/bin/env bash
# 렌더 페이지가 쓰는 Noto Sans KR 고정 굵기 글꼴(500/600/800)을 Windows 가변 글꼴에서 잘라 낸다.
# 글꼴 파일은 6 MB 씩이라 저장소에 넣지 않았다. 필요한 폴더에 복사해서 쓴다.
#   bash video/tools/make_fonts.sh <출력 폴더>
# 필요: fontTools (저장소의 .venv-cad 에 설치되어 있음)
set -euo pipefail
OUT="${1:?출력 폴더를 지정하세요}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PY="$ROOT/.venv-cad/Scripts/python.exe"; [ -x "$PY" ] || PY=python
mkdir -p "$OUT"
for w in 500 600 800; do
  "$PY" -m fontTools.varLib.instancer "C:/Windows/Fonts/NotoSansKR-VF.ttf" wght=$w -o "$OUT/NotoKR$w.ttf"
done
ls -la "$OUT"/NotoKR*.ttf
