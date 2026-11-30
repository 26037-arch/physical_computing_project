# 소개 영상 — CFOP 큐브 풀이 로봇

수행평가 소개 영상과, 영상을 만든 대본·코드를 모은 폴더입니다. 2026-11-27 에 Claude Code 세션 8개에서 단계별로 만들었습니다.

- **최종본: [`final/cube_robot_cfop_final.mp4`](final/cube_robot_cfop_final.mp4)** (1920×1080, 30 fps, 59.5 s, H.264, 소리 없음)
- 직전 판: [`final/cube_robot_v5h_final_combined.mp4`](final/cube_robot_v5h_final_combined.mp4) (제목 'V5H' 표기, 작은 구간 표시)
- 대본(자막 전문·시각·숫자 근거): [`SCRIPT.md`](SCRIPT.md)

## 이전 세션의 편집·렌더링 소스

- [`session_edits/`](session_edits/README.md) — 11월 27일 Codex 세션의 CFOP 자막 수정, 로봇 3D 모션, 엔딩 교체, 영문·숫자 자막 편집 코드.
- [`remotion/`](remotion/MONDAY.md) — V5 제출 시연 영상의 Remotion 소스. 커밋 `9b53a26`의 풀이 장면과 마무리 카드를 포함하며, `video/remotion/out/`에 렌더링한다.

## 만든 순서

```
휴대폰 영상 2개 (HEVC, 저장소 밖에서 만든 원본)
  │ 01 H.264 변환
  │ 02 두 영상 합치기 ─────────────▶ cube_robot_v5h_final.mp4
  │   (외부에서 자막 수정) ────────▶ cube_robot_v5h_final_subtitles_fixed.mp4
  │ 03 자막 수정 + 3D 엔딩 ────────▶ cube_robot_v5h_final_ending.mp4        ─┐
  │ 04 3D 모션 그래픽 전체 다시 렌더 ▶ cube_robot_v5h_final_ending_3d.mp4    ─┤
  │ 05 두 영상 합치기 + 연결어 자막 ▶ final/cube_robot_v5h_final_combined.mp4 ◀┘
  └ 06 제목·구간 표시 수정 ─────────▶ final/cube_robot_cfop_final.mp4  ★ 최종
```

| 단계 | 폴더 | 요청 | 결과 | 방법 |
|---|---|---|---|---|
| 01 | [`01_h264_convert`](01_h264_convert) | 카톡 영상이 컴퓨터에서 안 열림 | `*_h264.mp4` | HEVC → H.264 재인코딩 (`convert.sh`) |
| 02 | [`02_merge_clips`](02_merge_clips) | 두 영상의 장점 합치기: 한쪽의 대본·40 s 이후, 다른 쪽의 40 s 이전 | `cube_robot_v5h_final.mp4` (59.87 s) | 38.7 s 에서 이어 붙이고 자막 띠를 옮겨 덮음 (`merge.sh`, ffmpeg) |
| 03 | [`03_ending`](03_ending) | 55 s 이후 마무리 멘트, 마지막 스텝 모터 회전 + 카메라 회전 + GitHub·이름·제목 엔딩, 14/24/35 s 문구 수정 | `cube_robot_v5h_final_ending.mp4` (59.87 s) | 엔딩 5.9 s 를 three.js 로 렌더(`render/`), 자막은 ffmpeg drawtext(`subs.txt`, `final2.txt`) (`make.sh`) |
| 04 | [`04_motion3d`](04_motion3d) | 3D 모션 그래픽을 더 넣어 1분 이내로 다시 / 52 s 뒤집기를 실제 물리대로 / 경사면이 오차 누적을 막는 장면과 자막 추가 | `cube_robot_v5h_final_ending_3d.mp4` (약 63 s) | 영상 전체를 three.js 페이지(`mv/`)로 다시 만들고 헤드리스 Chrome 으로 프레임 렌더 (`make.sh`). `patches/` 는 뒤집기·경사면 장면을 넣을 때 `app.js` 에 적용한 수정 |
| 05 | [`05_combine`](05_combine) | 3D 영상의 처음 5 s·39 s 조립 이후 + 2D 영상의 그 사이를 1분 이내로, 연결어 넣기, 4→5 s 자연스럽게 | `final/cube_robot_v5h_final_combined.mp4` (59.5 s) | 정지 구간을 잘라 길이를 맞추고, 박힌 자막을 지운 뒤 새 자막을 그림 (`compose.py`, Python + numpy) |
| 06 | [`06_title_label`](06_title_label) | 제목을 'CFOP 큐브 풀이 로봇'으로, 'V5H' 삭제, 왼쪽 위 글씨 키우기 | **`final/cube_robot_cfop_final.mp4`** (59.5 s) | 3D 페이지로 새/옛 제목을 다시 그려 차이만 더하고, 구간 표시를 지우고 32 px 로 다시 그림 (`edit.py`, `mv/cap.js`) |

중간 결과 영상(01~04 단계, 03 단계 입력)은 이미 지워져 저장소에 없습니다. 최종본 두 개만 `final/` 에 있습니다.

## 쓰는 도구
- ffmpeg / ffprobe
- Node.js 18 이상 (내장 `fetch`·`WebSocket` 사용), Google Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`, 헤드리스·SwiftShader)
- Python + numpy + Pillow + fontTools (저장소의 `.venv-cad`)
- three.js r128 (`04_motion3d/mv/three.min.js`, MIT; `03_ending/render` 는 cdnjs 에서 읽음)
- 글꼴: Noto Sans KR 500/600/800 (`tools/make_fonts.sh` 가 Windows 의 `NotoSansKR-VF.ttf` 에서 잘라 냄), JetBrains Mono (`mv/jbm*.woff2`, OFL), 03 단계 HUD 는 Consolas (Windows 글꼴이라 저장소에 넣지 않음)
- 로봇 모델: `models/robot_v5h/assembly_web.json` (각 `make.sh` 가 렌더 폴더로 복사)

## 다시 만들기
Git Bash 에서 실행합니다. 글꼴·모델 복사, 프레임 렌더, 인코딩을 `make.sh` 가 한 번에 합니다. 렌더 중간 파일(`frames/`, 글꼴, 모델 사본)은 `.gitignore` 로 빠집니다.

```bash
bash video/04_motion3d/make.sh                       # 3D 영상 (프레임 약 1,900장, 렌더 수십 분)
bash video/05_combine/make.sh                        # 최상위의 ending_3d / ending 영상이 있어야 함
bash video/06_title_label/make.sh video/final/cube_robot_v5h_final_combined.mp4 video/final/cube_robot_cfop_final.mp4
```

3D 페이지를 브라우저에서 보려면 `video/04_motion3d/mv` 에 준비물을 복사한 뒤 그 폴더를 정적 서버로 열고, 콘솔에서 `renderAt(초)` 를 부르면 해당 시각 화면이 그려집니다.

### 알아 둘 점
- 01·02·03 단계의 입력(휴대폰 영상, `cube_robot_v5h_final_subtitles_fixed.mp4`)은 이 저장소 밖에서 만든 영상이라 저장소에 없습니다. 그 단계 스크립트는 기록과 재사용을 위한 것입니다.
- `05_combine/compose.py` 는 프레임 번호(`SEGS`, `SUBS_SRC`)가 당시 입력 영상에 맞춰져 있습니다. 04 단계를 다시 렌더해 길이가 바뀌면 번호를 다시 맞춰야 합니다.
- `06_title_label/edit.py` 의 2D 구간(4~36 s)은 원본 프로젝트가 없는 외부 영상이라, 옛 표시를 지우고 새 표시를 그 위에 그렸습니다.
- 각 스크립트는 세션에서 실제로 실행한 코드 그대로입니다. 바꾼 곳은 `gen_data.js` 의 저장소 경로(절대 경로 → 상대 경로)뿐이고, `make.sh` 들은 세션의 명령을 모아 새로 쓴 실행용 스크립트입니다.
