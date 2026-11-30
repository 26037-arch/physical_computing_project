// 움직이는 포스터(PosterLoop)의 시간표. 모든 함수는 frame → 값 이고 0 과 DUR 에서 같은 값을 내도록(이음새 없는 루프) 짰다.
import { Easing, interpolate } from 'remotion';
import data from '../../../video/data/algo_seed1.json';
import * as mechNs from '../../../sim/mechanism.js';
import { HOOD_DEG } from '../../../video/src/components/Robot3D.jsx';
import { buildRobotSolve } from '../../../video/src/lib/robotSolve.js';
import C from '../generated/poster.json';

export const FPS = 30;
export const DUR = 24 * FPS; // 24 s
const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = Easing.inOut(Easing.cubic);
const sec = (f) => f / FPS;

// ---------- 로봇: 시드 1 풀이 첫 수들을 v5/sim/mechanism.js 동작 그대로 (v5/video Solve.jsx 와 같은 자세 계산) ----------
const mechLib = (mechNs.default && mechNs.default.Mechanism) ? mechNs.default : (mechNs.Mechanism ? mechNs : globalThis.CubeMechanism);
export const RS = buildRobotSolve(data, mechLib.Mechanism);
const LOOP_MOVES = C.product.loopMoves.sol;
export const ACTS = RS.actions.filter((a) => a.moveIndex < LOOP_MOVES);
export const LOOP_SEQ = RS.solution.slice(0, LOOP_MOVES);
const T_FWD = ACTS[ACTS.length - 1].t0 + ACTS[ACTS.length - 1].ms; // 실제 시간 (ms)
// 구간 (s): 대기 → 실시간 재생 → 멈춤 → 되감기 → 대기
const R0 = 1.0;
const R1 = R0 + T_FWD / 1000;
const R2 = R1 + 1.5;
const R3 = sec(DUR) - 1.0;
export const REWIND_RATE = T_FWD / 1000 / (R3 - R2);

const FLIP_MS = mechLib.Mechanism.durationMs({ type: 'flip' });
const FLIP_PH = (() => {
  const parts = [150, 700, 350, 400, 270]; // mechanism.js durationMs 주석: 후드·상승·낙하·하강·중심 맞춤
  let t = 0;
  return parts.map((ms) => { const r = [t / FLIP_MS, (t + ms) / FLIP_MS]; t += ms; return r; });
})();
const HOOD_BEFORE = (() => {
  const out = [];
  let h = HOOD_DEG.CLOSE;
  for (const a of RS.actions) { out.push(h); if (a.type === 'hood') h = [HOOD_DEG.CLOSE, HOOD_DEG.OPEN, HOOD_DEG.LOAD][a.pos]; }
  out.push(h);
  return out;
})();
const ph = (p, k) => interpolate(p, FLIP_PH[k], [0, 1], CLAMP);

export function robotAt(frame) {
  const s = sec(frame);
  let ms = 0;
  let phase = 'wait';
  if (s >= R0 && s < R1) { ms = (s - R0) * 1000; phase = 'play'; }
  else if (s >= R1 && s < R2) { ms = T_FWD; phase = 'hold'; }
  else if (s >= R2 && s < R3) { ms = T_FWD * (1 - (s - R2) / (R3 - R2)); phase = 'rewind'; }
  let i = ACTS.length;
  let p = 0;
  for (let k = 0; k < ACTS.length; k++) if (ms < ACTS[k].t0 + ACTS[k].ms) { i = k; p = Math.max(0, (ms - ACTS[k].t0) / ACTS[k].ms); break; }
  return { i, p, phase, act: ACTS[i] || null, moveIndex: ACTS[i] ? ACTS[i].moveIndex : (phase === 'wait' ? -1 : LOOP_MOVES - 1) };
}

// 동작 i·진행 p → 큐브 상태·자세 (i = ACTS.length 이면 마지막 동작이 끝난 뒤)
export function poseOf(i, p) {
  if (i >= ACTS.length) { const a = ACTS[ACTS.length - 1]; return { stickers: a.after, hoodDeg: HOOD_BEFORE[ACTS.length], cupRad: 0, lift: 0, cube: {} }; }
  const a = ACTS[i];
  const e = ease(Math.min(1, p));
  const base = { stickers: a.before, hoodDeg: HOOD_BEFORE[i], cupRad: 0, lift: 0, cube: {} };
  if (a.type === 'hood') {
    const to = [HOOD_DEG.CLOSE, HOOD_DEG.OPEN, HOOD_DEG.LOAD][a.pos];
    return { ...base, hoodDeg: HOOD_BEFORE[i] + (to - HOOD_BEFORE[i]) * e };
  }
  if (a.type === 'turn') {
    const deg = [90, 180, -90][a.k];
    return { ...base, cupRad: (deg * Math.PI / 180) * e, cube: { move: ['D', 'D2', "D'"][a.k], t: e } };
  }
  if (a.type === 'spin') {
    const r = (-90 * a.k * Math.PI / 180) * e;
    return { ...base, cupRad: r, cube: { spin: r } };
  }
  if (a.type === 'flip') {
    const hood = HOOD_BEFORE[i] + (HOOD_DEG.FLIP - HOOD_BEFORE[i]) * ease(ph(p, 0)) - (HOOD_DEG.FLIP - HOOD_BEFORE[i]) * ease(ph(p, 4));
    const lift = ease(ph(p, 1)) - ease(ph(p, 3));
    const theta = (Math.PI / 4) * ease(ph(p, 1)) + (Math.PI / 4) * ease(ph(p, 2));
    const slide = 3 * ease(ph(p, 2));
    return { ...base, hoodDeg: hood, lift, cube: { flip: theta, slide } };
  }
  return base;
}
export const STILL_POSE = poseOf(0, 0); // 정지판: 섞은 직후, 후드 닫힘

// 수마다 재배향 (spin·flip 이름 → "y → FLIP") — 기구 카드의 어느 칸이 지금 쓰이는지
const OPN = { 1: 'y', 2: 'y2', 3: "y'" };
export const MOVE_OPS = LOOP_SEQ.map((_, m) => {
  const ops = ACTS.filter((a) => a.moveIndex === m && (a.type === 'spin' || a.type === 'flip')).map((a) => (a.type === 'flip' ? 'FLIP' : OPN[a.k]));
  return ops.length ? ops.join(' → ') : '없음';
});

// ---------- 카메라: 천천히 좌우로 (주기 = 루프 길이) ----------
export const camAz = (frame) => -62 + 14 * Math.sin((2 * Math.PI * frame) / DUR);

// ---------- 스탯 카운트업: 처음 1.5 s 에 0 → 값, 끝 0.6 s 에 사라짐 (경계에서 둘 다 투명) ----------
export function statAt(frame) {
  const s = sec(frame);
  const alpha = interpolate(s, [0, 0.4, sec(DUR) - 0.6, sec(DUR)], [0, 1, 1, 0], CLAMP);
  const u = ease(interpolate(s, [0.1, 1.6], [0, 1], CLAMP));
  return { alpha, u };
}

// ---------- 사용 방법 단계 강조: 4단계가 차례로, 4 → 1 은 경계에서 이어진다 ----------
export function stepGlow(frame, k) {
  const ph4 = ((frame / DUR) * 4) % 4;
  let d = Math.abs(ph4 - (k + 0.5));
  d = Math.min(d, 4 - d);
  const w = interpolate(d, [0.35, 0.75], [1, 0], CLAMP);
  return ease(w);
}

// ---------- IDA*: 한도 5 → 6 → 7 마다 트리가 자라고(잘린 가지는 빨강) 다시 처음부터, 찾으면 경로 강조 ----------
const G = [[1.0, 3.0], [3.8, 10.0], [10.8, 14.6]];
const PATH = [14.6, 16.4];
const FADE = [sec(DUR) - 1.4, sec(DUR) - 0.4];
export function idaAt(frame) {
  const s = sec(frame);
  const prog = G.map(([a, b]) => interpolate(s, [a, b], [0, 1], CLAMP));
  let cur = 0;
  for (let k = 0; k < G.length; k++) if (s >= G[k][0] - 0.25) cur = k;
  const alpha = interpolate(s, FADE, [1, 0], CLAMP);
  const path = ease(interpolate(s, PATH, [0, 1], CLAMP));
  // 한도 +1 알림: 다음 반복 시작 직전 0.6 s
  const bump = G.slice(1).map(([a]) => interpolate(s, [a - 0.7, a - 0.4, a - 0.1, a + 0.2], [0, 1, 1, 0], CLAMP)).reduce((x, y) => Math.max(x, y), 0);
  return { prog, cur, alpha, path, bump };
}

// ---------- 회전 오차 보정 그래프 위 점: 컵이 층을 돌리는 동안(TURN) 선을 따라간다 ----------
export function cupDotAt(frame) {
  const r = robotAt(frame);
  if (r.act && r.act.type === 'turn') return { on: true, u: r.p };
  return { on: false, u: 1 };
}
