// Remotion 컴포지션: 54자 배치 start 에서 moves 를 한 수씩 층 회전으로 재생한다.
// 3D 기하·층 회전 방향은 v5/video/src/lib/cube.js(= ./cube3d.js, 영상과 같은 파일) 그대로.
// frame = 수 번호 × fpm + 수 안의 진행. 바깥(View3D)이 seekTo 로 frame 을 정한다.
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useMemo } from 'react';
import { CUBIES, FACELETS, parseMove, inLayer, applyMove } from './cube3d.js';

const STICKER_ROT = {
  '1,0,0': [0, Math.PI / 2, 0], '-1,0,0': [0, -Math.PI / 2, 0],
  '0,1,0': [-Math.PI / 2, 0, 0], '0,-1,0': [Math.PI / 2, 0, 0],
  '0,0,1': [0, 0, 0], '0,0,-1': [0, Math.PI, 0],
};
const lighten = (hex, g) => '#' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  .map((v) => Math.round(v + (255 - v) * 0.3 * g).toString(16).padStart(2, '0')).join('');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const Cubie = ({ p, stickers, state, colors, bad, blink, glow }) => (
  <group position={p}>
    <mesh>
      <boxGeometry args={[0.97, 0.97, 0.97]} />
      <meshLambertMaterial color="#121317" />
    </mesh>
    {stickers.map((i) => {
      const n = FACELETS[i].n, r = STICKER_ROT[n.join(',')];
      const isBad = bad.has(i);
      const base = colors[state[i]] || '#555';
      return (
        <group key={i}>
          {isBad ? (
            <mesh position={[n[0] * 0.4862, n[1] * 0.4862, n[2] * 0.4862]} rotation={r}>
              <planeGeometry args={[0.97, 0.97]} />
              <meshBasicMaterial color="#ff2b2b" transparent opacity={0.35 + 0.65 * blink} />
            </mesh>
          ) : null}
          {glow > 0.01 ? (
            <mesh position={[n[0] * 0.4865, n[1] * 0.4865, n[2] * 0.4865]} rotation={r}>
              <planeGeometry args={[0.84 + 0.12 * glow, 0.84 + 0.12 * glow]} />
              <meshBasicMaterial color="#fff4cf" transparent opacity={0.75 * glow} />
            </mesh>
          ) : null}
          <mesh position={[n[0] * 0.488, n[1] * 0.488, n[2] * 0.488]} rotation={r}>
            <planeGeometry args={isBad ? [0.7, 0.7] : [0.84, 0.84]} />
            <meshLambertMaterial color={glow > 0.01 ? lighten(base, glow) : base} />
          </mesh>
        </group>
      );
    })}
  </group>
);

export const CubeScene = ({ start, moves = [], fpm = 18, yaw = 0, pitch = 0, bad = [], glow = 0, spin = true, colors }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const states = useMemo(() => {
    const out = [start];
    for (const m of moves) out.push(applyMove(out[out.length - 1], m));
    return out;
  }, [start, moves]);
  const badSet = useMemo(() => new Set(bad), [bad]);
  const n = moves.length;
  const idx = Math.min(n, Math.floor(frame / fpm));
  let stickers = states[idx], axis = null, angle = 0;
  if (idx < n) {
    const t = Math.max(0, Math.min(1, ((frame % fpm) / fpm - 0.08) / 0.84));
    const pm = parseMove(moves[idx]);
    axis = pm.axis; angle = pm.angle * ease(t);
  }
  const moving = [], still = [];
  for (const c of CUBIES) (axis && inLayer(c.p, axis) ? moving : still).push(c);
  const rot = axis ? [axis[0] * angle, axis[1] * angle, axis[2] * angle] : [0, 0, 0];
  const turn = yaw + (spin ? frame * 0.0087 : 0);
  const blink = 0.5 + 0.5 * Math.cos(frame * 0.2);
  const common = { state: stickers, colors, bad: badSet, blink, glow };
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #171a20 0%, #0b0c0f 70%)' }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 30, position: [0, 0, 11.6], near: 0.1, far: 100 }}>
        <ambientLight intensity={1.7} />
        <directionalLight position={[4, 8, 6]} intensity={1.6} />
        <directionalLight position={[-6, -2, 3]} intensity={0.5} />
        <group rotation={[0.5 + pitch, 0, 0]}>
          <group rotation={[0, -0.62 + turn, 0]}>
            {still.map((c) => <Cubie key={c.p.join()} {...c} {...common} />)}
            <group rotation={rot}>
              {moving.map((c) => <Cubie key={c.p.join()} {...c} {...common} />)}
            </group>
          </group>
        </group>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
