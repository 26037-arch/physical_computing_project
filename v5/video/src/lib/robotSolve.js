// 로봇 풀이 시뮬레이션 데이터: v5/sim/mechanism.js (펌웨어 mechanism.cpp 와 같은 절차)로 시드 1 의
// 장착 → 섞기(S 1) → 풀기(V) 동작 목록을 뽑고, 큐브의 "물리" 스티커 상태(아래 = D 자리)를 동작마다 따라간다.
//   TURN = 아랫층(D 자리) 회전, SPIN y^k = 큐브 전체를 위에서 봐서 시계 방향 k·90°, FLIP = x' (앞면이 아래로)
//   시간은 Mechanism.durationMs (HARDWARE_V5.md 5절 상수에서 계산한 추정값).
// scripts/check.mjs 가 "TURN 때 아랫면 가운데 칸 = 그 수의 논리 면", "끝 상태가 다 맞춰짐" 을 검사한다.
import { FACELETS, applyMove, rotateVec } from './cube.js';
import { simplify } from './facts.js';

const FACES = 'URFDLB';
const SUF = ['', '2', "'"];
export const moveNum = (s) => FACES.indexOf(s[0]) * 3 + (s.length === 1 ? 0 : s[1] === '2' ? 1 : 2);

// 장착 자세 = z2: 흰색(논리 U) 아래, 초록(논리 F) 앞 (mechanism.js ORI_START, 물리 U←D R←L F←F D←U L←R B←B)
export const LOADED_SOLVED = 'DDDDDDDDDLLLLLLLLLFFFFFFFFFUUUUUUUUURRRRRRRRRBBBBBBBBB';

const key = (p, n) => p.join(',') + '|' + n.join(',');
const INDEX = new Map(FACELETS.map((f, i) => [key(f.p, f.n), i]));
// 큐브 전체 회전 (축 둘레 +90°·q, 오른손)
export function rotateWhole(st, axis, q) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    const { p, n } = FACELETS[i];
    out[INDEX.get(key(rotateVec(p, axis, q), rotateVec(n, axis, q)))] = st[i];
  }
  return out.join('');
}

// 물리 상태에 동작 하나 적용
export function applyAction(st, a) {
  if (a.type === 'turn') return applyMove(st, 'D' + SUF[a.k]);
  if (a.type === 'spin') return rotateWhole(st, [0, 1, 0], -a.k); // y = 위에서 봐서 시계 = +y 축 둘레 −90°
  if (a.type === 'flip') return rotateWhole(st, [1, 0, 0], 1); // x' : 앞(+z) → 아래(−y) = +x 축 둘레 +90°
  return st;
}

export const isSolvedState = (st) => [0, 1, 2, 3, 4, 5].every((f) => st.slice(f * 9, f * 9 + 9).split('').every((c) => c === st[f * 9 + 4]));

// Mechanism 클래스(v5/sim/mechanism.js)를 받아 시드 1 풀이 동작 목록을 만든다
export function buildRobotSolve(data, Mechanism) {
  const mech = new Mechanism();
  mech.load(); // LOAD 자세
  mech.load(); // 장착 (풀린 큐브, 흰색 아래·초록 앞)
  const scrambleActs = mech.planSeq(data.scramble.map(moveNum));
  mech.resetCounters();
  const solution = data.totals.solution.split(' ');
  const acts = [];
  solution.forEach((s, mi) => {
    for (const a of mech.plan(moveNum(s))) acts.push({ ...a, moveIndex: mi, move: s });
  });
  let st = LOADED_SOLVED;
  for (const a of scrambleActs) st = applyAction(st, a);
  const start = st;
  let t = 0;
  let turns = 0;
  for (const a of acts) {
    a.before = st;
    a.ms = Mechanism.durationMs(a);
    a.t0 = t;
    t += a.ms;
    st = applyAction(st, a);
    a.after = st;
    if (a.type === 'turn') turns++;
    a.turnsDone = turns; // 이 동작까지 끝난 수 (TURN 이면 자기 포함)
  }
  return {
    start, end: st, actions: acts, totalMs: t, scrambleActions: scrambleActs.length,
    counts: { flips: mech.flips, spins: mech.spins, hoods: mech.hoods, turns },
    solution, mergedOk: simplify(solution).length === solution.length,
  };
}
