// 큐브 풀이 로봇 V5H — 3D 모션 그래픽 영상. renderAt(t) 가 t 초의 한 장면을 결정적으로 그린다.
'use strict';
const D = window.DATA;
const W = 1920, H = 1080, LEN = 59.5;
const P = window.P = { len: LEN };

// ------------------------------------------------------------------ 보조 함수
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lin = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eout5 = (x) => 1 - Math.pow(1 - clamp(x), 5);
const ein = (x) => Math.pow(clamp(x), 3);
const eback = (x) => { x = clamp(x); const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const mix = (a, b, k) => a + (b - a) * k;
const win = (t, a, b, fi = 0.3, fo = 0.3) => Math.min(ease((t - a) / fi), ease((b - t) / fo));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const $ = (id) => document.getElementById(id);
const DEG = Math.PI / 180;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r()); }
const FACES = 'URFDLB';
const mname = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
const opp = (f) => (f + 3) % 6;
function setO(el, o, tf) { if (!(o > 0.001)) o = 0; el.style.opacity = o; el.style.visibility = o <= 0.001 ? 'hidden' : 'visible'; if (tf !== undefined) el.style.transform = tf; }
function setText(el, s) { if (el._t !== s) { el._t = s; el.textContent = s; } }
function setHTML(el, s) { if (el._h !== s) { el._h = s; el.innerHTML = s; } }

// Catmull-Rom 키프레임 (각 키: {t, ...값}) — 속도가 이어지는 카메라 경로
function track(keys) {
  return (t) => {
    if (t <= keys[0].t) return Object.assign({}, keys[0]);
    if (t >= keys[keys.length - 1].t) return Object.assign({}, keys[keys.length - 1]);
    let i = 0; while (t > keys[i + 1].t) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const u = (t - k1.t) / (k2.t - k1.t), out = {};
    const d1 = k2.t - k1.t, dA = k2.t - k0.t || d1, dB = k3.t - k1.t || d1;
    for (const key in k1) {
      if (key === 't') continue;
      const p0 = k0[key], p1 = k1[key], p2 = k2[key], p3 = k3[key];
      const m1 = i === 0 ? 0 : (p2 - p0) / dA * d1, m2 = i + 2 >= keys.length ? 0 : (p3 - p1) / dB * d1;
      const u2 = u * u, u3 = u2 * u;
      out[key] = (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
    }
    return out;
  };
}

// ------------------------------------------------------------------ 렌더러
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.setClearColor(0x05060a, 1); renderer.autoClear = false;
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 20000);
function orbit(c, up) { // c: {az, el, dist, tx, ty, tz, ox, oy}
  const az = c.az * DEG, el = c.el * DEG, r = c.dist;
  if (up === 'z') {
    camera.up.set(0, 0, 1);
    camera.position.set(c.tx + r * Math.cos(el) * Math.cos(az), c.ty + r * Math.cos(el) * Math.sin(az), c.tz + r * Math.sin(el));
  } else {
    camera.up.set(0, 1, 0);
    camera.position.set(c.tx + r * Math.cos(el) * Math.sin(az), c.ty + r * Math.sin(el), c.tz + r * Math.cos(el) * Math.cos(az));
  }
  camera.lookAt(c.tx, c.ty, c.tz);
  if (c.roll) camera.rotateZ(c.roll * DEG);
  camera.setViewOffset(W, H, c.ox || 0, c.oy || 0, W, H);
  camera.near = c.near || r / 50; camera.far = c.far || r * 40;
  camera.updateProjectionMatrix();
}
const _v = new THREE.Vector3();
function proj(v) { _v.copy(v).project(camera); return { x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H, z: _v.z }; }

// 배경 먼지 (별도 장면: 주 카메라와 같은 방향, 천천히 흐른다)
const dustScene = new THREE.Scene(), dustCam = new THREE.PerspectiveCamera(30, W / H, 0.5, 500);
{
  const r = rng(7), n = 1400, pos = new Float32Array(n * 3), al = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(gauss(r), gauss(r), gauss(r)).normalize().multiplyScalar(12 + r() * 110);
    pos.set([v.x, v.y, v.z], i * 3); al[i] = 0.25 + r() * 0.75;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(al, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 } },
    vertexShader: 'attribute float aA; varying float vA; uniform float uA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; float d=-mv.z; gl_PointSize=clamp(90./d,1.2,3.2); vA=aA*uA*clamp(1.2-d/120.,0.,1.); }',
    fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.55,.62,.78)*vA*.42*smoothstep(1.,.2,r),1.); }' });
  dustScene.add(new THREE.Points(g, m)); dustScene.userData.mat = m;
}

// ------------------------------------------------------------------ 큐브 모델 (큐비 26개, y 위)
const COLORS = { U: 0xf2d33c, D: 0xeeeee8, F: 0x1fae56, B: 0x2466d8, R: 0xd8283c, L: 0xf28a22 };
function rrShape(s, r) {
  const h = s / 2, sh = new THREE.Shape();
  sh.moveTo(-h + r, -h); sh.lineTo(h - r, -h); sh.quadraticCurveTo(h, -h, h, -h + r); sh.lineTo(h, h - r); sh.quadraticCurveTo(h, h, h - r, h);
  sh.lineTo(-h + r, h); sh.quadraticCurveTo(-h, h, -h, h - r); sh.lineTo(-h, -h + r); sh.quadraticCurveTo(-h, -h, -h + r, -h); return sh;
}
function roundedBox(s, r) {
  const g = new THREE.ExtrudeGeometry(rrShape(s - 2 * r, r * 0.8), { depth: s - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 3 });
  g.translate(0, 0, -(s - 2 * r) / 2); g.computeVertexNormals(); return g;
}
const AXV = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const FACE_AX = [['y', 1], ['x', 1], ['z', 1], ['y', -1], ['x', -1], ['z', -1]];
const mvInfo = (m) => { const f = (m / 3) | 0, n = m % 3 + 1, [ax, s] = FACE_AX[f]; return { ax, layer: s, ang: -s * (n === 3 ? -1 : n) * Math.PI / 2 }; };
function buildCube() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshPhongMaterial({ color: 0x0a0b0e, shininess: 40, specular: 0x1c1f26 });
  const bodyGeo = roundedBox(0.97, 0.075), stGeo = new THREE.ShapeGeometry(rrShape(0.82, 0.11), 4);
  const cubies = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    const obj = new THREE.Group(), st = [];
    obj.add(new THREE.Mesh(bodyGeo, bodyMat));
    const add = (f, nx, ny, nz) => {
      const mat = new THREE.MeshPhongMaterial({ color: COLORS[f], shininess: 90, specular: 0x333333 });
      const m = new THREE.Mesh(stGeo, mat); m.position.set(nx, ny, nz).multiplyScalar(0.4865); m.lookAt(nx * 2, ny * 2, nz * 2);
      obj.add(m); st.push({ mat, base: new THREE.Color(COLORS[f]) });
    };
    if (x === 1) add('R', 1, 0, 0); if (x === -1) add('L', -1, 0, 0);
    if (y === 1) add('U', 0, 1, 0); if (y === -1) add('D', 0, -1, 0);
    if (z === 1) add('F', 0, 0, 1); if (z === -1) add('B', 0, 0, -1);
    root.add(obj);
    cubies.push({ obj, home: new THREE.Vector3(x, y, z), pos: new THREE.Vector3(), q: new THREE.Quaternion(), st });
  }
  return { root, cubies };
}
const _q = new THREE.Quaternion();
function applyMove(C, m) {
  const { ax, layer, ang } = mvInfo(m); _q.setFromAxisAngle(AXV[ax], ang);
  for (const c of C.cubies) {
    if (Math.round(c.pos[ax]) !== layer) continue;
    c.pos.applyQuaternion(_q); c.pos.set(Math.round(c.pos.x), Math.round(c.pos.y), Math.round(c.pos.z)); c.q.premultiply(_q);
  }
}
function cubeState(C, seq, k) { for (const c of C.cubies) { c.pos.copy(c.home); c.q.identity(); } for (let i = 0; i < k && i < seq.length; i++) applyMove(C, seq[i]); }
function cubePose(C, seq, k, p, angOverride) { // k 수 완료 + seq[k] 를 p 만큼
  cubeState(C, seq, k);
  let cur = null;
  if (p > 0 && k < seq.length) { cur = mvInfo(seq[k]); _q.setFromAxisAngle(AXV[cur.ax], angOverride !== undefined ? angOverride : cur.ang * p); }
  for (const c of C.cubies) {
    c.obj.position.copy(c.pos); c.obj.quaternion.copy(c.q); c.obj.scale.setScalar(1);
    if (cur && Math.round(c.pos[cur.ax]) === cur.layer) { c.obj.position.applyQuaternion(_q); c.obj.quaternion.premultiply(_q); }
  }
}
const isHome = (c) => c.pos.equals(c.home) && (Math.abs(c.home.x) + Math.abs(c.home.y) + Math.abs(c.home.z) === 1 || Math.abs(c.q.w) > 0.999);

// ------------------------------------------------------------------ 장면 1: 큐브 (제목 + CFOP)
const sceneCube = new THREE.Scene();
sceneCube.add(new THREE.HemisphereLight(0xdfe8ff, 0x10121a, 0.55));
{ const k = new THREE.DirectionalLight(0xffffff, 0.75); k.position.set(4, 7, 6); sceneCube.add(k);
  const f = new THREE.DirectionalLight(0x9fb8ff, 0.35); f.position.set(-6, 2, -3); sceneCube.add(f);
  const b = new THREE.DirectionalLight(0xffffff, 0.25); b.position.set(-2, -4, 5); sceneCube.add(b); }
const CUBE1 = buildCube();
const cubeHolder = new THREE.Group(); cubeHolder.add(CUBE1.root); sceneCube.add(cubeHolder);
const SCR = D.scramble, SOL = D.all, SEQ1 = SCR.concat(SOL);
// 바닥: 동심원 + 방사선 격자 (가장자리로 갈수록 사라짐)
function polarGrid(rMax, rings, spokes, col) {
  const pos = [], colr = [], c = new THREE.Color(col);
  const push = (x, z, k) => { pos.push(x, 0, z); colr.push(c.r * k, c.g * k, c.b * k); };
  const fall = (r) => Math.pow(clamp(1 - r / rMax), 1.6);
  for (let i = 1; i <= rings; i++) { const r = rMax * i / rings; for (let j = 0; j < 128; j++) { const a0 = j / 128 * 2 * Math.PI, a1 = (j + 1) / 128 * 2 * Math.PI; push(r * Math.cos(a0), r * Math.sin(a0), fall(r)); push(r * Math.cos(a1), r * Math.sin(a1), fall(r)); } }
  for (let j = 0; j < spokes; j++) { const a = j / spokes * 2 * Math.PI; for (let s = 0; s < 12; s++) { const r0 = rMax * s / 12, r1 = rMax * (s + 1) / 12; push(r0 * Math.cos(a), r0 * Math.sin(a), fall(r0)); push(r1 * Math.cos(a), r1 * Math.sin(a), fall(r1)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
}
const floor1 = polarGrid(9, 9, 36, 0x3a4560); floor1.position.y = -2.05; sceneCube.add(floor1);
const pool = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(120,150,210,0.55)'); gr.addColorStop(0.45, 'rgba(70,95,150,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.y = -2.04; sceneCube.add(m); return m;
})();
// 단계 완료 파동 (얇은 고리)
const rings1 = [];
for (let i = 0; i < 8; i++) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.992, 1, 200), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; sceneCube.add(m); rings1.push(m);
}
// 제목 큐비 날아오기 (결정적 난수)
const FLY = CUBE1.cubies.map((c, i) => {
  const r = rng(100 + i), dir = c.home.clone().add(new THREE.Vector3(gauss(r) * 0.5, gauss(r) * 0.5, gauss(r) * 0.5)).normalize();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), (1 + r()) * Math.PI);
  return { off: dir.multiplyScalar(5 + r() * 5), q, delay: 0.05 + c.home.length() * 0.12 + r() * 0.25 };
});
const _qa = new THREE.Quaternion();

// CFOP 시간표: 단계 사이 쉼
const STAGES = D.stages.map((s) => s.name);
const SOLST = []; { const out = []; D.stages.forEach((s, si) => s.moves.forEach((m) => { const l = out[out.length - 1]; if (l && ((l.m / 3) | 0) === ((m / 3) | 0)) { const n = ((l.m % 3 + 1) + (m % 3 + 1)) % 4; if (n === 0) out.pop(); else l.m = ((m / 3) | 0) * 3 + n - 1; } else out.push({ m, s: si }); })); out.forEach((o) => SOLST.push(o.s)); }
const CF = { t0: 5.75, t1: 13.15, pause: 0.24 };
const CFT = []; {
  const nP = STAGES.length - 1, slot = (CF.t1 - CF.t0 - nP * CF.pause) / SOL.length; let t = CF.t0;
  SOL.forEach((m, j) => { if (j > 0 && SOLST[j] !== SOLST[j - 1]) t += CF.pause; CFT.push({ t, d: slot * 0.88 }); t += slot; });
}
const stageEnd = STAGES.map((_, si) => { let last = -1; SOLST.forEach((s, j) => { if (s === si) last = j; }); return last; });
// 섞기: 1.55 s ~ 4.35 s
const SC = { t0: 1.55, slot: 0.138 };
const LIT = []; for (let k = 0; k <= SEQ1.length; k++) { cubeState(CUBE1, SEQ1, k); LIT.push(CUBE1.cubies.map((c) => (isHome(c) ? 1 : 0))); }
cubeState(CUBE1, SEQ1, SEQ1.length);
if (!CUBE1.cubies.every(isHome)) window.ERR = 'cube model does not solve';
function cfopIndex(t) { // → {k (완료 수), p}
  let k = 0; while (k < CFT.length && t >= CFT[k].t + CFT[k].d) k++;
  const p = k < CFT.length ? clamp((t - CFT[k].t) / CFT[k].d) : 0; return { k, p };
}

// ------------------------------------------------------------------ 장면 2: 탐색 나무 (무차별 + IDA*)
const sceneTree = new THREE.Scene();
const RR = 11, HH = 4.6;
const polar = (d, a, dr = 0, dy = 0) => new THREE.Vector3((RR * d + dr) * Math.cos(a), -HH * d + dy, (RR * d + dr) * Math.sin(a));
const PT_VS = `
attribute float aT; attribute float aIt; attribute float aR; attribute vec3 aCol; attribute float aSize;
uniform float uTime, uAlpha, uCollapse, uDissolve, uWarm, uPop; uniform vec3 uGhost; uniform vec3 uRoot;
varying vec3 vCol; varying float vA;
void main(){
  float age = uTime - aT; float on = clamp(age / 0.22, 0., 1.);
  float g = aIt < 0.5 ? uGhost.x : (aIt < 1.5 ? uGhost.y : uGhost.z);
  float ds = smoothstep(aR, aR + 0.12, uDissolve);
  vec3 p = position * (1. + 0.35 * ds);
  p = mix(p, uRoot, uCollapse);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  float flash = (1. - on) * step(0., age) * uPop;
  gl_PointSize = aSize * (1. + 2.2 * flash) * (1. - 0.6 * uCollapse);
  vCol = mix(aCol, vec3(.95, .78, .36), uWarm) + flash * .6;
  vA = step(0., age) * mix(.35, 1., on) * g * uAlpha * (1. - ds);
}`;
const PT_FS = `varying vec3 vCol; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .15, r); gl_FragColor = vec4(vCol * vA * a, 1.); }`;
const LN_VS = `
attribute float aT; attribute float aIt; attribute float aR; attribute vec3 aCol;
uniform float uTime, uAlpha, uCollapse, uDissolve, uWarm; uniform vec3 uGhost; uniform vec3 uRoot;
varying vec3 vCol; varying float vA;
void main(){
  float age = uTime - aT; float on = clamp(age / 0.3, 0., 1.);
  float g = aIt < 0.5 ? uGhost.x : (aIt < 1.5 ? uGhost.y : uGhost.z);
  float ds = smoothstep(aR, aR + 0.12, uDissolve);
  vec3 p = position * (1. + 0.35 * ds); p = mix(p, uRoot, uCollapse);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  vCol = mix(aCol, vec3(.95, .78, .36), uWarm); vA = step(0., age) * on * g * uAlpha * (1. - ds);
}`;
const LN_FS = `varying vec3 vCol; varying float vA; void main(){ gl_FragColor = vec4(vCol * vA, 1.); }`;
function treeMat(vs, fs) {
  return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 }, uCollapse: { value: 0 }, uDissolve: { value: 0 }, uWarm: { value: 0 }, uPop: { value: 1 },
      uGhost: { value: new THREE.Vector3(1, 1, 1) }, uRoot: { value: new THREE.Vector3() } } });
}
function treeGeom(rows, withSize) { // rows: {p, t, it, r, col, size}
  const n = rows.length, pos = new Float32Array(n * 3), aT = new Float32Array(n), aIt = new Float32Array(n), aR = new Float32Array(n), aCol = new Float32Array(n * 3), aS = new Float32Array(n);
  rows.forEach((o, i) => { pos.set([o.p.x, o.p.y, o.p.z], i * 3); aT[i] = o.t; aIt[i] = o.it || 0; aR[i] = o.r || 0; aCol.set(o.col, i * 3); aS[i] = o.size || 2; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 1)); g.setAttribute('aIt', new THREE.BufferAttribute(aIt, 1));
  g.setAttribute('aR', new THREE.BufferAttribute(aR, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(aCol, 3)); if (withSize) g.setAttribute('aSize', new THREE.BufferAttribute(aS, 1));
  return g;
}
// 깊이 고리 (얇은 원) 1..7
const depthRings = [];
for (let d = 1; d <= 7; d++) {
  const pts = []; for (let j = 0; j <= 256; j++) { const a = j / 256 * 2 * Math.PI; pts.push(polar(d, a)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8090b0, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  sceneTree.add(l); depthRings.push(l);
}
// 무차별 대입: 깊이 1~3 실제 나무 + 4~7 표본
const BF = { td: [14.75, 15.3, 15.85, 16.45, 17.1, 17.8, 18.55], dur: [0.35, 0.45, 0.55, 0.6, 0.7, 0.75, 1.0], cnt: D.brute };
const bfPts = [], bfSeg = [];
{
  const r = rng(11);
  const colD = (d) => { const k = [1, 1, .95, .8, .5, .4, .33, .28][d]; return [0.62 * k, 0.68 * k, 0.8 * k]; };
  const rec = (d, a0, a1, last, pp) => {
    const kids = []; for (let m = 0; m < 18; m++) { const f = (m / 3) | 0; if (f === last) continue; if (last >= 0 && f === opp(last) && f < last) continue; kids.push(m); }
    kids.forEach((m, i) => {
      const b0 = a0 + (a1 - a0) * i / kids.length, b1 = a0 + (a1 - a0) * (i + 1) / kids.length, a = (b0 + b1) / 2;
      const p = polar(d + 1, a), t = BF.td[d] + BF.dur[d] * r(), rr = 0.05 + 0.9 * r();
      bfPts.push({ p, t, r: rr, col: colD(d + 1).map((x) => x * (d === 2 ? 0.6 : 1)), size: d === 0 ? 4.5 : d === 1 ? 3.2 : 2.2 });
      const lk = [0.55, 0.22, 0.06][d]; bfSeg.push({ p: pp, t, r: rr, col: colD(d + 1).map((x) => x * lk) }, { p, t, r: rr, col: colD(d + 1).map((x) => x * lk) });
      if (d + 1 < 3) rec(d + 1, b0, b1, (m / 3) | 0, p);
    });
  };
  rec(0, 0, 2 * Math.PI, -1, new THREE.Vector3());
  const N = [0, 0, 0, 0, 7000, 12000, 17000, 24000];
  for (let d = 4; d <= 7; d++) for (let i = 0; i < N[d]; i++) {
    const a = r() * 2 * Math.PI, p = polar(d, a, gauss(r) * (1.2 + d * 0.35), gauss(r) * (0.6 + d * 0.25)), u = r();
    bfPts.push({ p, t: BF.td[d - 1] + BF.dur[d - 1] * Math.pow(u, 0.7), r: 0.05 + 0.9 * r(), col: colD(d), size: 2.0 });
  }
}
const bfMatP = treeMat(PT_VS, PT_FS), bfMatL = treeMat(LN_VS, LN_FS);
sceneTree.add(new THREE.Points(treeGeom(bfPts, true), bfMatP));
sceneTree.add(new THREE.LineSegments(treeGeom(bfSeg, false), bfMatL));

// IDA*: 실제 탐색 기록 5,797 노드. 위치 = 방문 나무(트라이)에서 잎 수에 비례한 부채꼴
const IDA = { win: [[21.55, 23.7], [24.05, 29.35], [29.7, 31.75]], goal: [31.75, 32.95] };
const NODES = D.cross.nodes, ITERS = D.cross.iters;
const trie = [{ kids: new Map(), d: 0, leaves: 0 }], visTrie = new Int32Array(NODES.length);
NODES.forEach((n, i) => {
  const pt = n[0] < 0 ? 0 : visTrie[n[0]];
  let id = trie[pt].kids.get(n[1]);
  if (id === undefined) { id = trie.length; trie.push({ kids: new Map(), d: n[2], leaves: 0, m: n[1] }); trie[pt].kids.set(n[1], id); }
  visTrie[i] = id;
});
(function leaves(id) { const t = trie[id]; if (!t.kids.size) { t.leaves = 1; return 1; } let s = 0; for (const k of [...t.kids.keys()].sort((a, b) => a - b)) s += leaves(t.kids.get(k)); t.leaves = Math.pow(s, 0.8); return t.leaves; })(0);
(function place(id, a0, a1) {
  const t = trie[id]; t.a = (a0 + a1) / 2; t.pos = id === 0 ? new THREE.Vector3() : polar(t.d, t.a);
  const ks = [...t.kids.keys()].sort((a, b) => a - b), tot = ks.reduce((s, k) => s + trie[t.kids.get(k)].leaves, 0);
  let a = a0; for (const k of ks) { const c = trie[t.kids.get(k)], w = (a1 - a0) * c.leaves / tot; place(t.kids.get(k), a, a + w); a += w; }
})(0, -Math.PI * 0.5, Math.PI * 1.5);
const NT = new Float32Array(NODES.length), NIT = new Int8Array(NODES.length);
ITERS.forEach((it, k) => { const N = it.end - it.start, [a, b] = IDA.win[k]; for (let j = 0; j < N; j++) { NT[it.start + j] = a + (b - a) * Math.pow((j + 1) / N, 0.62); NIT[it.start + j] = k; } });
const idaPts = [], idaSeg = [];
{
  const r = rng(21);
  NODES.forEach((n, i) => {
    const pr = n[4] === 1, col = pr ? [0.95, 0.27, 0.32] : [0.82, 0.86, 0.95], p = trie[visTrie[i]].pos;
    const pp = n[0] < 0 ? new THREE.Vector3() : trie[visTrie[n[0]]].pos, rr = r();
    idaPts.push({ p, t: NT[i], it: NIT[i], r: rr, col, size: pr ? 3.2 : 3.6 });
    const lc = pr ? [0.7, 0.18, 0.22] : [0.42, 0.46, 0.55];
    idaSeg.push({ p: pp, t: NT[i], it: NIT[i], r: rr, col: lc }, { p, t: NT[i], it: NIT[i], r: rr, col: lc });
  });
}
const idaMatP = treeMat(PT_VS, PT_FS), idaMatL = treeMat(LN_VS, LN_FS);
sceneTree.add(new THREE.LineSegments(treeGeom(idaSeg, false), idaMatL));
sceneTree.add(new THREE.Points(treeGeom(idaPts, true), idaMatP));
const PRUNED_CUM = new Int32Array(NODES.length + 1); NODES.forEach((n, i) => { PRUNED_CUM[i + 1] = PRUNED_CUM[i] + n[4]; });
// 목표 경로 (노란 관)
const GOAL = D.cross.goal, goalPts = [new THREE.Vector3()].concat(GOAL.map((i) => trie[visTrie[i]].pos));
const goalPath = new THREE.CurvePath(); for (let i = 0; i + 1 < goalPts.length; i++) goalPath.add(new THREE.LineCurve3(goalPts[i], goalPts[i + 1]));
const goalTube = new THREE.Mesh(new THREE.TubeGeometry(goalPath, 280, 0.32, 8, false), new THREE.MeshBasicMaterial({ color: 0xf0c75e, transparent: true, depthTest: false, depthWrite: false }));
sceneTree.add(goalTube); const goalIdx = goalTube.geometry.index.count;
const goalDots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(goalPts), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uN: { value: 0 }, uA: { value: 1 } },
  vertexShader: 'uniform float uN; varying float vA; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); float i=float(gl_VertexID); vA=clamp(uN-i,0.,1.); gl_PointSize=13.+10.*(1.-clamp(uN-i-0.3,0.,1.))*step(0.01,vA); }',
  fragmentShader: 'varying float vA; uniform float uA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.83,.42)*vA*uA*smoothstep(1.,.1,r),1.); }' }));
sceneTree.add(goalDots);
// 한도(bound) 고리
const bndRing = (() => {
  const pts = []; for (let j = 0; j <= 256; j++) { const a = j / 256 * 2 * Math.PI; pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x9fc6ff, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.MeshBasicMaterial({ color: 0x3b6db8, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(l); g.add(disc); sceneTree.add(g); g.userData = { l, disc }; return g;
})();
// 뿌리 빛점
const rootDot = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uA: { value: 1 }, uS: { value: 14 } },
  vertexShader: 'uniform float uS; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=uS; }',
  fragmentShader: 'uniform float uA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.95,.85)*uA*smoothstep(1.,0.,r),1.); }' }));
sceneTree.add(rootDot);

// ------------------------------------------------------------------ 장면 3: 로봇 (유리 재질, mm, Z 위)
const sceneRobot = new THREE.Scene();
sceneRobot.add(new THREE.AmbientLight(0xffffff, 0.55));
{ const s = new THREE.DirectionalLight(0xffffff, 0.75); s.position.set(-0.6, -1, 1.4); sceneRobot.add(s);
  const s2 = new THREE.DirectionalLight(0xbfd4ff, 0.35); s2.position.set(1, 0.8, 0.3); sceneRobot.add(s2); }
const GLASS = { c: new THREE.Color(0x7d91ab), o: 0.085 }, EDGE = { c: new THREE.Color(0xaebfd6), o: 0.34 };
const HI = { blue: { c: new THREE.Color(0x5aa3ec), o: 0.42, e: new THREE.Color(0x9ccaf5), eo: 0.78 }, amber: { c: new THREE.Color(0xe0b06a), o: 0.5, e: new THREE.Color(0xf3d29a), eo: 0.85 }, mint: { c: new THREE.Color(0x4fd1a8), o: 0.55, e: new THREE.Color(0x9ff0d4), eo: 0.95 } };
const robot = { root: new THREE.Group(), groups: {}, pieces: [] };
sceneRobot.add(robot.root);
const M4 = (a) => new THREE.Matrix4().fromArray(a);
function meshGeom(md) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(md.positions, 3)); g.setIndex(md.indices); return g; }
function pieceGeom(p) {
  if (p.finished_mesh) return meshGeom(p.finished_mesh);
  const s = new THREE.Shape(p.outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const h of p.holes) { const pa = new THREE.Path(); pa.absarc(h.c[0], h.c[1], h.d / 2, 0, Math.PI * 2, true); s.holes.push(pa); }
  for (const c of p.cutouts) s.holes.push(new THREE.Path(c.map(([u, v]) => new THREE.Vector2(u, v))));
  return new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false, curveSegments: 16 });
}
function fin(g, m) { g.applyMatrix4(M4(m)); const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; }
const HIKEY = { cup: 'cup', NEMA17: 'cup', hood: 'hood', MG996R: 'hood', lifter: 'lift', crank: 'lift', link: 'lift', SG90: 'lift' };
let RB = null;
function addPiece(geom, motion, inst) {
  const m = new THREE.MeshLambertMaterial({ color: GLASS.c.clone(), transparent: true, opacity: GLASS.o, depthWrite: false, side: THREE.DoubleSide });
  const lm = new THREE.LineBasicMaterial({ color: EDGE.c.clone(), transparent: true, opacity: EDGE.o, depthWrite: false });
  geom.computeBoundingBox(); const cen = geom.boundingBox.getCenter(new THREE.Vector3());
  const w = new THREE.Group(); w.add(new THREE.Mesh(geom, m)); w.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 28), lm));
  const key = motion === 'fixed' ? inst : motion;
  const grp = ['cup', 'hood', 'lifter', 'crank', 'link'].includes(motion) ? motion : 'base';
  robot.groups[grp].add(w);
  robot.pieces.push({ w, m, lm, cen, hi: HIKEY[key] || null, inst, slope: /^P02/.test(inst) });
}

// 로봇 안의 큐브: CUBE 행렬(중심) → 들기/넘기기 → 컵 회전 → 모델(y→z, 19 mm)
const CUBE2 = buildCube();
const cubeRoot = new THREE.Group(), cubeLift = new THREE.Group(), cubeTurn = new THREE.Group(), cubeModel = new THREE.Group();
cubeRoot.add(cubeLift); cubeLift.add(cubeTurn); cubeTurn.add(cubeModel); cubeModel.add(CUBE2.root);
cubeModel.rotation.x = Math.PI / 2; cubeModel.scale.setScalar(19);
const SEQ2 = [11, 9]; // D' (처음 어긋남) → D (후드가 잡고 컵이 돌려 맞춤)
const LK = { SERVO: [-82.98196629359688, 81.07578676881421], D: [-0.4383711467890774, 0.898794046299167], N: [0.898794046299167, 0.4383711467890774], R: 33, LINK: 70, B0: [-37.8297381743219, -11.5], PIN0: [-68.51571844955733, 51.4155832409417] };
function linkage(th) {
  const a = th * DEG, ax = -LK.R * Math.cos(a), la = LK.R * Math.sin(a);
  const pin = [LK.SERVO[0] + ax * LK.D[0] + la * LK.N[0], LK.SERVO[1] + ax * LK.D[1] + la * LK.N[1]];
  const s = LK.LINK + LK.R + ax - Math.sqrt(LK.LINK * LK.LINK - la * la);
  return { s, pin, B: [LK.B0[0] + s * LK.D[0], LK.B0[1] + s * LK.D[1]] };
}
// 뒤집기(FLIP) 실제 운동 — 펌웨어 mechanism.h 순서·시간을 2배 느리게:
//   크랭크 0→180° 등각속(LIFT_UP_MS 700) → 정착(FLIP_SETTLE_MS 350) → 180→0°(LIFT_DOWN_MS 400) → 후드 60° + 컵 중심 맞춤 +5/−10/+5 스텝
// 큐브: 선반이 뒤 아래 모서리를 슬롯 방향 D 로 밀어 올리고 앞 모서리는 판 위를 뒤로 미끄러진다
//   (models/robot_v5h/kinematic_checks.json flip_trace: [리프터 s, 기울기 θ°, 앞 모서리 y]).
//   θ 65.1°(s 63.3)에서 무게중심이 피벗 y −28.3 을 넘으면 그 모서리 둘레로 쓰러진다: φ'' = k² sin φ,
//   k² = 3g / (2√2 a) (변 a 57 mm 정육면체의 모서리 둘레 관성), 기울기 20° 라 φ = θ − 65°.
//   착지: 넘어지며 앞(+y)으로 가던 운동량에 앞 모서리가 앞쪽 65.1° 경사(P02, 면 y = 28.5 + z/tan65.1°)를 β0 만큼 타고
//   올랐다가(뒤 모서리는 판 위) 중력으로 경사를 미끄러져 내려와 원래 자리(중심 y 0)에 앉는다. 경사 아래 폭 = 큐브 폭 57 이라
//   어디에 떨어져도 같은 자리로 돌아온다 → 뒤집기 오차가 누적되지 않는다. (β0 6° = 경사 위 6 mm 는 보이도록 고른
//   오차 예시: 착지 운동량만으로는 마찰·손실 없이 1.3 mm 정도. 경사 높이 12.9 mm 안의 오차는 같은 원리로 돌아온다)
const FT = [[0, 0, 28.5], [7.3, 0.1, 28.5], [8.3, 1, 28], [9.3, 1.9, 27.6], [10.3, 2.8, 27.1], [11.3, 3.8, 26.6], [12.3, 4.7, 26.1], [13.3, 5.6, 25.6], [14.3, 6.6, 25], [15.3, 7.5, 24.5], [16.3, 8.4, 23.9], [17.3, 9.4, 23.3], [18.3, 10.3, 22.7], [19.3, 11.3, 22.1], [20.3, 12.2, 21.5], [21.3, 13.2, 20.9], [22.3, 14.1, 20.2], [23.3, 15.1, 19.5], [24.3, 16, 18.9], [25.3, 17, 18.2], [26.3, 18, 17.4], [27.3, 19, 16.7], [28.3, 19.9, 15.9], [29.3, 20.9, 15.2], [30.3, 21.9, 14.4], [31.3, 22.9, 13.6], [32.3, 23.9, 12.7], [33.3, 25, 11.9], [34.3, 26, 11], [35.3, 27, 10.1], [36.3, 28.1, 9.2], [37.3, 29.1, 8.3], [38.3, 30.2, 7.3], [39.3, 31.3, 6.4], [40.3, 32.4, 5.4], [41.3, 33.5, 4.4], [42.3, 34.6, 3.3], [43.3, 35.7, 2.2], [44.3, 36.9, 1.1], [45.3, 38, 0], [46.3, 39.2, -1.1], [47.3, 40.4, -2.3], [48.3, 41.7, -3.6], [49.3, 42.9, -4.8], [50.3, 44.2, -6.1], [51.3, 45.5, -7.4], [52.3, 46.8, -8.8], [53.3, 48.2, -10.2], [54.3, 49.6, -11.7], [55.3, 51.1, -13.2], [56.3, 52.6, -14.8], [57.3, 54.1, -16.5], [58.3, 55.7, -18.2], [59.3, 57.4, -20], [60.3, 59.2, -21.9], [61.3, 61, -23.9], [62.3, 63, -26], [63.3, 65.1, -28.3]];
const FL = { L0: 50.10, L1: 51.50, D0: 52.20, D1: 53.00, W0: 53.25, W1: 53.85, SLOW: 2, S_TOP: 63.3, TH_TOP: 65.1, Y_PIV: -28.3, TH_EQ: 65.0, WIG: 5 * 0.45,
  C: 57, SLOPE: 1 / Math.tan(65.1 * DEG), B0: 6.0, TUP: 0.10, TDN: 0.14, HOLD: 0.10,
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
function cupWiggle(t) { // 중심 맞춤: +5 → −10 → +5 스텝 (1 스텝 0.45°)
  const u = lin(t, FL.W0, FL.W1);
  if (u <= 0 || u >= 1) return 0;
  return FL.WIG * DEG * (u < 0.25 ? eio(u / 0.25) : u < 0.75 ? 1 - 2 * eio((u - 0.25) / 0.5) : -1 + eio((u - 0.75) / 0.25));
}
let SUBS_V = [];
function slowK() { const v = window.VNOW; return v === undefined ? 0 : eio(lin(v, FL.VA, FL.VA + FL.RUP)) * (1 - eio(lin(v, FL.VC, FL.VC + FL.RDN))); }
function slopeK() { const v = window.VNOW; return v === undefined ? 0 : win(v, FL.VA + 0.35, FL.VB - 0.3, 0.6, 0.6); }
function slopeAnchor() { // 앞(+y)·카메라 쪽(x<0) 경사 조각의 현재 중심
  let best = null, bs = -1e9; const cm = robot.groups.cup.matrix;
  for (const p of robot.pieces) { if (!p.slope) continue; const w = p.cen.clone().applyMatrix4(cm), l = w.clone().applyMatrix4(W2L); if (l.x > 0) continue; const sc = l.y + 0.01 * l.z; if (sc > bs) { bs = sc; best = w; } }
  return best || RB.CENTER;
}
const L2W = new THREE.Matrix4().makeRotationX(20 * DEG), W2L = new THREE.Matrix4().makeRotationX(-20 * DEG);
const rotX = (y, z, ang) => new THREE.Matrix4().makeTranslation(0, y, z).multiply(new THREE.Matrix4().makeRotationX(ang)).multiply(new THREE.Matrix4().makeTranslation(0, -y, -z));
function setM(o, m) { o.matrixAutoUpdate = false; o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; }
function rotAbout(p, d, ang) { return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationAxis(d, ang)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); }

async function initRobot() {
  const w = await (await fetch('assembly_web.json')).json();
  for (const k of ['base', 'cup', 'hood', 'lifter', 'crank', 'link']) { robot.groups[k] = new THREE.Group(); robot.root.add(robot.groups[k]); }
  for (const p of w.pieces) addPiece(fin(pieceGeom(p), p.matrix), p.motion, p.inst);
  for (const p of w.parts) {
    if (p.inst === 'CUBE') { setM(cubeRoot, M4(p.matrix)); robot.groups.cup.parent.add(cubeRoot); continue; }
    let g0; if (p.kind === 'mesh' && p.mesh) g0 = meshGeom(p.mesh); else if (p.kind === 'box') g0 = new THREE.BoxGeometry(...p.size); else continue;
    addPiece(fin(g0, p.matrix), p.motion, p.inst);
  }
  const cm = M4(w.parts.find((p) => p.inst === 'CUBE').matrix);
  const CENTER = new THREE.Vector3().setFromMatrixPosition(cm), AX = new THREE.Vector3(cm.elements[8], cm.elements[9], cm.elements[10]).normalize();
  const bb = new THREE.Box3(new THREE.Vector3(...w.bbox[0]), new THREE.Vector3(...w.bbox[1]));
  const MID = bb.getCenter(new THREE.Vector3());
  RB = { CENTER, AX, MID, HOOD: { p: new THREE.Vector3(...w.motion.hood.axis_point_world), d: new THREE.Vector3(...w.motion.hood.axis_dir_world).normalize(), open: w.motion.hood.open_deg } };
  // 조립 순서: 아래에서 위로, 같은 높이면 x 순
  const order = robot.pieces.map((p, i) => i).sort((a, b) => (robot.pieces[a].cen.z - robot.pieces[b].cen.z) || (robot.pieces[a].cen.x - robot.pieces[b].cen.x));
  const r = rng(31);
  order.forEach((idx, rank) => {
    const p = robot.pieces[idx], dir = p.cen.clone().sub(MID); dir.z = Math.max(dir.z, 0) + 60; dir.normalize();
    p.fly = { off: dir.multiplyScalar(170 + r() * 160), delay: rank / order.length * 1.15 + r() * 0.12, rot: (r() - 0.5) * 0.9 };
  });
  // 부품 위치 (설명선)
  const cenOf = (inst) => { const p = robot.pieces.find((q) => q.inst === inst); return p ? p.cen.clone() : CENTER.clone(); };
  RB.anchor = { NEMA17: cenOf('NEMA17'), MG996R: cenOf('MG996R'), SG90: cenOf('SG90') };
  RB.lifterAnchor = cenOf('L02#1');
  // 3D 화살표 (호/직선)
  RB.arc = makeArc(); RB.arrow = makeStraightArrow(); RB.arrow2 = makeStraightArrow(0x7fe8c8);
  RB.ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(57, 57, 57)), new THREE.LineBasicMaterial({ color: 0x9ff0d4, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  RB.ghost.renderOrder = 5; cubeRoot.add(RB.ghost);
  RB.ghostF = new THREE.Mesh(new THREE.BoxGeometry(57, 57, 57), new THREE.MeshBasicMaterial({ color: 0x4fd1a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  RB.ghostF.renderOrder = 4; cubeRoot.add(RB.ghostF);
  buildFall(); P.len = LEN + FL.EXTRA;
  SUBS_V = SUBS.map((x) => [vOf(x[0]), x[1] >= LEN ? P.len : vOf(x[1]), x[2]]);
  SUBS_V.push([FL.VA + 0.65, FL.VB - 0.2, '끝에 붙어 있는 경사면은<br>뒤집으면서 생긴 오차가 누적되지 않도록 합니다.']); SUBS_V.sort((a, b) => a[0] - b[0]);
  window.FLIPINFO = { vTop: vOf(FL.tTop), vLand: vOf(FL.tLand), vPeak: vOf(FL.tLand + FL.TUP), vSeat: vOf(FL.tSeat), tTop: FL.tTop, tLand: FL.tLand, tSeat: FL.tSeat, w0: FL.w0, VA: FL.VA, VC: FL.VC, VB: FL.VB, EXTRA: FL.EXTRA, len: P.len };
}
function arrowMat(c) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }); }
function makeArc() { // 큐브 축 둘레 호: 단위 원(국소 z 축) → cubeRoot 에 붙인다
  const g = new THREE.Group(), mat = arrowMat(0xbfe0ff);
  const R = 52, pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 1.25; pts.push(new THREE.Vector3(R * Math.cos(a), R * Math.sin(a), 0)); }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 1.3, 6, false), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(4.2, 11, 16), mat);
  g.add(tube); g.add(head); g.userData = { tube, head, mat, R, n: tube.geometry.index.count };
  cubeRoot.add(g); return g;
}
function makeStraightArrow(col = 0xf3d29a) {
  const g = new THREE.Group(), mat = arrowMat(col);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1, 8), mat), head = new THREE.Mesh(new THREE.ConeGeometry(4.2, 11, 16), mat);
  g.add(shaft); g.add(head); g.userData = { shaft, head, mat }; cubeRoot.add(g); return g;
}
function setArc(k, a0, span, z, prog) { // k 불투명도, 시작각, 길이(rad), 국소 z, 진행 0..1
  const u = RB.arc.userData; u.mat.opacity = k; RB.arc.visible = k > 0.001;
  RB.arc.position.set(0, 0, z); RB.arc.rotation.set(0, 0, a0);
  const f = clamp(prog) * span / (Math.PI * 1.25);
  u.tube.geometry.setDrawRange(0, Math.max(0, Math.floor(u.n * f / 6) * 6));
  const a = span * clamp(prog);
  u.head.position.set(u.R * Math.cos(a), u.R * Math.sin(a), 0); u.head.rotation.set(0, 0, a); u.head.visible = prog > 0.02;
}
function setStraight(k, from, dir, len, A = RB.arrow) { // 큐브 국소 좌표
  const u = A.userData; u.mat.opacity = k; A.visible = k > 0.001 && len > 1;
  const d = dir.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  A.position.copy(from); A.quaternion.copy(q);
  u.shaft.scale.set(1, Math.max(0.01, len - 9), 1); u.shaft.position.set(0, (len - 9) / 2, 0); u.head.position.set(0, len - 5, 0);
}

// ------------------------------------------------------------------ DOM 준비
const SUBS = [
  [0.15, 4.6, 'Arduino 하나로 큐브를 섞고, 풀고, 다시 맞춥니다.'],
  [5.0, 9.0, '풀이는 사람이 쓰는 CFOP 방식입니다. 십자, 두 층, 윗면 방향, 윗면 위치. 4단계로 나눠 풉니다.'],
  [9.1, 13.7, '이 큐브는 십자 7수, 두 층 21수, 마지막 공식 2번.<br>겹치는 수를 합쳐 모두 53수입니다.'],
  [14.0, 20.0, '가장 어려운 건 십자 맞추기입니다. 7수 안의 경우를 전부 보면 111,207,591가지.'],
  [20.2, 33.9, 'IDA*는 지금까지 쓴 수에 남은 수의 하한을 더해,<br>한도를 넘는 가지는 즉시 가지치기(pruning)합니다.'],
  [34.3, 38.6, '그래서 실제로 방문한 노드는 단 5,797개.'],
  [38.9, 43.9, '돌리는 모터는 단 1개. 기울어진 컵이 큐브 전체를 돌리고,'],
  [44.3, 48.6, '후드가 위 2개 층을 잡아 고정하고,'],
  [48.9, 51.45, '리프터가 큐브를 넘겨 다음 면을 아래로 보냅니다.'],
  [54.5, 56.6, '이것으로 피지컬 컴퓨팅 프로젝트 소개를 마치겠습니다.'],
  [56.8, LEN, '시청해 주셔서 감사합니다.'],
];
const SECS = [[0, '01 title'], [4.85, '02 cfop'], [13.9, '03 ida*'], [38.9, '04 cup'], [44.1, '05 hood'], [49.0, '06 lifter'], [54.3, '06 lifter']];
const GLY = 'ABCDEFGHKMNPRSTUVXYZ0123456789/*<>#';
function decode(txt, k, seed) {
  let s = ''; const n = txt.length;
  for (let i = 0; i < n; i++) { const th = i / n * 0.7; if (txt[i] === ' ') s += ' '; else if (k >= th + 0.3) s += txt[i]; else if (k > th) s += GLY[hash(seed * 977 + i * 31 + Math.floor(k * 24)) % GLY.length]; else s += ' '; }
  return s;
}
// 제목 글자
const TITLE = 'CFOP 큐브 풀이 로봇';
$('ttlH').innerHTML = [...TITLE].map((ch) => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
const titleSpans = [...$('ttlH').children];
$('ttlSeed').innerHTML = 'seed 1 · scramble ' + SCR.map((m, i) => `<b id="sc${i}">${mname(m)}</b>`).join(' ');
// CFOP 띠·막대
const RIB = SOL.map((m, j) => { const e = document.createElement('div'); e.className = 'tk'; e.textContent = mname(m); $('ribbon').appendChild(e); return e; });
const STG_LBL = { 'CROSS': ['cross', 'edges DF · DR · DB · DL'], 'F2L FL': ['f2l fl', 'corner DLF + edge FL'], 'F2L BR': ['f2l br', 'corner DRB + edge BR'],
  'F2L BL': ['f2l bl', 'corner DBL + edge BL'], 'F2L FR': ['f2l fr', 'corner DFR + edge FR'], 'OLL 35': ['oll 35', 'top face orientation'], 'PLL Ga': ['pll ga', 'top layer permutation'] };
const PB = (() => { // 막대: CROSS | F2L(4칸) | OLL | PLL
  const groups = [{ name: 'CROSS', st: [0] }, { name: 'F2L', st: [1, 2, 3, 4] }, { name: 'OLL 35', st: [5] }, { name: 'PLL Ga', st: [6] }];
  const cnt = (si) => D.stages[si].moves.length, tot = D.stages.reduce((s, x) => s + x.moves.length, 0), gap = 8, width = 1600 - gap * 3;
  let x = 0; const out = [];
  groups.forEach((g) => {
    const n = g.st.reduce((s, si) => s + cnt(si), 0), w = width * n / tot;
    const seg = document.createElement('div'); seg.className = 'seg'; seg.style.left = x + 'px'; seg.style.width = w + 'px';
    const fill = document.createElement('div'); fill.className = 'fill' + (g.name === 'CROSS' ? ' c' : ''); seg.appendChild(fill);
    let sx = 0; g.st.forEach((si, k) => { if (k > 0) { const tk = document.createElement('div'); tk.className = 'tick'; tk.style.left = (w * sx / n - 1) + 'px'; seg.appendChild(tk); }
      if (g.st.length > 1) { const ps = document.createElement('div'); ps.className = 'ps'; ps.style.left = (x + w * sx / n) + 'px'; ps.textContent = STG_LBL[STAGES[si]][0].slice(4) + ' ' + cnt(si); $('pbar').appendChild(ps); }
      sx += cnt(si); });
    const pl = document.createElement('div'); pl.className = 'pl'; pl.style.left = x + 'px';
    pl.textContent = (g.name === 'F2L' ? 'F2L' : g.name.replace(' ', ' ')) + ' · ' + n; $('pbar').appendChild(pl);
    $('pbar').appendChild(seg); out.push({ g, fill, n }); x += w + gap;
  });
  return out;
})();
// 무차별 칩
const CHIPS = D.brute.slice(1).map((n, i) => `<b id="ch${i}">d${i + 1} ${fmt(n)}</b>`).join('   ');
$('bfC').innerHTML = CHIPS;
// 목표 경로 라벨
const GL = goalPts.map((p, i) => { const e = document.createElement('div'); e.className = 'gl';
  if (i === 0) e.textContent = 'start · h ' + D.cross.h0; else { const n = NODES[GOAL[i - 1]]; e.textContent = `${mname(n[1])}  g${n[2]} h${n[3]}`; }
  $('goalLbls').appendChild(e); return e; });

// ------------------------------------------------------------------ 카메라 경로
const camCube = track([
  { t: 0.0, az: 14, el: 32, dist: 21, tx: 0, ty: 0, tz: 0, ox: -470, oy: 30 },
  { t: 1.6, az: 32, el: 28, dist: 16.2, tx: 0, ty: 0, tz: 0, ox: -470, oy: 30 },
  { t: 4.4, az: 58, el: 25, dist: 15.6, tx: 0, ty: 0, tz: 0, ox: -470, oy: 30 },
  { t: 5.6, az: 84, el: 28, dist: 16.3, tx: 0, ty: 0, tz: 0, ox: 0, oy: 125 },
  { t: 9.5, az: 160, el: 31, dist: 16.3, tx: 0, ty: 0, tz: 0, ox: 0, oy: 125 },
  { t: 13.0, az: 226, el: 29, dist: 16.0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 125 },
  { t: 13.75, az: 244, el: 34, dist: 14.5, tx: 0, ty: 0, tz: 0, ox: 0, oy: 50 },
  { t: 14.1, az: 252, el: 38, dist: 13.5, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 },
]);
const camTree = track([
  { t: 14.0, az: 10, el: 52, dist: 16, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 },
  { t: 15.2, az: 22, el: 44, dist: 70, tx: 0, ty: -6, tz: 0, ox: 0, oy: -110 },
  { t: 17.0, az: 40, el: 36, dist: 165, tx: 0, ty: -14, tz: 0, ox: 0, oy: -130 },
  { t: 19.8, az: 62, el: 30, dist: 250, tx: 0, ty: -16, tz: 0, ox: 0, oy: -140 },
  { t: 21.4, az: 80, el: 44, dist: 215, tx: 0, ty: -15, tz: 0, ox: 0, oy: -70 },
  { t: 24.0, az: 98, el: 42, dist: 235, tx: 0, ty: -15, tz: 0, ox: 0, oy: -60 },
  { t: 29.5, az: 150, el: 38, dist: 262, tx: 0, ty: -17, tz: 0, ox: 0, oy: -55 },
  { t: 31.8, az: 172, el: 37, dist: 258, tx: 0, ty: -17, tz: 0, ox: 0, oy: -55 },
  { t: 34.0, az: 196, el: 38, dist: 248, tx: 0, ty: -17, tz: 0, ox: 0, oy: -55 },
  { t: 35.0, az: 205, el: 30, dist: 250, tx: 0, ty: -16, tz: 0, ox: 0, oy: -150 },
  { t: 37.4, az: 222, el: 33, dist: 175, tx: 0, ty: -16, tz: 0, ox: 0, oy: -140 },
  { t: 38.3, az: 230, el: 40, dist: 135, tx: 0, ty: -6, tz: 0, ox: 0, oy: -60 },
  { t: 38.75, az: 234, el: 46, dist: 60, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 },
]);
let camRobot = null;
function makeRobotCam() {
  const C = RB.CENTER, M = RB.MID;
  const k = (t, az, el, dist, f, ox, oy) => ({ t, az, el, dist, tx: mix(M.x, C.x, f), ty: mix(M.y, C.y, f), tz: mix(M.z, C.z, f), ox, oy });
  camRobot = track([
    k(38.75, -205, 46, 1500, 1, 0, 0),
    k(39.9, -168, 32, 900, 0.6, 0, 20),
    k(41.4, -146, 26, 680, 0.7, 0, 30),
    k(43.6, -128, 22, 620, 0.75, 0, 30),
    k(45.6, -100, 30, 600, 0.8, 0, 30),
    k(48.4, -82, 34, 600, 0.8, 0, 30),
    k(50.4, -176, 18, 630, 0.75, 0, 20),
    k(53.6, -196, 22, 610, 0.75, 0, 20),
    k(55.4, -160, 32, 900, 0.5, 300, 60),
    k(59.5, -60, 22, 800, 0.4, 400, 10),
  ]);
}

// ------------------------------------------------------------------ 장면별 그리기
function drawCube(t) {
  // 큐브 상태
  let k, p, dim = 0;
  if (t < 4.9) {
    const j = Math.floor((t - SC.t0) / SC.slot);
    if (t < SC.t0) { k = 0; p = 0; } else if (j >= SCR.length) { k = SCR.length; p = 0; } else { k = j; p = eio((t - SC.t0 - j * SC.slot) / (SC.slot * 0.86)); }
  } else { const c = cfopIndex(t); k = SCR.length + c.k; p = eio(c.p); dim = ease(lin(t, 5.1, 5.9)) * (1 - ease(lin(t, 13.2, 13.7))); }
  cubePose(CUBE1, SEQ1, k, p);
  // 밝기 (CFOP: 맞춰진 조각만 밝게)
  const lit0 = LIT[k], lit1 = LIT[Math.min(k + 1, LIT.length - 1)];
  CUBE1.cubies.forEach((c, i) => {
    const l = mix(lit0[i], lit1[i], p), f = mix(1, mix(0.17, 1, l), dim);
    for (const s of c.st) s.mat.color.copy(s.base).multiplyScalar(f);
  });
  // 날아오기 (0~2 s)
  CUBE1.cubies.forEach((c, i) => {
    const F = FLY[i], e = eout5(lin(t, F.delay, F.delay + 1.05));
    if (e < 1) { c.obj.position.addScaledVector(F.off, 1 - e); _qa.identity().slerp(F.q, 1 - e); c.obj.quaternion.premultiply(_qa); c.obj.scale.setScalar(mix(0.2, 1, eout(lin(t, F.delay, F.delay + 0.5)))); }
  });
  // 전체 움직임: 완성 순간 톡, 끝에서 점으로 줄어든다
  const pop = Math.sin(clamp(lin(t, 13.2, 13.65)) * Math.PI) * 0.07;
  const shrink = eio(lin(t, 13.5, 14.0));
  cubeHolder.scale.setScalar((1 + pop) * (1 - shrink * 0.985));
  cubeHolder.rotation.y = -1.6 * ein(lin(t, 13.3, 14.0));
  cubeHolder.position.y = 0.12 * Math.sin(t * 1.3) * (1 - shrink);
  const fl = ease(lin(t, 0.3, 1.6)) * (1 - ease(lin(t, 13.3, 13.9)));
  floor1.material.opacity = fl; pool.material.opacity = fl * 0.9;
  // 단계 완료 고리: CFOP 단계 끝 + 섞기 끝
  const evts = STAGES.map((_, si) => CFT[stageEnd[si]].t + CFT[stageEnd[si]].d);
  rings1.forEach((m, i) => {
    const t0 = i < evts.length ? evts[i] : SC.t0 + SCR.length * SC.slot, u = lin(t, t0, t0 + 0.9), last = i === evts.length - 1;
    m.visible = u > 0 && u < 1;
    const r = mix(1.75, last ? 5.2 : 3.4, eout(u)); m.scale.setScalar(r);
    m.material.opacity = (1 - u) * (last ? 0.9 : 0.55) * (u > 0 ? 1 : 0);
    m.material.color.set(last ? 0xf0c75e : i === evts.length ? 0x8fb0e8 : 0xffffff);
    m.position.y = last ? 0 : i === evts.length ? -1.6 : (i === 0 ? -1.5 : i < 5 ? -0.5 : 1.5);
  });
  orbit(camCube(t));
  return { k, p };
}
function drawTree(t) {
  const c = camTree(t); orbit(c);
  const tl = (m) => { m.uniforms.uTime.value = t; };
  [bfMatP, bfMatL, idaMatP, idaMatL].forEach(tl);
  // 무차별: 14~20.4 나타났다 사라지고, 비교(34.3~)에서 다시 나타나 흩어진다
  const bfA = (1 - ease(lin(t, 20.2, 21.3))) + ease(lin(t, 34.35, 35.0)) * 0.55;
  bfMatP.uniforms.uAlpha.value = bfA; bfMatL.uniforms.uAlpha.value = bfA;
  const dis = t > 34 ? eio(lin(t, 35.2, 37.3)) : 0;
  bfMatP.uniforms.uDissolve.value = dis * 1.15; bfMatL.uniforms.uDissolve.value = dis * 1.15;
  bfMatP.uniforms.uPop.value = t < 30 ? 1 : 0;
  // IDA*
  const itNow = t < IDA.win[1][0] - 0.2 ? 0 : t < IDA.win[2][0] - 0.2 ? 1 : 2;
  const gh = [0, 1, 2].map((i) => { if (t > 33.9) return 1; if (i >= itNow) return 1; const tn = IDA.win[i + 1][0] - 0.25; return mix(1, 0.12, ease(lin(t, tn, tn + 0.45))); });
  if (t > 33.9) { const k = ease(lin(t, 34.0, 34.8)); for (let i = 0; i < 3; i++) gh[i] = mix(i === 2 ? 1 : 0.12, 1, k); }
  [idaMatP, idaMatL].forEach((m) => { m.uniforms.uGhost.value.set(gh[0], gh[1], gh[2]); m.uniforms.uWarm.value = ease(lin(t, 35.3, 37.3)); m.uniforms.uAlpha.value = 1; });
  idaMatL.uniforms.uAlpha.value = t > 34 ? mix(1, 0.75, ease(lin(t, 35.3, 36.5))) : 1;
  const col = eio(lin(t, 37.85, 38.65));
  [bfMatP, bfMatL, idaMatP, idaMatL].forEach((m) => { m.uniforms.uCollapse.value = col; });
  // 깊이 고리
  depthRings.forEach((l, i) => {
    const show = ease(lin(t, BF.td[i], BF.td[i] + 0.5)) * (1 - 0.4 * ease(lin(t, 20.2, 21.0)));
    l.material.opacity = 0.16 * show * (1 - col); l.scale.setScalar(mix(0.85, 1, eout(lin(t, BF.td[i], BF.td[i] + 0.7))) * (1 - col) + 0.0001);
  });
  // 한도 고리
  const bt = [[21.2, 5], [IDA.win[1][0] - 0.3, 6], [IDA.win[2][0] - 0.3, 7]];
  let bv = 5; for (const [tt, b] of bt) if (t >= tt) bv = b;
  let bAnim = 5; for (let i = 1; i < bt.length; i++) bAnim += eio(lin(t, bt[i][0], bt[i][0] + 0.55));
  const bA = ease(lin(t, 21.0, 21.6)) * (1 - ease(lin(t, 33.4, 34.2)));
  bndRing.position.y = -HH * bAnim; bndRing.scale.setScalar(RR * bAnim + 1.5);
  bndRing.userData.l.material.opacity = 0.75 * bA; bndRing.userData.disc.material.opacity = 0.07 * bA;
  // 목표 경로
  const gp = lin(t, IDA.goal[0], IDA.goal[1]);
  goalTube.geometry.setDrawRange(0, Math.floor(goalIdx * eio(gp) / 6) * 6);
  goalTube.material.opacity = (gp > 0 ? 1 : 0) * (1 - ease(lin(t, 34.4, 35.0))) * (1 - col);
  goalDots.material.uniforms.uN.value = gp * (goalPts.length - 1) + (gp > 0 ? 1 : 0);
  goalDots.material.uniforms.uA.value = (1 - ease(lin(t, 34.4, 35.0)));
  // 뿌리
  rootDot.material.uniforms.uA.value = 0.9; rootDot.material.uniforms.uS.value = 14 + 10 * col;
  return { bv, bA, gp };
}
function drawRobot(t) {
  // 조립 (38.9~40.6)
  for (const p of robot.pieces) {
    const F = p.fly, e = eout5(lin(t, 38.9 + F.delay, 38.9 + F.delay + 0.95)), a = ease(lin(t, 38.9 + F.delay, 38.9 + F.delay + 0.5));
    p.w.position.copy(F.off).multiplyScalar(1 - e); p.w.rotation.set(0, 0, 0);
    p.fade = a;
  }
  // 움직임 값
  const hoodTurn = eio(lin(t, 46.0, 47.0)) * Math.PI / 2, endTurn = -eio(lin(t, 55.2, 56.4)) * Math.PI / 2;
  const cupA = (eio(lin(t, 41.05, 41.95)) + eio(lin(t, 42.45, 43.35))) * Math.PI / 2 + hoodTurn + endTurn;
  const hoodDeg = 60 - 60 * eio(lin(t, 44.75, 45.55)) + 60 * eio(lin(t, 47.6, 48.35)) + 30 * eio(lin(t, 49.45, 50.05)) - 30 * eio(lin(t, 53.2, 53.9));
  const th = crankAt(t);
  const L = linkage(th);
  setM(robot.groups.cup, rotAbout(RB.CENTER, RB.AX, cupA + cupWiggle(t)));
  setM(robot.groups.hood, rotAbout(RB.HOOD.p, RB.HOOD.d, (hoodDeg - RB.HOOD.open) * DEG));
  setM(robot.groups.lifter, new THREE.Matrix4().makeTranslation(0, L.s * LK.D[0], L.s * LK.D[1]).premultiply(L2W).multiply(W2L));
  setM(robot.groups.crank, rotX(LK.SERVO[0], LK.SERVO[1], th * DEG).premultiply(L2W).multiply(W2L));
  { const a0 = Math.atan2(LK.B0[1] - LK.PIN0[1], LK.B0[0] - LK.PIN0[0]), a1 = Math.atan2(L.B[1] - L.pin[1], L.B[0] - L.pin[0]);
    const m = new THREE.Matrix4().makeTranslation(0, L.pin[0] - LK.PIN0[0], L.pin[1] - LK.PIN0[1]).multiply(rotX(LK.PIN0[0], LK.PIN0[1], a1 - a0));
    setM(robot.groups.link, m.premultiply(L2W).multiply(W2L)); }
  // 큐브: 위에서 떨어져 컵에 앉는다 → 컵 회전(전체) → 후드가 잡고 아래층만 → 리프터가 들어 넘긴다
  const drop = 1 - eout(lin(t, 39.75, 40.45));
  const bounce = Math.sin(clamp(lin(t, 40.45, 40.75)) * Math.PI) * 3;
  const pz = drop * 150 + bounce;
  // 넘기기: 앞 아래 모서리 (yf, 판 z 0)를 축으로 기울기 θ — 중심 = 모서리 + H(−cosθ + sinθ, sinθ + cosθ), 국소 x 축 −θ (x', F→D)
  const FP = flipPose(t), ft = FP.th * DEG, HALF = 28.5;
  const off = new THREE.Vector3(0, FP.yf + HALF * (Math.sin(ft) - Math.cos(ft)), HALF * (Math.sin(ft) + Math.cos(ft)) - HALF + pz);
  cubeLift.matrixAutoUpdate = false;
  cubeLift.matrix.makeRotationZ(endTurn).multiply(new THREE.Matrix4().makeTranslation(off.x, off.y, off.z)).multiply(new THREE.Matrix4().makeRotationX(-ft));
  // 컵이 돌린 양 = 큐브 전체(후드 열림) + 아래층만(후드 닫힘, D 수)
  cubeTurn.rotation.set(0, 0, cupA - hoodTurn - endTurn);
  if (hoodTurn >= Math.PI / 2 - 1e-9) cubePose(CUBE2, SEQ2, 2, 0);
  else if (hoodTurn > 0) cubePose(CUBE2, SEQ2, 1, 1, hoodTurn);
  else cubePose(CUBE2, SEQ2, 1, 0);
  // 큐브 등장 (작은 빛점에서 자라난다)
  const cs = eout(lin(t, 39.45, 40.15));
  cubeModel.scale.setScalar(19 * Math.max(0.001, cs));
  // 강조색
  const hiCup = win(t, 40.75, 44.0, 0.4, 0.4) + win(t, 55.0, 57.2, 0.4, 0.6) * 0.8, hiHood = win(t, 44.4, 48.7, 0.35, 0.4), hiLift = win(t, 49.3, 53.9, 0.35, 0.45) * (1 - 0.75 * slowK()), hiSlope = slopeK();
  for (const p of robot.pieces) {
    const k = p.slope && hiSlope > 0 ? hiSlope : p.hi === 'cup' ? hiCup : p.hi === 'hood' ? hiHood : p.hi === 'lift' ? hiLift : 0, Hc = p.slope && hiSlope > 0 ? HI.mint : p.hi === 'lift' ? HI.amber : HI.blue;
    p.m.color.copy(GLASS.c).lerp(Hc.c, k); p.m.opacity = mix(GLASS.o, Hc.o, k) * p.fade;
    p.lm.color.copy(EDGE.c).lerp(Hc.e, k); p.lm.opacity = mix(EDGE.o, Hc.eo, k) * p.fade;
  }
  // 위 2층 잡기 표시: 위 두 층 큐비를 조금 어둡게 (후드에 눌린 느낌)
  const held = win(t, 45.5, 47.45, 0.3, 0.3);
  CUBE2.cubies.forEach((c) => { const top = Math.round(c.pos.y) > -1; const f = top ? mix(1, 0.62, held) : 1; for (const s of c.st) s.mat.color.copy(s.base).multiplyScalar(f); });
  // 3D 화살표
  const zArc = -19 * 1.5 - 8;
  if (t < 44.2) setArc(win(t, 40.9, 43.8, 0.25, 0.4), -Math.PI * 0.15, Math.PI * 0.55 + Math.PI * 0.45 * eio(lin(t, 42.45, 43.35)), zArc, eio(lin(t, 41.0, 41.9)) * 0.55 / 1.0 + eio(lin(t, 42.45, 43.35)) * 0.45);
  else if (t < 49) setArc(win(t, 45.85, 47.5, 0.2, 0.4), Math.PI * 0.85, Math.PI * 0.5, zArc, eio(lin(t, 46.0, 47.0)));
  else if (t > 55) setArc(win(t, 55.1, 56.9, 0.25, 0.5), Math.PI * 1.1, -Math.PI * 0.5, zArc, eio(lin(t, 55.2, 56.4)));
  else setArc(0, 0, 1, 0, 0);
  const la = win(t, 50.15, 51.3, 0.25, 0.2);
  setStraight(la, new THREE.Vector3(-46, -20, -10), new THREE.Vector3(0, LK.D[0], LK.D[1]), 20 + 52 * clamp(L.s / FL.S_TOP));
  { // 경사 화살표: 미끄러져 내려오는 동안, 경사면을 따라 아래로 (카메라 쪽 x −31.5, 큐브 중심 기준 z)
    const v = window.VNOW, ka = win(v, vOf(FL.tLand + FL.TUP * 0.7), vOf(FL.tSeat + FL.HOLD * 0.6), 0.3, 0.45);
    const zt = 17, zb = 1.5, sd = new THREE.Vector3(0, -FL.SLOPE, -1).normalize();
    const kg = win(v, vOf(FL.tLand - 0.05), vOf(FL.tSeat + FL.HOLD * 0.8), 0.35, 0.5); RB.ghost.material.opacity = 0.95 * kg; RB.ghost.visible = kg > 0.001; RB.ghostF.material.opacity = 0.10 * kg; RB.ghostF.visible = kg > 0.001;
    setStraight(ka, new THREE.Vector3(-31.5, 28.5 + FL.SLOPE * zt + 1.2, zt - 28.5), sd, (zt - zb) / -sd.z, RB.arrow2);
  }
  // 카메라: 슬로모션 동안 옆에서 앞 경사 가까이
  if (!camRobot) makeRobotCam();
  { const c = camRobot(t), v = window.VNOW, ck = eio(lin(v, FL.VA - 0.7, FL.VA + 0.3)) * (1 - eio(lin(v, FL.VB - 1.1, FL.VB + 0.15)));
    if (ck > 0) {
      const tg = new THREE.Vector3(0, 12, 22).applyMatrix4(L2W), cl = { az: -184, el: 4, dist: 265, tx: tg.x, ty: tg.y, tz: tg.z, ox: 0, oy: 0 };
      for (const key in cl) c[key] = mix(c[key], cl[key], ck);
    }
    orbit(c, 'z'); }
  return { cupA, hoodDeg, th };
}

// ------------------------------------------------------------------ HUD
let lastSec = '';
function hud(t, st) {
  // 구간 표시 (글자 해독 효과)
  let si = 0; for (let i = 0; i < SECS.length; i++) if (t >= SECS[i][0]) si = i;
  const [st0, txt] = SECS[si], dk = lin(t, st0, st0 + 0.55);
  setText($('sec'), si === 0 && t < 0.6 ? decode(txt, lin(t, 0.1, 0.65), 1) : decode(txt, dk, si + 2));
  setO($('sec'), (1 - ease(lin(t, 54.1, 54.6))) * ease(lin(t, 0.05, 0.3)));
  // 자막
  const tv = window.VNOW; let sub = null; for (const s of SUBS_V) if (tv >= s[0] - 0.01 && tv <= s[1] + 0.01) sub = s;
  if (sub) { setHTML($('subs'), sub[2]); const a = win(tv, sub[0], sub[1], 0.22, 0.2); setO($('subs'), a, `translateY(${(1 - eout(lin(tv, sub[0], sub[0] + 0.35))) * 10}px)`); }
  else setO($('subs'), 0);

  // 제목
  { const a = 1 - eio(lin(t, 4.55, 5.2));
    titleSpans.forEach((sp, i) => { const k = eout5(lin(t, 0.45 + i * 0.045, 1.25 + i * 0.045)); sp.style.opacity = k; sp.style.transform = `translateY(${(1 - k) * 46}px) rotateX(${(1 - k) * 70}deg)`; sp.style.filter = `blur(${(1 - k) * 8}px)`; });
    const s1 = $('ttl').children[1], s2 = $('ttl').children[2];
    const k1 = eout(lin(t, 1.05, 1.7)), k2 = eout(lin(t, 1.35, 1.9));
    s1.style.opacity = k1; s1.style.transform = `translateX(${(1 - k1) * -24}px)`; s2.style.opacity = k2; s2.style.transform = `translateX(${(1 - k2) * -24}px)`;
    setO($('ttl'), a, `translateX(${-120 * ein(lin(t, 4.55, 5.2))}px)`);
    SCR.forEach((m, i) => { const ts = SC.t0 + i * SC.slot, e = $('sc' + i); e.className = t >= ts + SC.slot ? 'on' : t >= ts ? 'cur' : ''; });
  }
  // CFOP
  { const a = ease(lin(t, 5.15, 5.75)) * (1 - ease(lin(t, 13.45, 13.9)));
    const slide = (1 - eout(lin(t, 5.15, 5.95))) * 30;
    setO($('cfL'), a, `translateX(${-slide}px)`); setO($('cfR'), a, `translateX(${slide}px)`);
    setO($('ribbon'), a, `translateY(${slide}px)`); setO($('rmark'), a); setO($('pbar'), a, `translateY(${slide}px)`);
    if (a > 0) {
      const c = cfopIndex(t), k = c.k, cur = Math.min(k, SOL.length - 1);
      const done = k >= SOL.length, sIdx = done ? STAGES.length - 1 : SOLST[cur];
      const inPause = !done && c.p === 0 && k > 0 && SOLST[k] !== SOLST[k - 1];
      const shownStage = inPause ? SOLST[k - 1] : sIdx, complete = done || inPause;
      const lbl = STG_LBL[STAGES[shownStage]] || ['', ''];
      setText($('cfPh'), lbl[0] + (complete ? ' ✓' : '')); setText($('cfPd'), lbl[1]);
      setText($('cfMv'), done ? 'solved' : (c.p > 0 ? mname(SOL[k]) : '—'));
      setHTML($('cfN'), `${k} <i>/ ${SOL.length}</i>`);
      // 띠: 현재 수가 가운데(960)로 오게 매끄럽게 흐른다
      const fpos = Math.min(k + c.p * 0.999, SOL.length - 1) + (done ? 0 : 0);
      const xc = 960 - 120 - 41;
      RIB.forEach((e, j) => { const x = xc + (j - Math.min(fpos, SOL.length - 1)) * 82; e.style.transform = `translateX(${x}px)`; e.className = 'tk' + (j < k ? ' done' : j === k && c.p > 0 ? ' cur' : '');
        const edge = Math.min(1, Math.min(x + 82, 1680 - x) / 160); e.style.opacity = clamp(edge); });
      // 막대
      PB.forEach((b) => { let n = 0; b.g.st.forEach((si) => { SOL.forEach((m, j) => { if (SOLST[j] === si && j < k) n++; }); });
        const fb = SOL.reduce((s, _, j) => s + (b.g.st.includes(SOLST[j]) ? 1 : 0), 0); b.fill.style.width = (100 * n / fb) + '%'; });
    }
  }
  // 무차별 / 비교
  { const aB = ease(lin(t, 14.45, 15.0)) * (1 - ease(lin(t, 20.0, 20.6)));
    const aC = ease(lin(t, 34.35, 34.9)) * (1 - ease(lin(t, 37.95, 38.45)));
    const a = Math.max(aB, aC);
    setO($('bf'), a, `translateY(${(1 - eout(lin(t, aC > 0 ? 34.35 : 14.45, (aC > 0 ? 34.35 : 14.45) + 0.6))) * -16}px)`);
    if (aB > 0 && t < 25) {
      let n = 0; D.brute.slice(1).forEach((c, i) => { n += c * eio(lin(t, BF.td[i], BF.td[i] + BF.dur[i])); });
      setText($('bfN'), fmt(n)); $('bfN').style.color = '#eceef2';
      setText($('bfL'), 'brute force · cross · depth ≤ 7'); setText($('bfK'), 'move sequences · no same face twice · opposite faces one order');
      D.brute.slice(1).forEach((c, i) => { const e = $('ch' + i), k = lin(t, BF.td[i], BF.td[i] + 0.3); e.style.color = k > 0 ? (k < 1 ? '#ffffff' : '#9aa0ad') : '#2e333d'; });
      setO($('bfC'), 1); setO($('bfR'), 0);
    } else if (aC > 0) {
      const u = eio(lin(t, 35.2, 37.3)), n = Math.exp(mix(Math.log(111207591), Math.log(5797), u));
      setText($('bfN'), fmt(u >= 1 ? 5797 : n));
      const cc = new THREE.Color(0xeceef2).lerp(new THREE.Color(0xf0c75e), ease(lin(t, 36.6, 37.3)));
      $('bfN').style.color = '#' + cc.getHexString();
      setText($('bfL'), u < 0.5 ? 'brute force · cross · depth ≤ 7' : 'ida* · nodes visited');
      setText($('bfK'), u < 0.5 ? 'every sequence up to 7 moves' : 'bound 5 → 6 → 7 · goal found at depth 7');
      setO($('bfC'), 0);
      const kr = eout(lin(t, 37.1, 37.6)); setText($('bfR'), '÷ ' + fmt(111207591 / 5797)); setO($('bfR'), kr, `translateY(${(1 - kr) * 8}px)`);
    }
  }
  // IDA*
  { const a = ease(lin(t, 20.6, 21.3)) * (1 - ease(lin(t, 33.9, 34.4)));
    const sl = (1 - eout(lin(t, 20.6, 21.4))) * 30;
    setO($('idL'), a, `translateX(${-sl}px)`); setO($('idR'), a, `translateX(${sl}px)`);
    if (a > 0) {
      // 지금까지 나타난 노드
      let lo = 0, hi = NODES.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (NT[mid] <= t) lo = mid + 1; else hi = mid; }
      const nv = lo, it = nv === 0 ? 0 : NIT[nv - 1];
      const bv = st.bv;
      setText($('idB'), String(bv)); setText($('idIt'), `iteration ${bv - 4} / 3`);
      setText($('idV'), fmt(nv)); setText($('idP'), fmt(PRUNED_CUM[nv]));
      const rows = ITERS.map((I, k) => { const c = clamp(nv - I.start, 0, I.end - I.start); const on = t >= IDA.win[k][0] - 0.3; return `<span class="${on ? '' : 'off'}">bound ${I.bound} · ${on ? fmt(c) : '—'}</span>`; }).join('\n');
      setHTML($('idRows'), rows);
      if (nv > 0 && t < IDA.goal[0]) {
        const n = NODES[nv - 1], f = n[2] + n[3];
        setText($('idLn'), `${mname(n[1]).padEnd(3)} g ${n[2]}  h ${n[3]}  f ${f}`);
        setHTML($('idPr'), n[4] ? `<span style="color:var(--red)">${f} &gt; ${ITERS[NIT[nv - 1]].bound} · prune</span>` : `<span style="color:#9aa0ad">${f} ≤ ${ITERS[NIT[nv - 1]].bound} · expand</span>`);
      } else if (t >= IDA.goal[0]) {
        setText($('idLn'), "F2 g 7  h 0  f 7"); setHTML($('idPr'), `<span style="color:var(--yel)">goal · ${GOAL.map((i) => mname(NODES[i][1])).join(' ')}</span>`);
      } else { setText($('idLn'), 'root  h ' + D.cross.h0); setHTML($('idPr'), ''); }
    }
    // 한도 라벨, 목표 라벨 (3D 투영)
    const bl = $('bndLbl');
    if (st.bA > 0.01) { const b = bndRing.position.y / -HH; let q = null; for (let j = 0; j < 72; j++) { const c = proj(polar(b, j / 72 * 2 * Math.PI, 1.5)); if (!q || c.x > q.x) q = c; } q.x += 70; q.y += 22; bl.style.left = q.x + 'px'; bl.style.top = q.y + 'px'; setText(bl, 'bound ' + st.bv); setO(bl, st.bA * 0.9); }
    else setO(bl, 0);
    const ga = (1 - ease(lin(t, 33.9, 34.4)));
    GL.forEach((e, i) => { const k = clamp(st.gp * (goalPts.length - 1) + 1 - i), q = proj(goalPts[i]); e.style.left = q.x + 'px'; e.style.top = q.y + 'px'; setO(e, ease(k * 2) * ga * (t > 20 && t < 38.75 && st.gp > 0 ? 1 : 0)); });
  }
  // 로봇 머리말·설명선
  { const sec = t < 44.1 ? 0 : t < 49.0 ? 1 : 2;
    const H3 = [['①', '컵 회전', 'NEMA17'], ['②', '후드', 'MG996R'], ['③', '리프터', 'SG90']];
    const a = ease(lin(t, 40.3, 40.9)) * (1 - ease(lin(t, 53.9, 54.5)));
    const ts = [40.3, 44.1, 49.0][sec], kk = eout(lin(t, ts, ts + 0.55)), ko = ein(lin(t, [44.1, 49.0, 54.5][sec] - 0.3, [44.1, 49.0, 54.5][sec]));
    setHTML($('mhT'), `<span class="k">${H3[sec][0]} ${H3[sec][1]}</span><span class="m">${H3[sec][2]}</span>`);
    setO($('mh'), a * kk * (sec < 2 ? 1 - ko : 1), `translateY(${(1 - kk) * 18 - ko * 10}px)`);
    const caps = ['whole cube 90° × 2', 'top two layers held · bottom layer 90°', "x' · flip to next face"];
    setText($('mcap'), slowK() > 0.5 ? '65.1° slopes · same seat after every flip' : caps[sec]); setText($('msim'), slowK() > 0.5 ? 'slow motion × 1/8' : 'simulation'); setO($('mcap'), a * kk * (sec < 2 ? 1 - ko : 1)); setO($('msim'), a);
    setO($('mframe'), a * 0.9, `scale(${mix(1.03, 1, eout(lin(t, 40.3, 41.0)))})`);
    // 설명선: 부품 → 글상자
    const svg = $('call');
    if (a > 0 && RB) {
      const items = [
        { on: win(t, 41.0, 43.9, 0.35, 0.3), p: RB.anchor.NEMA17, dx: -250, dy: 120, t1: 'NEMA17', t2: '스텝 모터 · 1/4 마이크로스텝' },
        { on: win(t, 44.9, 48.6, 0.35, 0.3), p: RB.anchor.MG996R, dx: 240, dy: -150, t1: 'MG996R', t2: '서보 · 후드 0° ↔ 60°' },
        { on: win(t, 49.9, 51.25, 0.35, 0.22), p: RB.anchor.SG90, dx: 250, dy: -130, t1: 'SG90', t2: '크랭크 0° → 180° · 리프터 66 mm' },
        { on: win(window.VNOW, FL.VA + 0.9, FL.VB - 0.5, 0.4, 0.4), p: slopeAnchor(), dx: -230, dy: -190 },
      ];
      let html = '';
      items.forEach((it, i) => {
        const e = $('co' + i);
        if (it.on <= 0.001) { setO(e, 0); return; }
        const q = proj(it.p), x2 = q.x + it.dx, y2 = q.y + it.dy, k = eout(it.on);
        const xm = q.x + (x2 - q.x) * k, ym = q.y + (y2 - q.y) * k;
        html += `<circle cx="${q.x}" cy="${q.y}" r="${5 * k}" fill="none" stroke="rgba(220,235,255,${0.9 * it.on})" stroke-width="2"/><circle cx="${q.x}" cy="${q.y}" r="2" fill="rgba(255,255,255,${it.on})"/>`;
        html += `<polyline points="${q.x},${q.y} ${xm},${ym} ${xm + (it.dx > 0 ? 1 : -1) * 70 * k},${ym}" fill="none" stroke="rgba(200,215,235,${0.7 * it.on})" stroke-width="1.5"/>`;
        e.style.left = (it.dx > 0 ? x2 + 80 : x2 - 80) + 'px'; e.style.top = (y2 - 16) + 'px';
        setO(e, ease(lin(it.on, 0.5, 1)), `translateX(${it.dx > 0 ? 0 : -100}%)`);
      });
      setHTML(svg, html); setO(svg, 1);
    } else { setHTML(svg, ''); [0, 1, 2, 3].forEach((i) => setO($('co' + i), 0)); }
  }
  // 끝
  { ['gh', 'names', 'etitle'].forEach((id, i) => { const k = eio((t - (55.25 + i * 0.3)) / 0.6); setO($(id), k, `translateX(${(1 - k) * 40}px)`); });
    $('bar').style.width = (220 * eio((t - 55.4) / 0.7)) + 'px';
    setO($('info'), 1 - ease(lin(t, 58.9, 59.45)));
  }
  $('fade').style.opacity = ease(lin(t, 58.95, 59.5));
}

// ------------------------------------------------------------------ 한 장면
function glowAt(t) { // 장면 전환 빛점: 큐브→뿌리(13.6~14.6), 나무→로봇(38.3~39.9)
  const g = $('glow');
  const a = Math.max(Math.sin(Math.PI * clamp(lin(t, 13.55, 14.75))), Math.sin(Math.PI * clamp(lin(t, 38.2, 39.95))) * 1.0);
  let x = 960, y = 540, s = 1;
  if (t > 30 && t < 38.75) { const q = proj(new THREE.Vector3()); x = q.x; y = q.y; }
  else if (t >= 38.75 && RB) { const q = proj(RB.CENTER); x = q.x; y = q.y; s = 1.2; }
  else if (t < 14.0) { const q = proj(new THREE.Vector3()); x = q.x; y = q.y; }
  else { const q = proj(new THREE.Vector3()); x = q.x; y = q.y; }
  g.style.left = x + 'px'; g.style.top = y + 'px'; g.style.opacity = a; g.style.transform = `scale(${(0.35 + a * 0.9) * s})`;
}
window.renderAt = function (v) {
  window.VNOW = v; const t = mOf(v);
  renderer.clear();
  // 먼지: 주 카메라 방향을 따라간다
  let st = {}, scene;
  if (t < 14.0) { st = drawCube(t); scene = sceneCube; }
  else if (t < 38.75) { st = drawTree(t); scene = sceneTree; }
  else { st = drawRobot(t); scene = sceneRobot; }
  dustCam.quaternion.copy(camera.quaternion); dustCam.position.set(Math.sin(t * 0.11) * 6, t * 0.35 - 10, Math.cos(t * 0.07) * 6);
  dustCam.setViewOffset(W, H, camera.view ? camera.view.offsetX : 0, camera.view ? camera.view.offsetY : 0, W, H); dustCam.updateProjectionMatrix();
  dustScene.userData.mat.uniforms.uA.value = 1 - ease(lin(t, 58.6, 59.4));
  renderer.render(dustScene, dustCam);
  renderer.clearDepth();
  renderer.render(scene, camera);
  hud(t, st);
  glowAt(t);
  return true;
};
(async function init() {
  // 설명선 글상자
  for (let i = 0; i < 4; i++) { const e = document.createElement('div'); e.className = 'co'; e.id = 'co' + i; document.body.insertBefore(e, $('sec')); }
  $('co0').innerHTML = 'NEMA17<small>스텝 모터 · 컵 회전</small>'; $('co1').innerHTML = 'MG996R<small>서보 · 후드 열고 닫기</small>'; $('co2').innerHTML = 'SG90<small>서보 · 크랭크로 리프터 밀기</small>'; $('co3').innerHTML = 'P02 경사면 65.1°<small>기둥마다 2개 · 아래 폭 = 큐브 폭 57 mm</small>';
  await initRobot();
  await document.fonts.ready;
  for (const f of ['400 20px Mono', '500 20px Mono', '700 20px Mono', '20px KR5', '20px KR6', '20px KR8']) await document.fonts.load(f, '가A');
  window.READY = true;
})().catch((e) => { document.body.innerHTML = '<pre style="color:red;font-size:20px">' + e.stack + '</pre>'; window.ERR = String(e.stack || e); });
