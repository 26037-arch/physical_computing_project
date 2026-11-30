// 시연 영상(1분)용 섞기 찾기: 짧은 섞기 수열을 전수 탐색해 (섞기 + 보드 풀이) 기구 실행 시간 추정이 짧은 것을 고른다.
//   node tools/find_demo_scramble_v5.js [maxLen=4] [limitSec=40]
// 시간은 v5/sim/mechanism.js durationMs(펌웨어 상수 기반 추정) 합. 풀이는 v5/sim/solver.js (펌웨어와 같은 알고리즘).
'use strict';
const C = require('../v5/sim/cube.js');
const { Solver } = require('../v5/sim/solver.js');
const { Mechanism } = require('../v5/sim/mechanism.js');
const maxLen = parseInt(process.argv[2] || '4', 10);
const limit = parseFloat(process.argv[3] || '40') * 1000;
const solver = new Solver();
function timeOf(seq) {
  const m = new Mechanism(); m.load(); m.load();
  return m;
}
function run(scr) {
  const m = new Mechanism(); m.load(); m.load();
  const a1 = m.planSeq(scr);
  const r = solver.solve(new C.Cube().apply(scr));
  const a2 = m.planSeq(r.moves);
  const t1 = a1.reduce((s, a) => s + Mechanism.durationMs(a), 0);
  const t2 = a2.reduce((s, a) => s + Mechanism.durationMs(a), 0);
  const cnt = (acts, ty) => acts.filter((a) => a.type === ty).length;
  return { scr, r, t1, t2, flips: cnt(a1, 'flip') + cnt(a2, 'flip'), spins: cnt(a1, 'spin') + cnt(a2, 'spin'),
           stagesNonEmpty: r.stages.filter((s) => s.moves.length > 0).map((s) => s.name) };
}
const res = [];
function rec(seq) {
  if (seq.length > 0) {
    const x = run(seq.slice());
    if (x.r.moves.length > 0 && x.t1 + x.t2 <= limit) res.push(x);
  }
  if (seq.length === maxLen) return;
  for (let m = 0; m < 18; m++) {
    const f = Math.floor(m / 3);
    if (seq.length) {
      const lf = Math.floor(seq[seq.length - 1] / 3);
      if (f === lf || (Math.floor(f / 1) % 3 === lf % 3 && f > lf && false)) continue;
      if (f === lf) continue;
      if ((f % 3) === (lf % 3) && f < lf) continue; // 반대면 순서 고정 (U/D, R/L, F/B 가 0/3, 1/4, 2/5)
    }
    seq.push(m); rec(seq); seq.pop();
  }
}
rec([]);
res.sort((a, b) => (a.t1 + a.t2) - (b.t1 + b.t2));
const show = (x) => `${((x.t1 + x.t2) / 1000).toFixed(1)}s (섞기 ${(x.t1 / 1000).toFixed(1)} + 풀기 ${(x.t2 / 1000).toFixed(1)}) | 섞기 ${C.seqToString(x.scr)} | 풀이 ${x.r.moves.length}수 ${C.seqToString(x.r.moves)} | flips ${x.flips} spins ${x.spins} | 단계 ${x.stagesNonEmpty.join(',')}`;
console.log('후보', res.length);
const all4 = res.filter((x) => ['CROSS', 'OLL', 'PLL'].every((n) => x.stagesNonEmpty.some((s) => s.startsWith(n))) && x.stagesNonEmpty.some((s) => s.startsWith('F2L')));
console.log('--- 가장 짧은 10개'); res.slice(0, 10).forEach((x) => console.log(show(x)));
console.log('--- CROSS·F2L·OLL·PLL 네 단계가 모두 수를 갖는 것 중 짧은 10개'); all4.slice(0, 10).forEach((x) => console.log(show(x)));
