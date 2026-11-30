// 가운데 패널: Remotion Player 로 3D 큐브를 그린다.
//   paint   : 칠하는 배치를 그대로 (천천히 회전, 잘못 칠한 칸은 빨갛게)
//   preview : 연결 없이 웹 안의 풀이기(v5/sim/solver.js — 펌웨어와 같은 알고리즘)로 만든 수열을 재생
//   live    : 로봇이 보낸 TOTAL 수열을, 받은 TURN 줄 수에 맞춰 재생 (지금 몇 번째 수인지 강조)
// 시작 배치는 TOTAL 수열의 역순을 다 맞춘 상태에 적용해 만든다 → 보낸 배치·시연 D 섞기 어느 쪽이든 로봇 모델과 같다.
import { Player } from '@remotion/player';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CubeScene } from './CubeScene.jsx';
import { applyMove } from './cube3d.js';

const FPS = 30, FPM = 18, LOOP = 720;
const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
const SLOTS = ['CROSS', 'F2L', 'OLL', 'PLL'];
const inv = (m) => (m.endsWith('2') ? m : m.endsWith("'") ? m[0] : m + "'");
const undo = (moves) => moves.slice().reverse().map(inv).reduce(applyMove, SOLVED);

// 단계 줄(이름, 수)을 CROSS/F2L/OLL/PLL 네 칸으로 모은다
const groupStages = (list) => SLOTS.map((k) => {
  const items = list.filter((s) => s.name.startsWith(k));
  return { key: k, has: items.length > 0, n: items.reduce((a, s) => a + s.n, 0), label: items.map((s) => s.name).join(' · ') };
});

export const View3D = () => {
  const colors = window.CubeCore.COLOR;
  const [view, setView] = useState(() => window.__view || { fc: SOLVED, bad: [], ok: true });
  const [mode, setMode] = useState('paint');
  const [sol, setSol] = useState(null);          // { start, moves }
  const [stages, setStages] = useState([]);      // [{ name, n }]
  const [done, setDone] = useState(null);        // { ok, sub }
  const [idx, setIdx] = useState(0);             // 강조할 수 번호 (0..n). 실행 동기화 중 멈춰 있으면 마지막으로 받은 TURN 의 수
  const [rot, setRot] = useState({ yaw: 0, pitch: 0 });
  const [msg, setMsg] = useState('');
  const player = useRef(null);
  const cur = useRef(0), target = useRef(0), modeRef = useRef('paint'), solRef = useRef(null);
  modeRef.current = mode; solRef.current = sol;

  // 기존 페이지 스크립트(index.html)가 보내는 알림
  useEffect(() => {
    const bus = window.__bus;
    const onView = (e) => {
      setView(e.detail);
      if (modeRef.current === 'preview') { setMode('paint'); setSol(null); setStages([]); setDone(null); }
    };
    const onSolve = (e) => {
      const d = e.detail;
      if (d.kind === 'reset') { setMode('live'); setSol(null); setStages([]); setDone(null); cur.current = target.current = 0; setIdx(0); setMsg('로봇이 풀이를 계산하는 중'); }
      else if (d.kind === 'stage') setStages((s) => s.concat([{ name: d.name, n: d.n }]));
      else if (d.kind === 'total') {
        setMode('live'); setSol({ start: undo(d.moves), moves: d.moves }); cur.current = target.current = 0; setIdx(0);
        setMsg(d.moves.length === d.n ? '' : 'TOTAL 수열 길이가 다릅니다 (' + d.moves.length + ' / ' + d.n + ')');
      }
      else if (d.kind === 'turn') target.current = Math.min(d.done, solRef.current ? solRef.current.moves.length : d.done) * FPM;
      else if (d.kind === 'solved') { setDone(d); if (d.ok && solRef.current) target.current = solRef.current.moves.length * FPM; }
      else if (d.kind === 'abort') setMsg('실행 중단 — 로그를 확인하세요');
    };
    bus.addEventListener('view', onView); bus.addEventListener('solve', onSolve);
    if (window.__view) setView(window.__view);
    return () => { bus.removeEventListener('view', onView); bus.removeEventListener('solve', onSolve); };
  }, []);

  const n = sol ? sol.moves.length : 0;
  const total = mode === 'paint' || !sol ? LOOP : n * FPM + FPS;

  // frame 진행: 30 fps 타이머가 Player 를 seekTo 로 움직인다
  useEffect(() => {
    const h = setInterval(() => {
      const p = player.current; if (!p) return;
      const m = modeRef.current, s = solRef.current;
      if (m === 'paint' || !s) cur.current = (cur.current + 1) % LOOP;
      else if (m === 'preview') { cur.current = Math.min(cur.current + 1, s.moves.length * FPM + FPS - 1); target.current = cur.current; }
      else {
        const gap = target.current - cur.current;
        if (gap > 0) cur.current += Math.max(1, Math.ceil(gap / 10));
        else if (gap < 0) cur.current = target.current;
      }
      p.seekTo(Math.round(cur.current));
      let i = s ? Math.min(s.moves.length, Math.floor(cur.current / FPM)) : 0;
      const at = i;
      // 로봇은 TURN 줄을 그 수를 시작할 때 보낸다 → 3D 가 따라잡아 멈춰 있으면 방금 받은 수(아직 도는 중)를 강조
      if (m === 'live' && s && i > 0 && i < s.moves.length && cur.current === target.current) i -= 1;
      setIdx((o) => (o === i ? o : i));
      window.__anim = { mode: m, n: s ? s.moves.length : 0, idx: at, hl: i, frame: Math.round(cur.current), target: target.current, start: s ? s.start : null, moves: s ? s.moves : null };
    }, 1000 / FPS);
    return () => clearInterval(h);
  }, []);

  const preview = useCallback(() => {
    const v = window.__view;
    if (!v || !v.ok) { setMsg('검사를 통과한 배치만 풀어 볼 수 있습니다'); return; }
    if (v.fc === SOLVED) { setMsg('다 맞춘 상태입니다 — 섞인 큐브를 칠하세요'); return; }
    try {
      const L = window.CubeLib, cube = new L.Cube();
      cube.cp = v.cp.slice(); cube.co = v.co.slice(); cube.ep = v.ep.slice(); cube.eo = v.eo.slice();
      const r = new window.CubeSolver.Solver().solve(cube);
      const moves = r.moves.map(L.moveName);
      setSol({ start: v.fc, moves }); setStages(r.stages.map((s) => ({ name: s.name, n: s.moves.length })));
      setDone(null); cur.current = target.current = 0; setIdx(0); setMode('preview');
      setMsg('');
    } catch (e) { setMsg('풀이 실패: ' + e.message); }
  }, []);
  const backToPaint = () => { setMode('paint'); setSol(null); setStages([]); setDone(null); setMsg(''); cur.current = 0; };

  // 드래그로 돌려 보기
  const drag = useRef(null);
  const onDown = (e) => { drag.current = { x: e.clientX, y: e.clientY, ...rot }; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    const d = drag.current; if (!d) return;
    setRot({ yaw: d.yaw + (e.clientX - d.x) * 0.012, pitch: Math.max(-1.3, Math.min(1.1, d.pitch + (e.clientY - d.y) * 0.01)) });
  };
  const onUp = () => { drag.current = null; };

  const showSolve = mode !== 'paint' && sol;
  const inputProps = useMemo(() => ({
    start: showSolve ? sol.start : view.fc,
    moves: showSolve ? sol.moves : [],
    bad: showSolve ? [] : view.bad,
    fpm: FPM, yaw: rot.yaw, pitch: rot.pitch, colors,
    spin: !showSolve, glow: done && done.ok && idx >= n ? 0.55 : 0,
  }), [showSolve, sol, view, rot, colors, done, idx, n]);

  // 단계 막대: 단계별 수를 TOTAL 길이에 비례해 나눠 지금 수가 어느 단계인지 표시
  const groups = groupStages(stages);
  const raw = groups.reduce((a, g) => a + g.n, 0);
  let acc = 0, curStage = -1;
  groups.forEach((g, k) => { const lo = acc; acc += g.n; const hi = raw ? Math.round(acc * n / raw) : 0; g.lo = raw ? Math.round(lo * n / raw) : 0; g.hi = hi; if (n && idx < n && g.n && idx >= g.lo && idx < hi) curStage = k; });

  const tick = useRef(null);
  useEffect(() => {
    const box = tick.current; if (!box) return;
    const el = box.querySelector('.cur');
    box.scrollTop = el ? Math.max(0, el.offsetTop - box.offsetTop - 4) : 0;
  }, [idx, sol]);

  const modeText = { paint: '칠한 배치', preview: '미리보기 (웹 풀이기)', live: '로봇 실행 동기화' }[mode];
  const curMove = sol && idx < n ? sol.moves[idx] : '';
  const status = !sol ? (mode === 'live' ? '계산 중…' : view.bad.length ? '빨간 칸 ' + view.bad.length + '개' : (view.ok ? '검사 통과' : '검사 실패'))
    : (idx < n ? '수 ' + (idx + 1) + ' / ' + n + ' · ' + curMove : n + '수 완료');

  return (
    <>
      <div className="v3-head"><b>3D 미리보기</b><span style={{ color: 'var(--sub)', fontSize: 11.5 }}>드래그로 돌려 보기</span><span className="mode" id="v3mode">{modeText}</span></div>
      <div className="v3-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <Player
          key={showSolve ? 'solve' : 'paint'}
          ref={player}
          component={CubeScene}
          inputProps={inputProps}
          durationInFrames={Math.max(1, total)}
          fps={FPS}
          compositionWidth={600}
          compositionHeight={600}
          controls={false}
          clickToPlay={false}
          doubleClickToFullscreen={false}
          acknowledgeRemotionLicense
          style={{ width: '100%', height: '100%' }}
        />
        {!showSolve && view.bad.length ? <div className="v3-err">잘못 칠한 칸 {view.bad.length}개 (빨간 칸)</div> : null}
        {done ? <div className="v3-done" id="v3done" style={done.ok ? null : { color: '#ffb3b3', textShadow: '0 0 12px #ff4d4d' }}>{done.ok ? '완료! ' + done.sub : '확인 필요 — ' + done.sub}</div> : null}
        <div className="v3-hint">{mode === 'live' ? 'TURN 줄을 받을 때마다 한 수씩 진행' : mode === 'preview' ? '로봇과 같은 CFOP 풀이기로 계산한 수열' : '왼쪽 전개도와 같은 배치 (흰 위 · 초록 앞)'}</div>
      </div>
      <div className="v3-stages" id="v3stages">
        {groups.map((g, k) => (
          <div key={g.key} title={g.label} className={(k === curStage ? 'on' : '') + (g.has && n && idx >= g.hi ? ' done' : '')}>
            {g.key} <b>{g.has ? g.n + '수' : '-'}</b>
          </div>
        ))}
      </div>
      <div className="v3-tick" id="v3tick" ref={tick} style={{ position: 'relative' }}>
        {sol ? sol.moves.map((m, k) => <span key={k} className={k < idx ? 'd' : k === idx ? 'cur' : ''}>{m}</span>)
          : <span>{mode === 'live' ? '로봇이 TOTAL 수열을 보내면 여기에 나옵니다' : '수열 없음 — 「풀이 보기」를 누르거나 로봇에서 ④ 풀기'}</span>}
      </div>
      <div className="v3-row">
        <button id="btnPreview" onClick={preview} disabled={!view.ok || mode === 'live' && !done}>미리보기: 풀이 보기</button>
        <button id="btnBack" onClick={backToPaint} disabled={mode === 'paint'}>칠한 배치로</button>
        <span className="st" id="v3status">{msg || status}</span>
      </div>
    </>
  );
};
