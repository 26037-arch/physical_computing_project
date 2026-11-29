//   착지: 넘어지며 앞(+y)으로 가던 운동량에 앞 모서리가 앞쪽 65.1° 경사(P02, 면 y = 28.5 + z/tan65.1°)를 β0 만큼 타고
//   올랐다가(뒤 모서리는 판 위) 중력으로 경사를 미끄러져 내려와 원래 자리(중심 y 0)에 앉는다. 경사 아래 폭 = 큐브 폭 57 이라
//   어디에 떨어져도 같은 자리로 돌아온다 → 뒤집기 오차가 누적되지 않는다. (β0 2.5° ≈ 경사 2.5 mm: 마찰·손실 없는
//   상한 추정 1.3 mm 의 약 2배로 보이게 키움)
const FT = __FT__;
const FL = { L0: 50.10, L1: 51.50, D0: 52.20, D1: 53.00, W0: 53.25, W1: 53.85, SLOW: 2, S_TOP: 63.3, TH_TOP: 65.1, Y_PIV: -28.3, TH_EQ: 65.0, WIG: 5 * 0.45,
  C: 57, SLOPE: 1 / Math.tan(65.1 * DEG), B0: 2.5, TUP: 0.10, TDN: 0.16, HOLD: 0.10,
  VA: 51.15, RHO: 1 / 8, RUP: 0.5, RDN: 0.6 };
FL.K = Math.sqrt(3 * 9.81 / (2 * Math.SQRT2 * 0.057)) / FL.SLOW; // 영상 시간 기준 (1/s)
function crankAt(t) { return t < FL.D0 ? 180 * clamp(lin(t, FL.L0, FL.L1)) : 180 * (1 - clamp(lin(t, FL.D0, FL.D1))); }
function traceAt(s) {
  if (s >= FT[FT.length - 1][0]) return { th: FL.TH_TOP, yf: FL.Y_PIV };
  let i = 1; while (i < FT.length - 1 && FT[i][0] < s) i++;
  const a = FT[i - 1], b = FT[i], u = clamp((s - a[0]) / (b[0] - a[0]));
  return { th: mix(a[1], b[1], u), yf: mix(a[2], b[2], u) };
}
function buildFall() { // 넘어가는 순간·낙하를 미리 적분, 슬로모션 시간표
  let lo = FL.L0, hi = FL.L1;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (linkage(crankAt(m)).s >= FL.S_TOP) hi = m; else lo = m; }
  const tTop = hi, h = 1e-3;
  const w0 = (traceAt(linkage(crankAt(tTop)).s).th - traceAt(linkage(crankAt(tTop - h)).s).th) / h * DEG; // 리프터가 준 각속도
  const K2 = FL.K * FL.K, dt = 1e-4, pts = [[0, FL.TH_TOP]];
  let phi = (FL.TH_TOP - FL.TH_EQ) * DEG, w = w0, tt = 0;
  while (tt < 1.5) {
    w += K2 * Math.sin(phi) * dt; phi += w * dt; tt += dt;
    if (phi >= (90 - FL.TH_EQ) * DEG) { pts.push([tt, 90]); break; }
    if (Math.round(tt / dt) % 10 === 0) pts.push([tt, FL.TH_EQ + phi / DEG]);
  }
  FL.tTop = tTop; FL.w0 = w0; FL.fall = pts; FL.tLand = tTop + tt;
  FL.tSeat = FL.tLand + FL.TUP + FL.TDN;
  // 슬로모션: 영상 시간 v → 기구 시간 m. VA 부터 속도를 1/8 로 줄여 착지·미끄럼이 끝난 뒤(tSeat + HOLD) 다시 1 로
  const dv = 5e-4, tab = [[FL.VA, FL.VA]]; let v = FL.VA, m = FL.VA, vc = null;
  while (true) {
    const up = eio(lin(v, FL.VA, FL.VA + FL.RUP)), dn = vc === null ? 1 : 1 - eio(lin(v, vc, vc + FL.RDN));
    m += (1 - (1 - FL.RHO) * up * dn) * dv; v += dv; tab.push([v, m]);
    if (vc === null && m >= FL.tSeat + FL.HOLD) vc = v;
    if (vc !== null && v >= vc + FL.RDN) break;
  }
  FL.tab = tab; FL.VC = vc; FL.VB = v; FL.EXTRA = v - m;
}
function mOf(v) { // 영상 시간 → 기구 시간
  const T = FL.tab; if (v <= T[0][0]) return v; if (v >= FL.VB) return v - FL.EXTRA;
  const i = Math.min(T.length - 2, Math.floor((v - T[0][0]) / 5e-4)), u = (v - T[i][0]) / (T[i + 1][0] - T[i][0]);
  return mix(T[i][1], T[i + 1][1], u);
}
function vOf(m) { // 기구 시간 → 영상 시간
  const T = FL.tab; if (m <= T[0][1]) return m; if (m >= T[T.length - 1][1]) return m + FL.EXTRA;
  let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const c = (lo + hi) >> 1; if (T[c][1] <= m) lo = c; else hi = c; }
  return mix(T[lo][0], T[hi][0], (m - T[lo][1]) / (T[hi][1] - T[lo][1] || 1));
}
const slopeYb = (b) => FL.C / 2 + FL.SLOPE * FL.C * Math.sin(b * DEG) - FL.C * Math.cos(b * DEG); // 앞 모서리가 경사 위일 때 뒤 모서리 y
function slopeBeta(t) { // 앞 경사를 타고 오른 기울기 β° (오를 때 감속, 내려올 때 등가속 후 자리에서 멈춤)
  const u = t - FL.tLand;
  if (u <= 0 || u >= FL.TUP + FL.TDN) return 0;
  if (u < FL.TUP) return FL.B0 * eout(u / FL.TUP);
  const d = (u - FL.TUP) / FL.TDN; return FL.B0 * (1 - d * d);
}
function flipPose(t) { // { th: 기울기°, yf: 피벗(넘어가는 축) 모서리 y }
  if (t < FL.tTop) return traceAt(linkage(crankAt(t)).s);
  if (t >= FL.tLand) {
    const b = slopeBeta(t), u = t - FL.tLand;
    return { th: 90 - b, yf: slopeYb(b) + (FL.Y_PIV + FL.C / 2) * (1 - eout(clamp(u / FL.TUP))) };
  }
  const u = t - FL.tTop, P = FL.fall;
  let i = 1; while (i < P.length - 1 && P[i][0] < u) i++;
  return { th: mix(P[i - 1][1], P[i][1], clamp((u - P[i - 1][0]) / (P[i][0] - P[i - 1][0]))), yf: FL.Y_PIV };
}
