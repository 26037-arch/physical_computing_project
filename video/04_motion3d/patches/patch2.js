const fs = require('fs'); let s = fs.readFileSync('app.js', 'utf8');
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) throw new Error('count ' + n + ' for: ' + a.slice(0, 80)); s = s.replace(a, b); }
// 조각 표시: 경사 P02
rep("robot.pieces.push({ w, m, lm, cen, hi: HIKEY[key] || null, inst });", "robot.pieces.push({ w, m, lm, cen, hi: HIKEY[key] || null, inst, slope: /^P02/.test(inst) });");
// 초기화: 시간표·길이·자막
rep("  buildFall(); window.FLIPINFO = { tTop: FL.tTop, tLand: FL.tLand, w0: FL.w0, n: FL.fall.length };",
"  buildFall(); P.len = LEN + FL.EXTRA;\n  SUBS_V = SUBS.map((x) => [vOf(x[0]), x[1] >= LEN ? P.len : vOf(x[1]), x[2]]);\n  SUBS_V.push([FL.VA + 0.65, FL.VB - 0.2, '끝에 붙어 있는 경사면은<br>뒤집으면서 생긴 오차가 누적되지 않도록 합니다.']); SUBS_V.sort((a, b) => a[0] - b[0]);\n  window.FLIPINFO = { tTop: FL.tTop, tLand: FL.tLand, tSeat: FL.tSeat, w0: FL.w0, VA: FL.VA, VC: FL.VC, VB: FL.VB, EXTRA: FL.EXTRA, len: P.len };");
rep("  RB.arc = makeArc(); RB.arrow = makeStraightArrow();", "  RB.arc = makeArc(); RB.arrow = makeStraightArrow(); RB.arrow2 = makeStraightArrow(0x7fe8c8);");
rep("function makeStraightArrow() {\n  const g = new THREE.Group(), mat = arrowMat(0xf3d29a);", "function makeStraightArrow(col = 0xf3d29a) {\n  const g = new THREE.Group(), mat = arrowMat(col);");
rep("function setStraight(k, from, dir, len) { // 큐브 국소 좌표\n  const u = RB.arrow.userData; u.mat.opacity = k; RB.arrow.visible = k > 0.001 && len > 1;",
    "function setStraight(k, from, dir, len, A = RB.arrow) { // 큐브 국소 좌표\n  const u = A.userData; u.mat.opacity = k; A.visible = k > 0.001 && len > 1;");
rep("  RB.arrow.position.copy(from); RB.arrow.quaternion.copy(q);", "  A.position.copy(from); A.quaternion.copy(q);");
// 자막 시간
rep("[44.3, 48.8, '후드가", "[44.3, 48.6, '후드가");
rep("[49.2, 54.0, '리프터가", "[48.9, 51.45, '리프터가");
rep("let sub = null; for (const s of SUBS) if (t >= s[0] - 0.01 && t <= s[1] + 0.01) sub = s;\n  if (sub) { setHTML($('subs'), sub[2]); const a = win(t, sub[0], sub[1], 0.22, 0.2); setO($('subs'), a, `translateY(${(1 - eout(lin(t, sub[0], sub[0] + 0.35))) * 10}px)`); }",
    "const tv = window.VNOW; let sub = null; for (const s of SUBS_V) if (tv >= s[0] - 0.01 && tv <= s[1] + 0.01) sub = s;\n  if (sub) { setHTML($('subs'), sub[2]); const a = win(tv, sub[0], sub[1], 0.22, 0.2); setO($('subs'), a, `translateY(${(1 - eout(lin(tv, sub[0], sub[0] + 0.35))) * 10}px)`); }");
// 강조색: 경사(민트), 슬로모션 동안 리프터 강조 줄임
rep("hiLift = win(t, 49.3, 53.9, 0.35, 0.45);", "hiLift = win(t, 49.3, 53.9, 0.35, 0.45) * (1 - 0.75 * slowK()), hiSlope = slopeK();");
rep("    const k = p.hi === 'cup' ? hiCup : p.hi === 'hood' ? hiHood : p.hi === 'lift' ? hiLift : 0, Hc = p.hi === 'lift' ? HI.amber : HI.blue;",
    "    const k = p.slope && hiSlope > 0 ? hiSlope : p.hi === 'cup' ? hiCup : p.hi === 'hood' ? hiHood : p.hi === 'lift' ? hiLift : 0, Hc = p.slope && hiSlope > 0 ? HI.mint : p.hi === 'lift' ? HI.amber : HI.blue;");
rep("amber: { c: new THREE.Color(0xe0b06a), o: 0.5, e: new THREE.Color(0xf3d29a), eo: 0.85 } };",
    "amber: { c: new THREE.Color(0xe0b06a), o: 0.5, e: new THREE.Color(0xf3d29a), eo: 0.85 }, mint: { c: new THREE.Color(0x4fd1a8), o: 0.55, e: new THREE.Color(0x9ff0d4), eo: 0.95 } };");
// 화살표
rep("  const la = win(t, 50.15, 52.6, 0.25, 0.5);", "  const la = win(t, 50.15, 51.3, 0.25, 0.2);");
rep("  // 카메라\n  if (!camRobot) makeRobotCam();\n  orbit(camRobot(t), 'z');",
`  { // 경사 화살표: 미끄러져 내려오는 동안, 경사면을 따라 아래로 (카메라 쪽 x −31.5, 큐브 중심 기준 z)
    const v = window.VNOW, ka = win(v, vOf(FL.tLand + FL.TUP * 0.7), vOf(FL.tSeat + FL.HOLD * 0.6), 0.3, 0.45);
    const zt = 17, zb = 1.5, sd = new THREE.Vector3(0, -FL.SLOPE, -1).normalize();
    setStraight(ka, new THREE.Vector3(-31.5, 28.5 + FL.SLOPE * zt + 1.2, zt - 28.5), sd, (zt - zb) / -sd.z, RB.arrow2);
  }
  // 카메라: 슬로모션 동안 옆에서 앞 경사 가까이
  if (!camRobot) makeRobotCam();
  { const c = camRobot(t), v = window.VNOW, ck = eio(lin(v, FL.VA - 0.15, FL.VA + 1.0)) * (1 - eio(lin(v, FL.VB - 1.1, FL.VB + 0.15)));
    if (ck > 0) {
      const tg = new THREE.Vector3(0, 14, 17).applyMatrix4(L2W), cl = { az: -188, el: 9, dist: 300, tx: tg.x, ty: tg.y, tz: tg.z, ox: 0, oy: 30 };
      for (const key in cl) c[key] = mix(c[key], cl[key], ck);
    }
    orbit(c, 'z'); }`);
// 설명선·글자
rep("{ on: win(t, 49.9, 53.7, 0.35, 0.3), p: RB.anchor.SG90,", "{ on: win(t, 49.9, 51.25, 0.35, 0.22), p: RB.anchor.SG90,");
rep("        { on: win(t, 49.9, 51.25, 0.35, 0.22), p: RB.anchor.SG90, dx: 250, dy: -130, t1: 'SG90', t2: '크랭크 0° → 180° · 리프터 66 mm' },",
    "        { on: win(t, 49.9, 51.25, 0.35, 0.22), p: RB.anchor.SG90, dx: 250, dy: -130, t1: 'SG90', t2: '크랭크 0° → 180° · 리프터 66 mm' },\n        { on: win(window.VNOW, FL.VA + 0.9, FL.VB - 0.5, 0.4, 0.4), p: slopeAnchor(), dx: -230, dy: -190 },");
rep("} else { setHTML(svg, ''); [0, 1, 2].forEach((i) => setO($('co' + i), 0)); }", "} else { setHTML(svg, ''); [0, 1, 2, 3].forEach((i) => setO($('co' + i), 0)); }");
rep("setText($('mcap'), caps[sec]);", "setText($('mcap'), slowK() > 0.5 ? '65.1° slopes · same seat after every flip' : caps[sec]); setText($('msim'), slowK() > 0.5 ? 'slow motion × 1/8' : 'simulation');");
rep("  for (let i = 0; i < 3; i++) { const e = document.createElement('div');", "  for (let i = 0; i < 4; i++) { const e = document.createElement('div');");
rep("$('co2').innerHTML = 'SG90<small>서보 · 크랭크로 리프터 밀기</small>';", "$('co2').innerHTML = 'SG90<small>서보 · 크랭크로 리프터 밀기</small>'; $('co3').innerHTML = 'P02 경사면 65.1°<small>기둥마다 2개 · 아래 폭 = 큐브 폭 57 mm</small>';");
// 시간 변환
rep("window.renderAt = function (t) {\n  renderer.clear();", "window.renderAt = function (v) {\n  window.VNOW = v; const t = mOf(v);\n  renderer.clear();");
rep("const L2W = new THREE.Matrix4()", `let SUBS_V = [];
function slowK() { const v = window.VNOW; return v === undefined ? 0 : eio(lin(v, FL.VA, FL.VA + FL.RUP)) * (1 - eio(lin(v, FL.VC, FL.VC + FL.RDN))); }
function slopeK() { const v = window.VNOW; return v === undefined ? 0 : win(v, FL.VA + 0.35, FL.VB - 0.3, 0.6, 0.6); }
function slopeAnchor() { // 앞(+y)·카메라 쪽(x<0) 경사 조각의 현재 중심
  let best = null, bs = -1e9; const cm = robot.groups.cup.matrix;
  for (const p of robot.pieces) { if (!p.slope) continue; const w = p.cen.clone().applyMatrix4(cm), l = w.clone().applyMatrix4(W2L); if (l.x > 0) continue; const sc = l.y + 0.01 * l.z; if (sc > bs) { bs = sc; best = w; } }
  return best || RB.CENTER;
}
const L2W = new THREE.Matrix4()`);
fs.writeFileSync('app.js', s); console.log('ok');
