# v5/poster-remotion — Remotion 으로 다시 만든 포스터 (세로 B4)

제출본(`v5/poster`, `submission/…_포스터.pdf`)과 내용이 같은 포스터를 Remotion 으로 다시 만든 판. **제출용 아님.**
영상(`v5/video`)·웹과 같은 어두운 톤, 큐브 6색은 데이터 색.

| 결과 | 내용 |
|---|---|
| `out/poster_remotion.png` | 정지판 2428 × 3436 px (B4 @240 dpi, `Poster` 컴포지션 scale 2) |
| `out/poster_remotion.pdf` | B4 1쪽 257 × 364 mm (728.50 × 1031.81 pt), 위 PNG 한 장 |
| `out/poster_loop.mp4` | 움직이는 판 `PosterLoop` 1214 × 1718, 30 fps, 24 s, H.264 yuv420p, 이음새 없는 루프 |
| `out/stills/loop_*.png` | 루프 중간 프레임 (배치 눈 확인용) |

```
cd v5/poster-remotion
npm ci            # 네트워크가 막히면 ../video/node_modules 를 복사해 와도 된다 (같은 Remotion 4.0.547)
npm run check     # 데이터 단계 근거 대조 (렌더 전)
npm run still     # PNG + PDF        (npm run stills = + 루프 중간 프레임)
npm run loop      # mp4 (약 2.5 분)
npm run studio    # 미리보기
```

## 구조
- `scripts/data.mjs` — `v5/poster/scripts/facts.mjs`(근거 파일에서 숫자·LCD 문구를 직접 읽음)를 그대로 불러
  `scripts/content.mjs` 의 글자 조각을 만들고 `src/generated/poster.json` 에 쓴다. React 는 이 JSON 의 글자만 그린다.
- `scripts/check.mjs` — 기존 `v5/poster/scripts/check.mjs` 규칙을 JSON 에 적용: fact 값 일치, 근거 없는 숫자 금지,
  LCD 두 줄 = `main.ino` 같은 `lcdShow`/`fail` 호출, 웹 버튼 이름 = `v5/web/index.html`, IDA* 경로 = trace,
  글자 대비 4.5:1, (있으면) PDF 1쪽·B4 크기.
- 글자 크기(7 pt 이상, 본문 10 pt 이상)·넘침·글꼴 로드는 렌더 중 브라우저에서 잰다(`src/components/LayoutCheck.jsx`).
  문제가 있으면 `console.error` 로 나와 `still`/`loop` 가 종료코드 1.
- 3D 로봇·큐브는 `v5/video/src/components/Robot3D.jsx`·`Cube3D.jsx` 를 그대로 import 한다
  (`scripts/paths.mjs` 의 webpack alias 로 react·three 를 이 프로젝트 것 한 벌로 묶음). 풀이 동작은
  `v5/sim/mechanism.js` + `v5/video/src/lib/robotSolve.js` (시드 1 풀이 첫 4수, 실제 시간).
- IDA* 트리는 `v5/video/data/algo_seed1.json` 의 `cross.ida.trace` 실제 행을 방사형으로 그린다 (`src/lib/tree.js`).
- 루프 시간표 `src/lib/loop.js`: 로봇 1 s 대기 → 실시간 재생 → 멈춤 → 되감기(×3) → 대기, 카메라는 사인 왕복,
  IDA* 는 한도 5 → 6 → 7 로 자라고 경로 강조 뒤 사라짐, 스탯은 카운트업 뒤 끝에서 사라짐, 사용 단계 1 → 4 강조.
  모든 값이 frame 0 과 frame 720 에서 같아 끝 → 처음이 이어진다 (`loop.mjs` 가 차이를 잰다).

## 실물 사진으로 바꾸기
`public/product.png` 를 넣고 `public/product.txt` 에 캡션 한 줄 → `npm run still`. 사진이 있으면 3D 렌더 대신 사진을 쓴다
(루프판도 그 자리는 사진).
