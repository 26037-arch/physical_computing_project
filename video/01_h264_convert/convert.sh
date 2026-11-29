#!/usr/bin/env bash
# 1단계: 휴대폰에서 받은 HEVC(H.265) 영상을 어디서나 재생되는 H.264 MP4로 다시 인코딩한다.
# (Windows 기본 플레이어는 'HEVC 비디오 확장' 없이는 H.265를 열지 못한다.)
#   bash convert.sh KakaoTalk_20261127_094259285.mp4
# 원본: 1920x1080, 30 fps, 58.5 s, 소리 없음
set -euo pipefail
IN="${1:?입력 영상}"
OUT="${IN%.mp4}_h264.mp4"
ffmpeg -hide_banner -loglevel error -y -i "$IN" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart "$OUT"
ffprobe -hide_banner "$OUT" 2>&1 | grep -E "Duration|Stream"
