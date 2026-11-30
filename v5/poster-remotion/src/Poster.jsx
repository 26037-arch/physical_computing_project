// 포스터 한 장 (설계 1214 × 1718 px = 257 × 364 mm). mode = 'still' (정지판) | 'loop' (움직이는 버전, 같은 배치).
// 모든 글자는 src/generated/poster.json (scripts/data.mjs → check.mjs 로 근거 대조) 에서 온다.
import { useRef } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import C from './generated/poster.json';
import { CupFig, FaceGrid, IdaFig, Lcd, Qr, ReorientNet, Warn } from './components/Figs.jsx';
import { LayoutCheck } from './components/LayoutCheck.jsx';
import { Rich } from './components/Rich.jsx';
import { RobotView } from './components/RobotView.jsx';
import { useFonts } from '../../video/src/components/Fonts.jsx';
import { ACTS, LOOP_SEQ, MOVE_OPS, REWIND_RATE, STILL_POSE, camAz, cupDotAt, idaAt, poseOf, robotAt, statAt, stepGlow } from './lib/loop.js';
import { ACC, BG, CUBE, DIM, FG, H, LINE, MONO, PANEL, SANS, W, mm, pt } from './theme.js';

const monoFont = { fontFamily: MONO, fontVariantLigatures: 'none', fontFeatureSettings: '"liga" 0, "calt" 0' };
const SEC_FACE = { white: CUBE.U, green: CUBE.F, red: CUBE.R, orange: CUBE.L, blue: CUBE.B };

const Head = ({ face, num, title }) => (
  <h2 style={{ display: 'flex', alignItems: 'center', gap: mm(2), fontSize: pt(17), fontWeight: 800, lineHeight: 1.2, margin: 0, marginBottom: mm(3.5), height: mm(8) }}>
    <i style={{ display: 'block', width: mm(4.2), height: mm(4.2), borderRadius: mm(0.8), flex: 'none', background: SEC_FACE[face] }} />
    {num ? <span style={{ ...monoFont, fontSize: pt(15), color: ACC[face] }}>{num}</span> : null}
    <span><Rich s={title} /></span>
  </h2>
);

const Kv = ({ rows, kw = 24, size = 10.5 }) => (
  <div data-body style={{ display: 'grid', gridTemplateColumns: `${mm(kw)}px 1fr`, rowGap: mm(1.6), fontSize: pt(size), lineHeight: 1.45, alignItems: 'baseline' }}>
    {rows.map((r, i) => (
      <div key={i} style={{ display: 'contents' }}>
        <span style={{ fontWeight: 700 }}>{r.warn ? <Warn color={ACC.yellow} /> : null}<Rich s={r.k} /></span>
        <span><Rich s={r.v} /></span>
      </div>
    ))}
  </div>
);

export const Poster = ({ mode = 'still' }) => {
  useFonts();
  const frame = useCurrentFrame();
  const pageRef = useRef(null);
  const loop = mode === 'loop';

  // ---- 움직이는 값 ----
  const rob = loop ? robotAt(frame) : null;
  const pose = loop ? poseOf(rob.i, rob.p) : STILL_POSE;
  const az = loop ? camAz(frame) : -62;
  const stat = loop ? statAt(frame) : { alpha: 1, u: 1 };
  const ida = loop ? idaAt(frame) : null;
  const dot = loop ? cupDotAt(frame) : null;
  const curOps = loop && rob.moveIndex >= 0 && rob.phase !== 'wait' ? MOVE_OPS[rob.moveIndex] : null;

  const statVal = (s) => {
    if (!loop) return s.v.t;
    const n = +s.v.t;
    return String(Math.round(n * stat.u));
  };

  const G = ACC.green;
  const line = `1px solid ${LINE}`;

  return (
    <AbsoluteFill style={{ background: BG }}>
      <div ref={pageRef} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, padding: `${mm(11)}px ${mm(12)}px ${mm(8)}px`, display: 'flex', flexDirection: 'column', gap: mm(7), boxSizing: 'border-box', color: FG, fontFamily: SANS, fontSize: pt(10.5), lineHeight: 1.42, wordBreak: 'keep-all', overflow: 'hidden' }}>

        {/* ---- 머리 ---- */}
        <header data-box="header">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: pt(9.5), color: DIM, paddingBottom: mm(2), borderBottom: `${mm(0.4)}px solid ${FG}` }}>
            <span><Rich s={C.top.left} /></span><span><Rich s={C.top.right} /></span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'end', gap: mm(8), marginTop: mm(4) }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: mm(5) }}>
                <FaceGrid size={mm(4.6)} />
                <h1 style={{ fontSize: pt(54), lineHeight: 1, fontWeight: 900, letterSpacing: '-0.02em', margin: 0 }}><Rich s={C.title} /></h1>
              </div>
              <p data-body style={{ fontSize: pt(14), fontWeight: 500, lineHeight: 1.4, margin: 0, marginTop: mm(3) }}><Rich s={C.lead} /></p>
            </div>
            <div style={{ display: 'flex', gap: mm(6), textAlign: 'right' }}>
              {C.stats.map((s, i) => (
                <div key={i}>
                  <div style={{ ...monoFont, fontSize: pt(26), fontWeight: 700, lineHeight: 1, color: [ACC.yellow, FG, FG][i], opacity: stat.alpha }}>
                    <span data-fact={s.v.fact}>{statVal(s)}</span>
                    <small style={{ fontFamily: SANS, fontSize: pt(11), marginLeft: mm(0.6), color: FG }}>{s.unit}</small>
                  </div>
                  <div style={{ fontSize: pt(9), color: DIM, marginTop: mm(1) }}><Rich s={s.cap} /></div>
                </div>
              ))}
            </div>
          </div>
        </header>

        {/* ---- 주인공 행: 산출물 | 사용 방법 ---- */}
        <section style={{ display: 'grid', gridTemplateColumns: `${mm(108)}px 1fr`, gap: mm(8) }}>
          <div data-box="product">
            <Head face="white" title={C.product.head} />
            <div style={{ position: 'relative', width: mm(108), height: mm(72), borderRadius: mm(2), overflow: 'hidden', background: `radial-gradient(ellipse at 50% 42%, #1d2129 0%, ${PANEL} 55%, ${BG} 100%)`, border: line }}>
              {C.photo ? (
                <Img src={staticFile('product.png')} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              ) : (
                <RobotView width={Math.round(mm(108))} height={Math.round(mm(72))} pose={pose} az={az} />
              )}
              {loop && !C.photo ? (
                <>
                  <div style={{ position: 'absolute', left: mm(2), top: mm(2), ...monoFont, fontSize: pt(10), lineHeight: 1.3, background: 'rgba(11,12,15,0.72)', padding: `${mm(0.6)}px ${mm(1.4)}px`, borderRadius: 3 }}>
                    {LOOP_SEQ.map((m, i) => (
                      <span key={i} style={{ marginRight: mm(1.6), fontWeight: 700, color: i === rob.moveIndex && rob.phase !== 'wait' ? ACC.yellow : i < rob.moveIndex ? FG : DIM }}>{m}</span>
                    ))}
                    <div style={{ fontSize: pt(8.5), color: DIM, fontWeight: 400 }}>{rob.act && rob.phase !== 'wait' ? rob.act.line : ' '}</div>
                  </div>
                  <div style={{ position: 'absolute', right: mm(2), top: mm(2), fontFamily: SANS, fontSize: pt(10), fontWeight: 700, color: rob.phase === 'rewind' ? DIM : ACC.yellow, background: 'rgba(11,12,15,0.72)', padding: `${mm(0.6)}px ${mm(1.4)}px`, borderRadius: 3 }}>
                    {rob.phase === 'rewind' ? C.product.rewind.t : C.product.rate.t}
                  </div>
                </>
              ) : null}
            </div>
            <div style={{ fontSize: pt(9), color: DIM, marginTop: mm(1.6) }}><Rich s={loop && !C.photo ? C.product.loopCaption : C.product.caption} /></div>
            <div style={{ marginTop: mm(4), borderTop: line, paddingTop: mm(3.5) }}>
              <b data-body style={{ display: 'block', fontSize: pt(10.5), marginBottom: mm(1.6) }}><Rich s={C.fix.head} /></b>
              <Kv rows={C.fix.rows} size={10} />
            </div>
          </div>

          <div data-box="usage">
            <Head face="green" title={C.usage.head} />
            <Kv rows={C.usage.prep} />
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: mm(3.5), borderTop: line }}>
              {C.usage.steps.map((s, i) => {
                const g = loop ? stepGlow(frame, i) : 0;
                return (
                  <div key={i} data-box={'step' + (i + 1)} style={{ position: 'relative', display: 'grid', gridTemplateColumns: `${mm(8)}px 1fr auto`, columnGap: mm(3), alignItems: 'center', padding: `${mm(2.8)}px 0`, borderBottom: line }}>
                    <div data-deco style={{ position: 'absolute', left: -mm(2), right: 0, top: 0, bottom: 0, background: G, opacity: 0.1 * g, pointerEvents: 'none' }} />
                    <div data-deco style={{ position: 'absolute', left: -mm(2), width: mm(0.8), top: mm(1), bottom: mm(1), background: G, opacity: g }} />
                    <span style={{ ...monoFont, fontWeight: 800, fontSize: pt(24), color: G, lineHeight: 1 }}><Rich s={s.n} /></span>
                    <div data-body style={{ fontSize: pt(11), lineHeight: 1.38 }}>
                      <b style={{ fontSize: pt(13), marginRight: mm(1.6) }}><Rich s={s.title} /></b><Rich s={s.text} />
                    </div>
                    {s.shot ? (
                      <Img src={staticFile(s.shot)} style={{ width: mm(52), display: 'block', border: line, borderRadius: 3, boxShadow: g > 0 ? `0 0 0 ${2 * g}px ${G}` : 'none' }} />
                    ) : (
                      <div style={{ justifySelf: 'end' }}><Lcd rows={s.lcd} glow={g} /></div>
                    )}
                  </div>
                );
              })}
            </div>
            <div data-body style={{ marginTop: mm(3.5), paddingLeft: mm(11), fontSize: pt(10.5), lineHeight: 1.5 }}><Rich s={C.usage.again} /></div>
          </div>
        </section>

        {/* ---- 핵심 기능 카드 3장 ---- */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: mm(7) }}>
          <div data-box="card-mech" style={{ display: 'flex', flexDirection: 'column' }}>
            <Head face="red" num={C.mech.num} title={C.mech.head} />
            <div data-body style={{ display: 'grid', gridTemplateColumns: `${mm(5)}px 1fr`, rowGap: mm(1), fontSize: pt(10.5), lineHeight: 1.4, marginBottom: mm(3.5) }}>
              {C.mech.parts.map((p) => (
                <div key={p.k} style={{ display: 'contents' }}><b style={{ color: ACC.red }}>{p.k}</b><span><Rich s={p.v} /></span></div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', rowGap: mm(3), columnGap: mm(2) }}>
              {C.mech.reorient.map((r) => {
                const on = curOps && curOps === r.ops.t ? 1 : 0;
                return (
                  <div key={r.pos} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: mm(0.6), fontSize: pt(10), lineHeight: 1.25, textAlign: 'center' }}>
                    <ReorientNet p={r.pos} color={CUBE.R} on={on} />
                    <b style={{ color: on ? ACC.yellow : FG }}>{r.name}</b>
                    <span data-fact={r.ops.fact} style={{ ...monoFont, fontSize: pt(8.5), color: on ? ACC.yellow : ACC.red, fontWeight: 700, whiteSpace: 'nowrap' }}>{r.ops.t}</span>
                  </div>
                );
              })}
            </div>
            <div data-body style={{ fontSize: pt(11), lineHeight: 1.45, marginTop: 'auto', paddingTop: mm(3.5) }}><Rich s={C.mech.text} /></div>
          </div>

          <div data-box="card-cup" style={{ display: 'flex', flexDirection: 'column' }}>
            <Head face="orange" num={C.cup.num} title={C.cup.head} />
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CupFig c={C.cup} color={ACC.orange} dot={dot} /></div>
            <div data-body style={{ fontSize: pt(11), lineHeight: 1.45, paddingTop: mm(3.5) }}><Rich s={C.cup.text} /></div>
          </div>

          <div data-box="card-ida" style={{ display: 'flex', flexDirection: 'column' }}>
            <Head face="blue" num={C.ida.num} title={C.ida.head} />
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IdaFig ida={C.ida} color={ACC.blue} st={ida} /></div>
            <div data-body style={{ fontSize: pt(11), lineHeight: 1.45, paddingTop: mm(3.5) }}><Rich s={C.ida.text} /></div>
          </div>
        </section>

        {/* ---- 아래: QR · 레포 ---- */}
        <footer data-box="foot" style={{ display: 'grid', gridTemplateColumns: `${mm(26)}px 1fr`, gap: mm(6), alignItems: 'center', marginTop: 'auto', borderTop: `${mm(0.4)}px solid ${FG}`, paddingTop: mm(4) }}>
          <Qr qr={C.qr} size={mm(26)} color={BG} bg={FG} />
          <div>
            <div style={{ ...monoFont, fontSize: pt(11.5), fontWeight: 700 }}><Rich s={C.foot.url} /></div>
            <div data-body style={{ fontSize: pt(11), marginTop: mm(1) }}><Rich s={C.foot.more} /></div>
            <div style={{ fontSize: pt(8.5), color: DIM, marginTop: mm(2), lineHeight: 1.4 }}><Rich s={C.foot.refs} /></div>
          </div>
        </footer>
      </div>
      <LayoutCheck pageRef={pageRef} tag={mode} />
    </AbsoluteFill>
  );
};

export { ACTS, REWIND_RATE };
