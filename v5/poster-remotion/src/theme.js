// 영상(v5/video, 2swap 톤)·웹(v5/web-app)과 같은 어두운 바탕 + 큐브 6색은 데이터 색. 인쇄용이라 글자 대비 4.5:1 이상
// (scripts/check.mjs 가 TEXT_PAIRS 를 검사한다).
import { COLORS } from '../../video/src/lib/cube.js';

export const BG = '#0b0c0f';
export const PANEL = '#14161b';
export const FG = '#ecece8';
export const DIM = '#a4a7ae';
export const LINE = '#30343b';
export const FAINT = '#4a4e56';
export const CUBE = COLORS; // 스티커·색 칸 (글자 아님)

// 섹션 강조 글자색 (어두운 바탕 위 글자로 쓸 수 있게 큐브 색을 조금 밝힘)
export const ACC = {
  white: '#ecece8',
  green: '#45c977',
  red: '#f2665f',
  orange: '#f39a48',
  blue: '#76a3f6',
  yellow: '#f0cf3a',
};
export const PRUNE = ACC.red;
export const GOAL = ACC.yellow;
export const LCD = { bg: '#1d3fb8', ink: '#eef2ff', frame: '#262b35', dim: '#c3cff7' };
export const WEBBTN = { bg: '#2563eb', ink: '#ffffff' };

export const SANS = '"Noto Sans CJK KR", "Noto Sans KR", sans-serif';
export const MONO = '"JetBrains Mono", "Noto Sans CJK KR", monospace';

// 설계 좌표: 1214 × 1718 px = 257 × 364 mm (정지판은 scale 2 → 2428 × 3436, 240 dpi)
export const W = 1214;
export const H = 1718;
export const MM = W / 257; // px / mm
export const PT = MM * 25.4 / 72; // px / pt
export const mm = (x) => x * MM;
export const pt = (x) => x * PT;

// 글자로 쓰는 (글자색, 바탕색) 쌍 — check.mjs 가 대비를 잰다
export const TEXT_PAIRS = [
  ['FG/BG', FG, BG], ['DIM/BG', DIM, BG], ['FG/PANEL', FG, PANEL], ['DIM/PANEL', DIM, PANEL],
  ...Object.entries(ACC).flatMap(([k, c]) => [[`${k}/BG`, c, BG], [`${k}/PANEL`, c, PANEL]]),
  ['LCD', LCD.ink, LCD.bg], ['LCD dim', LCD.dim, LCD.bg], ['web 버튼', WEBBTN.ink, WEBBTN.bg],
  ['goal 원 글자', BG, GOAL],
];
