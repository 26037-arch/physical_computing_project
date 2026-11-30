// 포스터 그림: 재배향 칸, 회전 오차 보정 그래프, IDA* (막대 + 탐색 트리 + 찾은 경로), LCD, QR.
// 그림 속 숫자는 모두 poster.json 조각(근거 대조를 거친 값)에서 온다. SVG 좌표 단위는 mm.
import { ACC, BG, CUBE, DIM, FAINT, FG, GOAL, LCD, LINE, MONO, PANEL, PRUNE, SANS, mm, pt } from '../theme.js';
import { TREES, TREE_DEPTH, treePaths } from '../lib/tree.js';
import { plain } from './Rich.jsx';

const T = ({ x, y, s, size = 2.6, anchor, weight, fill = FG, mono, ...rest }) => (
  <text x={x} y={y} fontSize={size} textAnchor={anchor} fontWeight={weight} fill={fill} fontFamily={mono ? MONO : SANS} {...rest}>{s}</text>
);

// ---- 재배향 칸: 물리 위치 p 를 칠하고 아래(D)를 굵게 ----
export const ReorientNet = ({ p, color, on = 0 }) => {
  const pos = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
  const c = 3.4;
  return (
    <svg viewBox={`0 0 ${4 * c} ${3 * c}`} width={mm(12)} height={mm(9)} style={{ display: 'block', flex: 'none' }}>
      {Object.entries(pos).map(([k, [x, y]]) => {
        const hit = k === p;
        const d = k === 'D';
        return <rect key={k} x={x * c + 0.2} y={y * c + 0.2} width={c - 0.4} height={c - 0.4} rx={0.4}
          fill={hit ? color : PANEL} stroke={d ? FG : FAINT} strokeWidth={d ? 0.5 : 0.22} />;
      })}
      {on > 0 ? <rect x={0.05} y={0.05} width={4 * c - 0.1} height={3 * c - 0.1} rx={0.6} fill="none" stroke={GOAL} strokeWidth={0.3} opacity={on} /> : null}
    </svg>
  );
};

// ---- 회전 오차 보정: 컵 명령 위치 (목표 근처 확대) — v5/poster figs.mjs cupMoveFig 와 같은 모양 ----
export function cupPoints(c) {
  const q = +c.q.t, over = +c.over.t, play = +c.play.t;
  const x0 = 11, x1 = 61, yTop = 5, yBot = 31;
  const lo = q - play - 4, hi = q + over + 3;
  const Y = (s) => yBot - ((s - lo) / (hi - lo)) * (yBot - yTop);
  const xs = [x0, x0 + 10, x0 + 22, x0 + 32, x1 - 5];
  const pts = [[xs[0] + 4, Y(lo + 1)], [xs[1], Y(q + over)], [xs[2] - 2, Y(q + over)], [xs[3] - 2, Y(q - play)], [xs[3] + 3, Y(q - play)], [xs[4] - 6, Y(q)], [xs[4], Y(q)]];
  return { q, over, play, x0, x1, yTop, yBot, lo, Y, xs, pts };
}
const along = (pts, u) => {
  const L = [];
  let tot = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
  let r = Math.max(0, Math.min(1, u)) * tot;
  for (let i = 0; i < L.length; i++) {
    if (r <= L[i]) { const t = L[i] ? r / L[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; }
    r -= L[i];
  }
  return pts[pts.length - 1];
};

export const CupFig = ({ c, color, dot = null }) => {
  const g = cupPoints(c);
  const { q, over, play, x0, x1, yTop, yBot, lo, Y, xs, pts } = g;
  const lab = (x, y, n, body) => (
    <text x={x} y={y} fontSize={2.6} fill={FG} fontFamily={SANS}>
      <tspan fill={color} fontWeight={700} fontSize={2.9}>{n}</tspan><tspan dx={0.6}>{body}</tspan>
    </text>
  );
  const dp = dot && dot.on ? along(pts, dot.u) : null;
  return (
    <svg viewBox="0 0 62 39" width={mm(76)} height={mm(76 * 39 / 62)} style={{ display: 'block' }}>
      <line x1={x0} x2={x1} y1={Y(q)} y2={Y(q)} stroke={DIM} strokeWidth={0.3} strokeDasharray="1 0.8" />
      <T x={x0 - 1.2} y={Y(q) + 0.9} s={c.q.t} anchor="end" weight={700} data-fact="quarter" />
      <T x={x0 - 1.2} y={Y(q + over) + 0.9} s={c.fwd.t} anchor="end" fill={DIM} data-fact="turnFwd" />
      <T x={x0 - 1.2} y={Y(q - play) + 0.9} s={c.low.t} anchor="end" fill={DIM} data-fact="turnLow" />
      <T x={x0 - 1.2} y={yTop - 1.4} s={plain(c.axis)} anchor="end" fill={DIM} />
      <T x={x1} y={Y(q) - 1.2} s={plain(c.goal)} anchor="end" />
      <path d={`M${xs[0]} ${yBot + 3} L${xs[0] + 4} ${Y(lo + 1)}`} stroke={color} strokeWidth={0.6} fill="none" strokeDasharray="0.8 0.6" />
      <polyline points={pts.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' ')} fill="none" stroke={color} strokeWidth={0.8} strokeLinejoin="round" />
      <circle cx={xs[4]} cy={Y(q)} r={0.9} fill={color} />
      {lab(xs[0] + 4.5, Y(q + over) - 1.4, '①', <><tspan>+</tspan><tspan data-fact="quarter">{c.q.t}</tspan><tspan>+</tspan><tspan data-fact="over">{c.over.t}</tspan></>)}
      {lab(xs[1] - 1, Y(q) + 5.2, '②', <><tspan>−</tspan><tspan data-fact="back">{c.back.t}</tspan></>)}
      {lab(xs[3] + 3.6, Y(q - play) + 1.0, '③', <><tspan>+</tspan><tspan data-fact="play">{c.play.t}</tspan></>)}
      <T x={x0} y={yBot + 6.6} s={plain(c.start)} fill={DIM} size={2.5} />
      {dp ? (
        <g>
          <circle cx={dp[0]} cy={dp[1]} r={1.6} fill={GOAL} opacity={0.25} />
          <circle cx={dp[0]} cy={dp[1]} r={0.85} fill={GOAL} />
        </g>
      ) : null}
    </svg>
  );
};

// ---- IDA*: 한도별 막대(왼쪽) + 실제 trace 트리(오른쪽) + 찾은 크로스 경로(아래) ----
// st (움직이는 버전): { prog[3], cur, alpha, path, bump } — 없으면 정지판 (모두 끝난 상태)
export const IdaFig = ({ ida, color, st = null }) => {
  const Wd = 76;
  const Hd = 50;
  const bx = 12;
  const bw = 15;
  const maxV = Math.max(...ida.bars.map((b) => b.max));
  const prog = st ? st.prog : ida.bars.map(() => 1);
  const alpha = st ? st.alpha : 1;
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  // 트리 (오른쪽)
  const cur = st ? st.cur : ida.bars.length - 1;
  const tree = TREES[cur];
  const R = 13.6;
  const cx = Wd - R - 0.8;
  const cy = R + 0.8;
  const k = Math.round(tree.segs.length * prog[cur]);
  const pathOn = st ? st.path > 0 : true;
  const tp = treePaths({ ...tree, segs: tree.segs.map((s) => (pathOn ? s : { ...s, path: false })) }, k, R / TREE_DEPTH, cx, cy);
  const pathOp = st ? st.path : 1;
  const treeLabel = [...ida.bars[cur].label, ...ida.treeHead];
  // 경로 (아래)
  const py = 44.2;
  const step = (Wd - 6) / (ida.path.length - 1 || 1);
  return (
    <svg viewBox={`0 0 ${Wd} ${Hd}`} width={mm(76)} height={mm(76 * Hd / Wd)} style={{ display: 'block' }}>
      <T x={0} y={2.4} s={plain(ida.unit)} size={2.5} fill={DIM} />
      {ida.bars.map((b, i) => {
        const y = 4.2 + i * 6.6;
        const w = Math.max(0.6, (b.max / maxV) * bw) * prog[i];
        const done = prog[i] >= 1;
        const val = st && !done ? fmt(b.max * prog[i]) : b.visited.t;
        return (
          <g key={i}>
            <text x={0} y={y + 3.3} fontSize={3.1} fontWeight={700} fill={FG} fontFamily={SANS}>{plain(b.label)}</text>
            <rect x={bx} y={y + 0.5} width={bw} height={3.8} fill={LINE} opacity={0.55} />
            <rect x={bx} y={y + 0.5} width={w} height={3.8} fill={b.found ? color : '#5d6f95'} opacity={alpha} />
            <text x={bx + bw + 1.2} y={y + 3.3} fontSize={2.7} fontFamily={MONO} fill={FG} opacity={prog[i] > 0 ? alpha : 0}>
              <tspan fontWeight={700} data-fact={done ? 'visited' + i : undefined}>{val}</tspan>
              <tspan fill={b.found ? GOAL : DIM} fontWeight={b.found ? 700 : 400} fontFamily={SANS} opacity={done ? 1 : 0}>{' ' + plain(b.found ? ida.found : ida.none)}</tspan>
            </text>
          </g>
        );
      })}
      {/* 범례 */}
      {[[FG, 0.55, ida.legend[0], 0, 26.6], [PRUNE, 0.9, ida.legend[1], 9, 26.6], [GOAL, 1, ida.legend[2], 0, 30.4]].map(([c, o, s, x, y], i) => (
        <g key={i}>
          <line x1={x} x2={x + 2.4} y1={y - 0.9} y2={y - 0.9} stroke={c} strokeOpacity={o} strokeWidth={0.6} />
          <T x={x + 3.1} y={y} s={plain(s)} size={2.5} fill={DIM} />
        </g>
      ))}
      {/* 트리 */}
      <circle cx={cx} cy={cy} r={R + 0.4} fill="none" stroke={LINE} strokeWidth={0.15} />
      <g opacity={alpha}>
        <path d={tp.ex} stroke={FG} strokeOpacity={0.5} strokeWidth={0.12} fill="none" />
        <path d={tp.pr} stroke={PRUNE} strokeOpacity={0.75} strokeWidth={0.1} fill="none" />
        <path d={tp.pa} stroke={GOAL} strokeWidth={0.45} strokeLinecap="round" fill="none" opacity={pathOp} />
        <circle cx={cx} cy={cy} r={0.55} fill={FG} />
      </g>
      <T x={cx} y={cy + R + 3.2} s={plain(treeLabel)} anchor="middle" size={2.5} fill={DIM} />
      {st && st.bump > 0 ? <T x={cx} y={cy + 1.2} s={plain(ida.bump)} anchor="middle" size={3.2} weight={700} fill={GOAL} mono opacity={st.bump} /> : null}
      {/* 찾은 크로스 */}
      <T x={0} y={py - 6.6} s={plain(ida.pathHead)} size={2.9} weight={700} />
      {ida.path.map((n, i) => {
        const x = 3 + i * step;
        const show = st ? (st.path > 0 && i / (ida.path.length - 1) <= st.path + 1e-6 ? alpha : 0) : 1;
        return (
          <g key={i} opacity={show}>
            {i ? <line x1={x - step + 2.6} y1={py + 3} x2={x - 2.6} y2={py + 3} stroke={color} strokeWidth={0.4} /> : null}
            {i ? <T x={x - step / 2} y={py} s={n.move} anchor="middle" size={3.1} mono weight={700} /> : null}
            <circle cx={x} cy={py + 3} r={2.5} fill={n.goal ? GOAL : BG} stroke={n.goal ? GOAL : color} strokeWidth={0.4} />
            <T x={x} y={py + 4.1} s={n.h.t} anchor="middle" size={3} mono fill={n.goal ? BG : FG} weight={n.goal ? 700 : 400} />
          </g>
        );
      })}
    </svg>
  );
};

// ---- 16×2 LCD — '#' 는 실행 때마다 바뀌는 숫자 자리 (main.ino 의 %u/%lu) ----
export const Lcd = ({ rows, glow = 0 }) => (
  <div data-lcd style={{ background: LCD.frame, padding: `${mm(1.2)}px ${mm(1.4)}px`, borderRadius: 4, display: 'inline-block', boxShadow: glow > 0 ? `0 0 0 ${2 * glow}px ${ACC.green}` : 'none' }}>
    {rows.map((s, r) => {
      const t = s.slice(0, 16).padEnd(16, ' ');
      return (
        <div key={r} style={{ display: 'grid', gridTemplateColumns: `repeat(16, ${mm(3.1)}px)`, background: LCD.bg, borderTop: r ? `1px solid #3552c4` : 'none' }}>
          {[...t].map((ch, i) => (
            <span key={i} style={{ fontFamily: MONO, fontSize: ch === '#' ? pt(8) : pt(10), fontWeight: 700, color: ch === '#' ? LCD.dim : LCD.ink, textAlign: 'center', lineHeight: `${mm(4.8)}px`, whiteSpace: 'pre', borderRight: '1px solid #2a4bc0' }}>{ch === '#' ? '▮' : ch}</span>
          ))}
        </div>
      );
    })}
  </div>
);

// ---- QR (qrcode 모듈 행렬을 칸으로) ----
export const Qr = ({ qr, size, color = FG, bg = BG }) => {
  const n = qr.size;
  const q = 2; // 조용한 여백 칸
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.bits[y * n + x] === '1') d += `M${x + q} ${y + q}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${n + 2 * q} ${n + 2 * q}`} width={size} height={size} style={{ display: 'block', borderRadius: 4 }} shapeRendering="crispEdges">
      <rect width={n + 2 * q} height={n + 2 * q} fill={bg} />
      <path d={d} fill={color} />
    </svg>
  );
};

// ---- 경고 삼각형 ----
export const Warn = ({ color = FG }) => (
  <svg viewBox="0 0 10 9" width={mm(3.6)} height={mm(3.2)} style={{ verticalAlign: -mm(0.4), marginRight: 4 }}>
    <path d="M5 0.6 L9.5 8.4 H0.5 Z" fill="none" stroke={color} strokeWidth={0.9} strokeLinejoin="round" />
    <path d="M5 3.4 V5.8" stroke={color} strokeWidth={0.9} />
    <circle cx={5} cy={7.1} r={0.5} fill={color} />
  </svg>
);

export const FaceGrid = ({ size }) => (
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(3, ${size}px)`, gap: size * 0.15 }}>
    {['U', 'R', 'F', 'D', 'L', 'B'].map((k) => <i key={k} style={{ display: 'block', width: size, height: size, borderRadius: size * 0.15, background: CUBE[k] }} />)}
  </div>
);
