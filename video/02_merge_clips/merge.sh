#!/usr/bin/env bash
# 2단계: 두 영상의 장점을 합쳐 cube_robot_v5h_final.mp4 (59.87 s) 를 만든다.
#   A = KakaoTalk_20261127_094259285_last5_polished.mp4  (좋은 대본 + 38.3 s 이후 기구 장면)
#   B = KakaoTalk_20261127_145549496_h264.mp4            (38.7 s 이전 알고리즘 장면이 더 좋음)
# 결과: 0~38.7 s 는 B 화면 + A 자막, 38.7 s 이후는 A 화면(38.3 s 부터, 0.2 s 페이드 인).
# B 의 자막 띠(y 910~1075)는 배경색 상자로 덮고, A 에서 잘라 낸 자막 띠를 같은 자리에 올린다.
# 상자·자막 띠는 위아래 25 px 를 부드럽게 흐려 B 의 흐린 나무 선과 경계가 보이지 않게 한다.
#   bash merge.sh <A.mp4> <B.mp4> <출력.mp4>
set -euo pipefail
A="${1:?A 영상}"; B="${2:?B 영상}"; OUT="${3:-cube_robot_v5h_final.mp4}"
WORK="$(mktemp -d)"; mkdir -p "$WORK/cap"

# A 의 자막 띠 6개 (자막이 완전히 보이는 시각)
i=1; for t in 2.0 8.0 16.0 23.0 30.0 36.0; do
  ffmpeg -v error -y -ss $t -i "$A" -frames:v 1 -vf "crop=1920:165:0:910" "$WORK/cap/a$i.png"; i=$((i+1))
done

# 위아래 가장자리를 흐린 알파 마스크
AEXP='255*clip(min(Y/25\,(164-Y)/25)\,0\,1)'
ffmpeg -v error -y -f lavfi -i "color=c=0x080A0D:s=1920x165" -frames:v 1 \
  -vf "format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='$AEXP'" "$WORK/cap/box.png"
for i in 1 2 3 4 5 6; do
  ffmpeg -v error -y -i "$WORK/cap/a$i.png" \
    -vf "format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='$AEXP'" "$WORK/cap/m$i.png"
done

# B 시간축 위 자막 구간: 시작 끝 그림
W=( "0.00 4.65 m1" "4.85 9.15 m2" "9.25 13.75 m3" "14.00 20.05 m4" "20.25 33.90 m5" "34.30 38.60 m6" )
IN=( -loop 1 -framerate 30 -t 38.70 -i "$WORK/cap/box.png" )
FC="[0:v]trim=0:38.70,setpts=PTS-STARTPTS[b0];[2:v]format=rgba[bx];[b0][bx]overlay=0:910:shortest=1[b1];"; prev=b1; n=3
for w in "${W[@]}"; do
  set -- $w; d=$(awk "BEGIN{print $2-$1}"); fo=$(awk "BEGIN{print $d-0.15}")
  IN+=( -loop 1 -framerate 30 -t $d -i "$WORK/cap/$3.png" )
  FC+="[$n:v]format=rgba,fade=in:st=0:d=0.15:alpha=1,fade=out:st=$fo:d=0.15:alpha=1,setpts=PTS-STARTPTS+$1/TB[c$n];[$prev][c$n]overlay=0:910:eof_action=pass[o$n];"
  prev=o$n; n=$((n+1))
done
FC+="[1:v]trim=start=38.30,setpts=PTS-STARTPTS,fade=in:st=0:d=0.2:color=0x080A0D[a1];[$prev][a1]concat=n=2:v=1:a=0,format=yuv420p[v]"

ffmpeg -v error -y -i "$B" -i "$A" "${IN[@]}" -filter_complex "$FC" -map "[v]" -r 30 \
  -c:v libx264 -preset slow -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration:stream=nb_frames -of compact "$OUT"
rm -rf "$WORK"
