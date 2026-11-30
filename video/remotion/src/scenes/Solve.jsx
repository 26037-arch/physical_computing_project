// 실제 풀이 장면 (07·08·09): ① 시작 → ② 타임랩스 앞 → ③ 뒤집기 1회(실시간/슬로) → ② 타임랩스 뒤 → ④ SOLVED!
//   public/clips/solve.mp4 가 있으면 clips.json 의 4구간을 재생 (구간 사이 짧은 디졸브)
//   없으면 V5H 로봇 3D 모델 안에서 시드 1 풀이를 기구 동작 순서(v5/sim/mechanism.js)대로 재생하는 대체 화면 (simulation)
import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import { useLayoutEffect } from 'react';
import { Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import data from '../../data/algo_seed1.json';
import * as mechNs from '../../../../v5/sim/mechanism.js';
import { Cube3D } from '../components/Cube3D.jsx';
import { Frame } from '../components/Overlay.jsx';
import { CUBE_BASIS, HOOD_DEG, Robot3D, groupBox, partBox } from '../components/Robot3D.jsx';
import timeline from '../generated/timeline.json';
import { SOLVE_XFADE, solveSegments } from '../lib/plan.js';
import { buildRobotSolve } from '../lib/robotSolve.js';
import { DIM, FG, GOAL, MONO, SANS } from '../theme.js';

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
// mechanism.js 는 UMD(전역 CubeMechanism + module.exports) — 번들 방식과 관계없이 둘 중 있는 쪽을 쓴다
const mechLib = (mechNs.default && mechNs.default.Mechanism) ? mechNs.default : (mechNs.Mechanism ? mechNs : globalThis.CubeMechanism);
const ease = Easing.inOut(Easing.cubic);
const BOX = { left: 160, top: 150, width: 1600, height: 740 };

export const RS = buildRobotSolve(data, mechLib.Mechanism);
const N_MOVES = RS.solution.length;
const FLIP_MS = mechLib.Mechanism.durationMs({ type: 'flip' });
// 뒤집기 안 시간 배분 (mechanism.js durationMs 주석: 후드 150 + 상승 700 + 낙하 350 + 하강 400 + 중심 맞춤 270)
const FLIP_PH = (() => {
  const parts = [150, 700, 350, 400, 270];
  let t = 0;
  return parts.map((ms) => { const r = [t / FLIP_MS, (t + ms) / FLIP_MS]; t += ms; return r; });
})();

// 실시간으로 보여 줄 뒤집기: 타임랩스 앞·뒤 자리 길이 비율과 시간 비율이 가장 가까운 FLIP (앞뒤 배속이 같아지게)
function pickFlip(seg) {
  const lenA = seg.tlA[1] - seg.tlA[0];
  const lenB = seg.tlB[1] - seg.tlB[0];
  const want = lenA / (lenA + lenB);
  let best = -1;
  let bestErr = 1e9;
  RS.actions.forEach((a, i) => {
    if (a.type !== 'flip') return;
    const fA = a.t0 / (RS.totalMs - a.ms);
    const err = Math.abs(fA - want);
    if (err < bestErr) { bestErr = err; best = i; }
  });
  return best;
}

// 프레임 → { i: 동작 번호 (−1 = 시작 전, n = 끝), p: 진행 0..1, seg, rate }
function simAt(frame, seg, fi) {
  const acts = RS.actions;
  const fl = acts[fi];
  const msA = fl.t0;
  const msB = RS.totalMs - (fl.t0 + fl.ms);
  const fps = timeline.fps;
  const locate = (ms) => {
    for (let i = 0; i < acts.length; i++) if (ms < acts[i].t0 + acts[i].ms) return { i, p: Math.max(0, (ms - acts[i].t0) / acts[i].ms) };
    return { i: acts.length, p: 0 };
  };
  if (frame < seg.tlA[0]) return { i: -1, p: 0, seg: 'start', rate: 1 };
  if (frame < seg.tlA[1]) {
    const u = (frame - seg.tlA[0]) / (seg.tlA[1] - seg.tlA[0]);
    return { ...locate(msA * u), seg: 'tlA', rate: msA / 1000 / ((seg.tlA[1] - seg.tlA[0]) / fps) };
  }
  if (frame < seg.flip[1]) {
    return { i: fi, p: (frame - seg.flip[0]) / (seg.flip[1] - seg.flip[0]), seg: 'flip', rate: FLIP_MS / 1000 / ((seg.flip[1] - seg.flip[0]) / fps) };
  }
  if (frame < seg.tlB[1]) {
    const u = (frame - seg.tlB[0]) / (seg.tlB[1] - seg.tlB[0]);
    return { ...locate(fl.t0 + fl.ms + msB * u), seg: 'tlB', rate: msB / 1000 / ((seg.tlB[1] - seg.tlB[0]) / fps) };
  }
  return { i: acts.length, p: 0, seg: 'end', rate: 1 };
}

// 후드 각: 동작 i 앞의 후드 자세 (장착·섞기 뒤 = CLOSE)
const HOOD_BEFORE = (() => {
  const out = [];
  let h = HOOD_DEG.CLOSE;
  for (const a of RS.actions) {
    out.push(h);
    if (a.type === 'hood') h = [HOOD_DEG.CLOSE, HOOD_DEG.OPEN, HOOD_DEG.LOAD][a.pos];
  }
  out.push(h);
  return out;
})();

const ph = (p, k) => interpolate(p, FLIP_PH[k], [0, 1], CLAMP);

// 동작 i·진행 p → 큐브 상태·자세
function poseOf(i, p) {
  const acts = RS.actions;
  if (i < 0) return { stickers: RS.start, hoodDeg: HOOD_BEFORE[0], cupRad: 0, lift: 0, cube: {} };
  if (i >= acts.length) return { stickers: RS.end, hoodDeg: HOOD_BEFORE[acts.length], cupRad: 0, lift: 0, cube: {} };
  const a = acts[i];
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
    // 후드를 뒤집기 자세로 → 리프터 상승(큐브가 앞 아래 모서리를 축으로 45°) → 낙하(90°, 경사면을 따라 제자리로) → 리프터 하강 → 후드 복귀
    const hood = HOOD_BEFORE[i] + (HOOD_DEG.FLIP - HOOD_BEFORE[i]) * ease(ph(p, 0)) - (HOOD_DEG.FLIP - HOOD_BEFORE[i]) * ease(ph(p, 4));
    const lift = ease(ph(p, 1)) - ease(ph(p, 3));
    const theta = (Math.PI / 4) * ease(ph(p, 1)) + (Math.PI / 4) * ease(ph(p, 2));
    const slide = 3 * ease(ph(p, 2));
    return { ...base, hoodDeg: hood, lift, cube: { flip: theta, slide } };
  }
  return base;
}

// 카메라 (월드 mm, Z 위). 넓게 → 뒤집기 때 컵·후드·리프터가 다 보이게 조금 가까이
const CAM_WIDE = { az: -32, el: 20, dist: 700, target: [0, 5, -8] };
const CAM_FLIP = { az: -50, el: 16, dist: 470, target: [-10, -15, 12] };
const camPos = (c) => {
  const az = (c.az * Math.PI) / 180;
  const el = (c.el * Math.PI) / 180;
  return [c.target[0] + c.dist * Math.cos(el) * Math.sin(az), c.target[1] + c.dist * Math.cos(el) * Math.cos(az), c.target[2] + c.dist * Math.sin(el)];
};
const mixCam = (A, B, t) => ({ az: A.az + (B.az - A.az) * t, el: A.el + (B.el - A.el) * t, dist: A.dist + (B.dist - A.dist) * t, target: A.target.map((v, k) => v + (B.target[k] - v) * t) });
const FOV = 30;

const CameraRig = ({ cam }) => {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.up.set(0, 0, 1);
    camera.position.set(...camPos(cam));
    camera.lookAt(...cam.target);
    camera.updateProjectionMatrix();
  });
  return null;
};

// 같은 카메라로 월드 점을 화면(BOX 안 px)으로
function project(cam, v) {
  const c = new THREE.PerspectiveCamera(FOV, BOX.width / BOX.height, 5, 4000);
  c.up.set(0, 0, 1);
  c.position.set(...camPos(cam));
  c.lookAt(...cam.target);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  const p = v.clone().project(c);
  return [(p.x + 1) / 2 * BOX.width, (1 - p.y) / 2 * BOX.height];
}

const CALLOUTS = [
  { label: 'NEMA17 · 컵 회전', at: () => partBox('NEMA17'), dx: 260, dy: 40 },
  { label: 'MG996R · 후드', at: () => partBox('MG996R'), dx: -300, dy: -60 },
  { label: 'SG90 · 리프터', at: () => partBox('SG90'), dx: -280, dy: 90 },
  { label: '경사면 · 뒤집힌 큐브를 같은 자리에', at: () => groupBox((b) => /^P02/.test(b.inst)), dx: 290, dy: -120 },
];

const Lcd = ({ row0, row1, x, y, scale = 1 }) => (
  <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${scale})`, transformOrigin: 'left top', background: '#1d3fb8', border: '6px solid #222730', borderRadius: 6, padding: '8px 14px', fontFamily: MONO, fontSize: 30, lineHeight: '38px', color: '#eef2ff', whiteSpace: 'pre', width: 16 * 18.2 + 28 }}>
    <div>{row0.padEnd(16).slice(0, 16)}</div>
    <div>{row1.padEnd(16).slice(0, 16)}</div>
  </div>
);

// 펌웨어 execute(): 수 i 를 끝낼 때 (i & 3) == 0 이거나 마지막이면 "i+1/n" 을 띄운다
const lcdProgress = (done) => {
  if (done <= 0) return null;
  let shown = 0;
  for (let i = 0; i < done; i++) if ((i & 3) === 0 || i === N_MOVES - 1) shown = i + 1;
  return `${shown}/${N_MOVES}`;
};

const SEG_TITLE = { start: '① 시작', tlA: '② 풀이 타임랩스', flip: '③ 뒤집기', tlB: '② 풀이 타임랩스', end: '④ SOLVED!' };

const SimSolve = ({ frame, seg }) => {
  const fi = pickFlip(seg);
  const st = simAt(frame, seg, fi);
  const pose = poseOf(st.i, st.p);
  const zoom = ease(interpolate(frame, [seg.flip[0] - 14, seg.flip[0] + 6, seg.flip[1] - 6, seg.flip[1] + 12], [0, 1, 1, 0], CLAMP));
  const cam = mixCam({ ...CAM_WIDE, az: CAM_WIDE.az + frame * 0.03 }, CAM_FLIP, zoom);
  const done = st.i < 0 ? 0 : st.i >= RS.actions.length ? N_MOVES : RS.actions[st.i].turnsDone - (RS.actions[st.i].type === 'turn' && st.p < 1 ? 1 : 0);
  const lines = st.i < 0 ? [] : RS.actions.slice(Math.max(0, Math.min(st.i, RS.actions.length) - 5), Math.min(st.i + 1, RS.actions.length)).map((a) => a.line);
  const c = pose.cube;
  let cube = <Cube3D stickers={pose.stickers} move={c.move || null} t={c.t || 0} />;
  if (c.spin) cube = <group rotation={[0, c.spin, 0]}>{cube}</group>;
  if (c.flip != null) {
    // 앞 아래 모서리(y = −1.5, z = +1.5) 둘레로 +x 회전(x', 앞면이 아래로), 경사면을 따라 뒤로 slide 칸
    cube = (
      <group position={[0, -1.5, 1.5 - c.slide]}>
        <group rotation={[c.flip, 0, 0]}><group position={[0, 1.5, -1.5]}>{cube}</group></group>
      </group>
    );
  }
  const lcd = st.seg === 'end' ? ['SOLVED!', `${N_MOVES}mv`] : done > 0 ? ['EXECUTING', lcdProgress(done)] : ['SOLVING...', 'cross'];
  const rateTxt = st.seg === 'tlA' || st.seg === 'tlB' ? `×${Math.round(st.rate)}` : st.seg === 'flip' ? `×${st.rate.toFixed(2)}` : '×1';
  const calloutOp = interpolate(frame, [seg.flip[0] + 4, seg.flip[0] + 12, seg.flip[1] - 8, seg.flip[1]], [0, 1, 1, 0], CLAMP);
  const solvedOp = interpolate(frame, [seg.end[0], seg.end[0] + 8], [0, 1], CLAMP);
  return (
    <div style={{ position: 'absolute', ...BOX }}>
      <ThreeCanvas width={BOX.width} height={BOX.height} camera={{ fov: FOV, near: 5, far: 4000, position: camPos(cam), up: [0, 0, 1] }}>
        <CameraRig cam={cam} />
        <ambientLight intensity={1.0} />
        <hemisphereLight args={['#ffffff', '#5a6170', 0.8]} position={[0, 0, 400]} />
        <directionalLight position={[-150, 250, 400]} intensity={2.0} />
        <directionalLight position={[300, -200, 150]} intensity={0.6} />
        <Robot3D pose={pose} hoodOpacity={0.55}>
          <group quaternion={CUBE_BASIS.quaternion} scale={CUBE_BASIS.scale}>{cube}</group>
        </Robot3D>
      </ThreeCanvas>
      {calloutOp > 0 ? (
        <>
          <svg width={BOX.width} height={BOX.height} style={{ position: 'absolute', left: 0, top: 0, opacity: calloutOp }}>
            {CALLOUTS.map((co) => {
              const b = co.at();
              if (!b) return null;
              const [x, y] = project(cam, b.getCenter(new THREE.Vector3()));
              return (
                <g key={co.label}>
                  <circle cx={x} cy={y} r={5} fill={GOAL} />
                  <line x1={x} y1={y} x2={x + co.dx} y2={y + co.dy} stroke={GOAL} strokeWidth={1.5} />
                </g>
              );
            })}
          </svg>
          {CALLOUTS.map((co) => {
            const b = co.at();
            if (!b) return null;
            const [x, y] = project(cam, b.getCenter(new THREE.Vector3()));
            const lx = x + co.dx;
            const ly = y + co.dy;
            return (
              <div key={co.label} style={{
                position: 'absolute', top: ly - 20, left: co.dx > 0 ? lx + 6 : undefined, right: co.dx > 0 ? undefined : BOX.width - lx + 6,
                fontFamily: SANS, fontSize: 26, color: FG, background: 'rgba(11,12,15,0.85)', border: `1px solid ${GOAL}`, padding: '2px 10px', whiteSpace: 'nowrap', opacity: calloutOp,
              }}>{co.label}</div>
            );
          })}
        </>
      ) : null}
      <div style={{ position: 'absolute', left: 20, top: 16, fontFamily: MONO, fontSize: 20, color: DIM, lineHeight: '28px', whiteSpace: 'pre' }}>
        {lines.map((l, k) => <div key={k} style={{ color: k === lines.length - 1 ? FG : DIM }}>{l}</div>)}
      </div>
      <div style={{ position: 'absolute', right: 20, top: 14, textAlign: 'right', fontFamily: MONO }}>
        <div style={{ fontSize: 20, color: DIM }}>moves</div>
        <div style={{ fontSize: 56, color: FG, fontWeight: 700, lineHeight: '64px' }}>{done}<span style={{ color: '#55585f', fontWeight: 400 }}> / {N_MOVES}</span></div>
        <div style={{ fontSize: 28, color: GOAL, marginTop: 4 }}>{rateTxt}</div>
      </div>
      <Lcd row0={lcd[0]} row1={lcd[1]} x={BOX.width - 360} y={BOX.height - 120} scale={0.95} />
      {solvedOp > 0 ? (
        <div style={{ position: 'absolute', left: 0, width: BOX.width, top: 40, textAlign: 'center', fontFamily: MONO, fontSize: 72, fontWeight: 700, color: GOAL, opacity: solvedOp }}>SOLVED!</div>
      ) : null}
      <div style={{ position: 'absolute', left: 20, bottom: 14, fontFamily: MONO, fontSize: 20, color: '#7a7d84', background: 'rgba(11,12,15,0.8)', padding: '2px 8px' }}>
        simulation · seed {data.seed} · {RS.counts.turns} turns · {RS.counts.flips} flips · {RS.counts.spins} spins (mechanism.js)
      </div>
    </div>
  );
};

// ---------- 실물 클립 ----------
const VideoBox = ({ clip, from, to, slotFrames, fps }) => {
  const rot = ((clip.rotate || 0) + 360) % 360;
  const metaSwap = Math.abs(clip.rotation || 0) % 180 === 90;
  const dispW0 = metaSwap ? clip.height : clip.width;
  const dispH0 = metaSwap ? clip.width : clip.height;
  const swap = rot % 180 === 90;
  const outW = swap ? dispH0 : dispW0;
  const outH = swap ? dispW0 : dispH0;
  const [cx0, cx1] = clip.cropX || [0, 1];
  const visW = outW * (cx1 - cx0);
  const s = Math.min(BOX.width / visW, BOX.height / outH);
  const vw = visW * s;
  const vh = outH * s;
  const rate = Math.max(0.125, (to - from) / (slotFrames / fps));
  return (
    <div style={{ position: 'absolute', left: BOX.left + (BOX.width - vw) / 2, top: BOX.top + (BOX.height - vh) / 2, width: vw, height: vh, overflow: 'hidden', background: '#000' }}>
      <div style={{ position: 'absolute', left: -cx0 * outW * s, top: 0, width: outW * s, height: outH * s }}>
        <OffthreadVideo src={staticFile(clip.file)} muted trimBefore={Math.round(from * fps)} playbackRate={rate}
          style={{ position: 'absolute', width: dispW0 * s, height: dispH0 * s, left: (outW * s - dispW0 * s) / 2, top: (outH * s - dispH0 * s) / 2, transform: `rotate(${rot}deg)` }} />
      </div>
    </div>
  );
};

// 클립 구간 → 장면 자리. 타임랩스는 뒤집기 구간을 사이에 두고 앞·뒤로 나뉜다 (뒤집기가 타임랩스 밖이면 가운데에서 나눔)
export function realPieces(clip, seg) {
  const [t0, t1] = clip.timelapse;
  let a1 = clip.flip[0];
  let b0 = clip.flip[1];
  if (!(a1 > t0 && b0 < t1)) { a1 = (t0 + t1) / 2; b0 = a1; }
  return [
    { key: 'start', slot: seg.start, src: clip.start },
    { key: 'tlA', slot: seg.tlA, src: [t0, a1] },
    { key: 'flip', slot: seg.flip, src: clip.flip },
    { key: 'tlB', slot: seg.tlB, src: [b0, t1] },
    { key: 'end', slot: seg.end, src: clip.end },
  ];
}

const RealSolve = ({ frame, seg, clip, fps }) => {
  const pieces = realPieces(clip, seg);
  const cur = pieces.find((p) => frame >= p.slot[0] && frame < p.slot[1]) || pieces[pieces.length - 1];
  const slotSec = (cur.slot[1] - cur.slot[0]) / fps;
  const rate = Math.max(0.125, (cur.src[1] - cur.src[0]) / slotSec);
  const rateTxt = cur.key === 'tlA' || cur.key === 'tlB' ? `×${Math.round(rate)}` : `×${rate.toFixed(2)}`;
  return (
    <>
      {pieces.map((p, k) => {
        const len = p.slot[1] - p.slot[0] + (k < pieces.length - 1 ? SOLVE_XFADE : 0);
        return (
          <Sequence key={p.key} from={p.slot[0]} durationInFrames={Math.max(1, len)} layout="none">
            <Fader first={k === 0}>
              <VideoBox clip={clip} from={p.src[0]} to={p.src[1]} slotFrames={p.slot[1] - p.slot[0]} fps={fps} />
            </Fader>
          </Sequence>
        );
      })}
      <div style={{ position: 'absolute', right: BOX.left + 16, top: BOX.top + 12, fontFamily: MONO, fontSize: 28, color: GOAL, background: 'rgba(11,12,15,0.75)', padding: '2px 10px' }}>{rateTxt}</div>
    </>
  );
};

// 구간 사이 디졸브: 다음 구간이 위에 겹쳐 SOLVE_XFADE 프레임 동안 떠오른다
const Fader = ({ first, children }) => {
  const f = useCurrentFrame();
  const o = first ? 1 : interpolate(f, [0, SOLVE_XFADE], [0, 1], CLAMP);
  return <div style={{ position: 'absolute', inset: 0, opacity: o }}>{children}</div>;
};

export const Solve = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clip = timeline.clips.solve;
  const seg = solveSegments(scene);
  const cur = Object.entries(seg).find(([, [a, b]]) => frame >= a && frame < b);
  const segKey = cur ? cur[0] : 'end';
  return (
    <Frame scene={scene} index={4} name="solve">
      <div style={{ position: 'absolute', left: 0, width: 1920, top: 64, textAlign: 'center' }}>
        <span style={{ fontFamily: SANS, fontSize: 46, color: FG, fontWeight: 700 }}>실제 풀이</span>
        <span style={{ fontFamily: SANS, fontSize: 36, color: DIM, marginLeft: 22 }}>{SEG_TITLE[segKey]}</span>
      </div>
      {clip && clip.exists ? <RealSolve frame={frame} seg={seg} clip={clip} fps={fps} /> : <SimSolve frame={frame} seg={seg} />}
    </Frame>
  );
};
