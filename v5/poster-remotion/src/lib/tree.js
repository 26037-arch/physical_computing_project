// IDA* 탐색 트리 미니어처: algo_seed1.json cross.ida.trace 의 실제 행을 한도별로 방사형 배치한다
// (v5/video/src/scenes/IdaTree.jsx 와 같은 방식 — 각 = 잎 수 비례, 반지름 = 깊이). 방문 순서 = trace 순서.
import data from '../../../video/data/algo_seed1.json';

const IDA = data.cross.ida;
export const BOUNDS = IDA.bounds.map((b) => b.bound);

function layout(bound) {
  const rows = IDA.trace.filter((t) => t.bound === bound);
  const kids = new Map(rows.map((r) => [r.id, []]));
  for (const r of rows) if (r.parent >= 0 && kids.has(r.parent)) kids.get(r.parent).push(r.id);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const leaves = new Map();
  const count = (id) => { let n = kids.get(id).length ? 0 : 1; for (const k of kids.get(id)) n += count(k); leaves.set(id, n); return n; };
  count(rows[0].id);
  const pos = new Map();
  const place = (id, a0, a1) => {
    const r = byId.get(id);
    const mid = (a0 + a1) / 2;
    pos.set(id, [Math.sin(mid) * r.depth, -Math.cos(mid) * r.depth]);
    let a = a0;
    for (const k of kids.get(id)) { const span = ((a1 - a0) * leaves.get(k)) / leaves.get(id); place(k, a, a + span); a += span; }
  };
  place(rows[0].id, -Math.PI, Math.PI);
  const onPath = new Set();
  const goal = rows.find((r) => r.event === 'goal');
  for (let g = goal; g; g = byId.get(g.parent)) onPath.add(g.id);
  // 그리기용 평탄 목록 (trace 순서): 부모 좌표 → 자기 좌표
  const segs = rows.slice(1).map((r) => ({ a: pos.get(r.parent), b: pos.get(r.id), prune: r.event === 'prune', path: onPath.has(r.id), depth: r.depth }));
  const maxDepth = Math.max(...rows.map((r) => r.depth));
  return { bound, n: rows.length, segs, maxDepth, goal: !!goal };
}

export const TREES = BOUNDS.map(layout);
export const TREE_DEPTH = Math.max(...TREES.map((t) => t.maxDepth));

// 앞 k 개 선분을 종류별 path d 로 (반지름 1 = 깊이 1, scale 배, 중심 cx, cy)
export function treePaths(tree, k, scale, cx, cy) {
  const P = (p) => `${(cx + p[0] * scale).toFixed(2)} ${(cy + p[1] * scale).toFixed(2)}`;
  let ex = '';
  let pr = '';
  let pa = '';
  const n = Math.min(k, tree.segs.length);
  for (let i = 0; i < n; i++) {
    const s = tree.segs[i];
    const d = `M${P(s.a)}L${P(s.b)}`;
    if (s.path) pa += d;
    else if (s.prune) pr += d;
    else ex += d;
  }
  return { ex, pr, pa };
}
