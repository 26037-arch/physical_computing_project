import { interpolate, useCurrentFrame } from 'remotion';
import data from '../../data/algo_seed1.json';
import { Frame } from '../components/Overlay.jsx';
import { ACTUATORS, REPO, deriveFacts, fmt } from '../lib/facts.js';
import { DIM, FG, MONO, SANS } from '../theme.js';

const F = deriveFacts(data);
const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

export const Outro = ({ scene }) => {
  const frame = useCurrentFrame();
  const items = [
    { big: String(F.totalMoves), small: 'moves' },
    { big: fmt(F.crossNodes), small: 'cross nodes' },
    { big: `${ACTUATORS.steppers} + ${ACTUATORS.servos}`, small: `${ACTUATORS.steppers} stepper + ${ACTUATORS.servos} servos` },
  ];
  return (
    <Frame scene={scene} index={5} name="summary">
      {/* 마무리 카드: 제목 · 팀 · 레포 */}
      <div style={{ position: 'absolute', left: 0, width: 1920, top: 130, textAlign: 'center', opacity: interpolate(frame, [0, 10], [0, 1], CLAMP) }}>
        <div style={{ fontFamily: SANS, fontSize: 64, fontWeight: 700, color: FG }}>큐브 풀이 로봇 <span style={{ fontFamily: MONO }}>V5H</span></div>
        <div style={{ fontFamily: SANS, fontSize: 30, color: DIM, marginTop: 14 }}>1반 6팀 · 1103 김재혁 · 1105 나준우 · 컴퓨터과학2 피지컬컴퓨팅</div>
      </div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 380, display: 'flex', justifyContent: 'space-around' }}>
        {items.map((it, i) => {
          const o = interpolate(frame, [4 + i * 7, 14 + i * 7], [0, 1], CLAMP);
          return (
            <div key={i} style={{ textAlign: 'center', fontFamily: MONO, opacity: o, width: 520 }}>
              <div style={{ fontSize: 108, fontWeight: 700, color: FG, lineHeight: '130px' }}>{it.big}</div>
              <div style={{ fontSize: 28, color: DIM, marginTop: 6 }}>{it.small}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, width: 1920, top: 700, textAlign: 'center', fontFamily: MONO, fontSize: 32, color: FG, opacity: interpolate(frame, [24, 34], [0, 1], CLAMP) }}>
        {REPO}
      </div>
    </Frame>
  );
};
