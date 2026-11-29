// 시드 1 섞기·풀이·크로스 IDA* 탐색 기록 → data.js
const path = require('path'), fs = require('fs');
const SIM = path.resolve(__dirname, '../../../v5/sim') + '/';
const C = require(SIM + 'cube.js'); const T = require(SIM + 'tables.js'); const S = require(SIM + 'solver.js');
const scr = C.scramble(1, 20);
const cube = new C.Cube().apply(scr);
const sv = new S.Solver();
const res = sv.solve(cube);
// 크로스 탐색 기록: 같은 탐색을 다시 돌며 노드마다 (부모, 수, 깊이, h, 가지치기) 기록
const nodes = []; // {p, m, d, h, f, bound, pr}
const eStep = (s, m) => (T.EDGE_TO[m][s >> 1] << 1) | ((s + T.EDGE_DO[m][s >> 1]) & 1);
const tr = new S.Solver();
const es0 = [4,5,6,7].map((e) => tr.edgeState(cube, e));
let goal = null;
function rec(es, g, bound, last, pid) {
  const hv = tr.hCross(es);
  if (pid >= 0) { nodes[pid].h = hv; nodes[pid].pr = g + hv > bound ? 1 : 0; }
  if (g + hv > bound) return false;
  if (hv === 0) { goal = pid; return true; }
  for (let m = 0; m < 18; m++) {
    const f = (m / 3) | 0;
    if (f === last) continue;
    if (last >= 0 && f === C.oppositeFace(last) && f < last) continue;
    const id = nodes.length; nodes.push({ p: pid, m, d: g + 1, bound, h: -1, pr: 0 });
    const es2 = es.map((x) => eStep(x, m));
    if (rec(es2, g + 1, bound, f, id)) return true;
  }
  return false;
}
const iters = [];
for (let b = tr.hCross(es0); b <= 14; b++) { const n0 = nodes.length; const ok = rec(es0, 0, b, -1, -1); iters.push({ bound: b, start: n0, end: nodes.length }); if (ok) break; }
let gp = []; for (let i = goal; i >= 0; i = nodes[i].p) gp.unshift(i);
console.log('scramble', C.seqToString(scr));
console.log('stages', res.stages.map((s) => s.name + ':' + s.moves.length + ':' + s.nodes).join(' | '));
console.log('total', res.moves.length, 'nodes', res.nodes, 'crossNodes', nodes.length, 'iters', JSON.stringify(iters), 'h0', tr.hCross(es0));
console.log('goal path', gp.map((i) => C.moveName(nodes[i].m) + '(h' + nodes[i].h + ')').join(' '));
// 각 단계 수와 합친 수열
const stageMoves = res.stages.map((s) => ({ name: s.name, moves: s.moves }));
// 무차별 대입 깊이별 수 (같은 면 연속·반대면 순서 규칙): 길이 k 수열 개수
const cnt = [1]; { // DP over last face
  let dp = new Array(6).fill(0); // count ending with face f
  let tot = []; let cur = null;
  for (let k = 1; k <= 7; k++) {
    const nd = new Array(6).fill(0);
    for (let f = 0; f < 6; f++) {
      if (k === 1) { nd[f] = 3; continue; }
      for (let l = 0; l < 6; l++) { if (f === l) continue; if (f === C.oppositeFace(l) && f < l) continue; nd[f] += dp[l] * 3; }
    }
    dp = nd; cnt.push(dp.reduce((a, b) => a + b, 0));
  }
}
console.log('brute per depth', cnt.join(','), 'sum1..7', cnt.slice(1).reduce((a, b) => a + b, 0));
const out = { scramble: scr, scrambleStr: C.seqToString(scr), stages: stageMoves, all: res.moves, total: res.moves.length,
  cross: { nodes: nodes.map((n) => [n.p, n.m, n.d, n.h, n.pr]), iters, goal: gp, h0: tr.hCross(es0) }, brute: cnt };
fs.writeFileSync(path.join(__dirname, 'data.js'), 'window.DATA=' + JSON.stringify(out) + ';\n');
