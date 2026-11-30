// v5/web/check.mjs — 배치 입력 페이지(index.html) 검사.
//   node v5/web/check.mjs              순수 검사 + 헤드리스 Chrome(스크린샷 3장, 가짜 시리얼 단계 흐름)
//   node v5/web/check.mjs --no-browser 순수 검사만
// 순수 검사: index.html 의 <script id="cube-core"> 를 그대로 꺼내 실행한다(사본 없음).
//   1) 위치표가 v5/sim/cube.js 와 같은가  2) 전개도 칸 → 조각 좌표가 위치표·면 이웃과 맞는가
//   3) 시드 1~50 섞기 → 유효  4) 스티커 두 개 바꾸기(색이 다른 모든 쌍) → 무효  5) 꼬임·뒤집힘·패리티·경계 입력
// 의존 패키지 없음 (Node 22 fetch·WebSocket). 브라우저: CHROME_PATH 또는 /usr/bin/google-chrome.
import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(here, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const require = createRequire(import.meta.url);
const Lib = require(path.join(here, '..', 'sim', 'cube.js'));

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL ' + msg); } };

// ---- 핵심 코드 꺼내기 ----
const m = /<script id="cube-core">([\s\S]*?)<\/script>/.exec(html);
if (!m) { console.log('FAIL cube-core 블록 없음'); process.exit(1); }
const ctx = {}; ctx.globalThis = ctx;
vm.runInNewContext(m[1], ctx);
const C = ctx.CubeCore;

// 1) 위치표 == cube.js
const J = x => JSON.stringify(x);
ok(J(C.CORNER_FACELET) === J(Lib.CORNER_FACELET), 'CORNER_FACELET != cube.js');
ok(J(C.EDGE_FACELET) === J(Lib.EDGE_FACELET), 'EDGE_FACELET != cube.js');
ok(J(Lib.CORNER_COLOR.map(c => c.map(f => Lib.FACES[f]).join(''))) === J([...C.CORNER_NAMES]), 'CORNER_COLOR != CORNER_NAMES');
ok(J(Lib.EDGE_COLOR.map(c => c.map(f => Lib.FACES[f]).join(''))) === J([...C.EDGE_NAMES]), 'EDGE_COLOR != EDGE_NAMES');
ok(C.FACES === Lib.FACES, 'FACES 순서');
console.log('위치표 비교 (cube.js): ' + (fails ? '불일치' : '같음'));

// 2) 전개도 칸 → 조각 좌표 매핑 (면을 보는 방향 VIEW 가 위치표와 맞는가)
const AX = { U: [1, 1], D: [1, -1], R: [0, 1], L: [0, -1], F: [2, 1], B: [2, -1] };
const expectPos = name => { const p = [0, 0, 0]; for (const ch of name) p[AX[ch][0]] = AX[ch][1]; return p; };
let mapFails = 0;
const chk = (c, msg) => { if (!c) mapFails++; ok(c, msg); };
C.CORNER_FACELET.forEach((fs3, i) => {
  const want = expectPos(C.CORNER_NAMES[i]);
  fs3.forEach((k, n) => {
    chk(J(C.cubiePos(k)) === J(want), 'corner ' + C.CORNER_NAMES[i] + ' 스티커 ' + k + ' 좌표 ' + J(C.cubiePos(k)) + ' != ' + J(want));
    chk(C.FACES[(k / 9) | 0] === C.CORNER_NAMES[i][n], 'corner ' + C.CORNER_NAMES[i] + ' 스티커 ' + k + ' 면');
  });
});
C.EDGE_FACELET.forEach((fs2, i) => {
  const want = expectPos(C.EDGE_NAMES[i]);
  fs2.forEach((k, n) => {
    chk(J(C.cubiePos(k)) === J(want), 'edge ' + C.EDGE_NAMES[i] + ' 스티커 ' + k + ' 좌표');
    chk(C.FACES[(k / 9) | 0] === C.EDGE_NAMES[i][n], 'edge ' + C.EDGE_NAMES[i] + ' 스티커 ' + k + ' 면');
  });
});
for (let f = 0; f < 6; f++) chk(J(C.cubiePos(f * 9 + 4)) === J(expectPos(C.FACES[f])), 'center ' + C.FACES[f]);
// 십자 전개도에서 면 경계를 맞댄 두 칸은 같은 조각이어야 한다 (U-F, L-F, F-R, R-B, F-D …)
const grid = {};
for (let f = 0; f < 6; f++) { const [c0, r0] = C.NET[C.FACES[f]]; for (let k = 0; k < 9; k++) grid[(c0 + k % 3) + ',' + (r0 + ((k / 3) | 0))] = f * 9 + k; }
let seams = 0;
for (const key in grid) {
  const [c, r] = key.split(',').map(Number), a = grid[key];
  for (const [dc, dr] of [[1, 0], [0, 1]]) {
    const b = grid[(c + dc) + ',' + (r + dr)];
    if (b === undefined || ((a / 9) | 0) === ((b / 9) | 0)) continue;
    seams++; chk(J(C.cubiePos(a)) === J(C.cubiePos(b)), '전개도 이음새 ' + a + '-' + b + ' 가 다른 조각');
  }
}
ok(seams === 15, '전개도 이음새 수 ' + seams + ' (15 기대)');
console.log('전개도 매핑: 54칸 좌표 + 이음새 ' + seams + '곳 ' + (mapFails ? '불일치 ' + mapFails : '일치'));

// 3) 시드 1~50 섞기 → 유효, 4) 색이 다른 두 스티커 바꾸기 → 모두 무효
const toStr = cube => cube.toFacelets().map(f => Lib.FACES[f]).join('');
let validN = 0, swapN = 0, swapBad = 0;
for (let seed = 1; seed <= 50; seed++) {
  const s = toStr(new Lib.Cube().apply(Lib.scramble(seed, 20)));
  const v = C.validate(s);
  ok(v.ok, 'seed ' + seed + ' 무효로 판정: ' + v.errors.join(' / '));
  if (v.ok) {
    validN++;
    // 복원한 cp/co/ep/eo 가 cube.js 의 상태와 같은가
    const cube = new Lib.Cube().apply(Lib.scramble(seed, 20));
    ok(J(v.cp) === J(cube.cp) && J(v.co) === J(cube.co) && J(v.ep) === J(cube.ep) && J(v.eo) === J(cube.eo), 'seed ' + seed + ' 조각 복원 불일치');
  }
  for (let a = 0; a < 54; a++) for (let b = a + 1; b < 54; b++) {
    if (a % 9 === 4 || b % 9 === 4 || s[a] === s[b]) continue;
    const t = s.split(''); [t[a], t[b]] = [t[b], t[a]];
    swapN++; if (C.validate(t.join('')).ok) { swapBad++; if (swapBad < 5) ok(false, 'seed ' + seed + ' 스티커 ' + a + '<->' + b + ' 바꿨는데 유효'); }
  }
}
ok(swapBad === 0, '스티커 바꾸기 유효 판정 ' + swapBad + '건');
console.log('섞기 시드 1~50: 유효 ' + validN + '/50, 스티커 두 개 바꾸기 ' + swapN + '건 중 무효 ' + (swapN - swapBad));

// 5) 오류 종류·경계 입력
const solved = C.solved();
const mut = (s, f) => { const t = s.split(''); f(t); return t.join(''); };
ok(C.validate(solved).ok, '다 맞춘 상태 무효');
const twist = mut(solved, t => { const k = C.CORNER_FACELET[0]; [t[k[0]], t[k[1]], t[k[2]]] = [t[k[1]], t[k[2]], t[k[0]]]; });
const vt = C.validate(twist); ok(!vt.ok && vt.errors.some(e => e.includes('비틀려')), '코너 꼬임 미검출: ' + vt.errors);
const flip = mut(solved, t => { const k = C.EDGE_FACELET[1]; [t[k[0]], t[k[1]]] = [t[k[1]], t[k[0]]]; });
const vf = C.validate(flip); ok(!vf.ok && vf.errors.some(e => e.includes('뒤집혀')), '엣지 뒤집힘 미검출: ' + vf.errors);
// 엣지 UR↔UF 맞바꿈 (방향 유지) → 패리티만 틀림
const par = mut(solved, t => { const a = C.EDGE_FACELET[0], b = C.EDGE_FACELET[1]; [t[a[1]], t[b[1]]] = [t[b[1]], t[a[1]]]; });
const vp = C.validate(par); ok(!vp.ok && vp.errors.some(e => e.includes('패리티')) && vp.bad.length === 0, '패리티 미검출: ' + vp.errors);
const cnt = mut(solved, t => { t[0] = 'R'; });
const vc = C.validate(cnt); ok(!vc.ok && vc.counts.U === 8 && vc.counts.R === 10 && vc.bad.includes(0), '색 개수/조각 강조: ' + J(vc));
const cen = mut(solved, t => { t[4] = 'R'; t[13] = 'U'; });
ok(!C.validate(cen).ok, '가운데 칸 바뀜 미검출');
for (const s of ['', solved.slice(0, 53), solved + 'U', solved.toLowerCase(), solved.replace('U', 'X'), null, undefined, 42])
  ok(C.validate(s).ok === false && C.validate(s).errors.length > 0, '경계 입력 통과: ' + J(s));
ok(C.validate(mut(solved, t => t.fill('U'))).ok === false, '전부 흰색 통과');
console.log('오류 종류(꼬임·뒤집힘·패리티·개수·가운데) + 경계 입력(빈 문자열·길이·소문자·잘못된 글자·비문자열): ' + (fails ? '실패 있음' : '통과'));

// ---- 헤드리스 Chrome: 스크린샷 + 가짜 시리얼 흐름 (실행은 파일 끝, FAKE_SERIAL 정의 뒤) ----

async function browserCheck() {
  const chrome = process.env.CHROME_PATH || '/usr/bin/google-chrome';
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cubeweb-'));
  const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, '--no-first-run',
    '--no-sandbox', '--disable-gpu', '--window-size=1366,768', 'about:blank'], { stdio: 'ignore' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    let targets;
    for (let i = 0; i < 50; i++) { try { targets = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); break; } catch { await sleep(200); } }
    const page = targets.find(t => t.type === 'page');
    const sock = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { sock.onopen = res; sock.onerror = () => rej(new Error('WebSocket 연결 실패')); });
    let id = 0; const pend = {};
    sock.onmessage = e => { const d = JSON.parse(e.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
    const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; sock.send(JSON.stringify({ id: i, method, params })); });
    const ev = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(J(r.result.exceptionDetails)); return r.result.result.value; };
    const shot = async name => { const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(shots, name), Buffer.from(r.result.data, 'base64')); console.log('스크린샷 ' + path.join('v5/web/shots', name)); };
    // 노트북 1366×768 에서 브라우저 틀(탭·주소창·작업표시줄)을 빼면 보이는 영역은 약 1366×640
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 640, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.enable');
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_SERIAL });
    await cdp('Page.navigate', { url: pathToFileURL(htmlPath).href });
    await sleep(1200);

    const fit = await ev(`(() => { const r = []; for (const s of ['#left', '#right', '#check', '#log', 'main']) { const e = document.querySelector(s); r.push([s, e.scrollHeight, e.clientHeight, e.getBoundingClientRect().bottom]); }
      return { rows: r, vh: innerHeight, docH: document.documentElement.scrollHeight, logH: document.querySelector('#log').clientHeight }; })()`);
    const clipped = fit.rows.filter(([s, sh, ch, bottom]) => (s === '#left' || s === '#right' || s === 'main') && (sh > ch + 1 || bottom > fit.vh + 1));
    ok(clipped.length === 0 && fit.docH <= fit.vh && fit.logH >= 80, '1366×640 에 안 들어감: ' + J(fit));
    console.log('화면 맞춤 1366×640: 문서 높이 ' + fit.docH + ' / 창 ' + fit.vh + ', 로그 창 높이 ' + fit.logH + 'px');
    await shot('01_initial.png');

    // 칠한 뒤 검사 오류: 시드 3 섞은 상태에서 두 칸을 잘못 칠한다 (코너 한 칸, 엣지 한 칸)
    const s3 = toStr(new Lib.Cube().apply(Lib.scramble(3, 20)));
    await ev(`window.__page.set(${J(s3)})`);
    const okBefore = await ev(`document.querySelector('#check').className`);
    ok(okBefore === 'ok', '시드 3 배치가 페이지에서 무효');
    const wrongA = s3[0] === 'U' ? 'R' : 'U', wrongB = s3[19] === 'D' ? 'B' : 'D';
    await ev(`window.__page.paint(0, ${J(wrongA)}); window.__page.paint(19, ${J(wrongB)})`);
    const after = await ev(`({ cls: document.querySelector('#check').className, bad: document.querySelectorAll('.cell.bad').length, step3: document.querySelector('#step3').disabled,
      text: document.querySelector('#check').innerText })`);
    ok(after.cls === 'bad' && after.bad >= 2, '잘못 칠한 뒤 오류 표시 없음: ' + J(after));
    console.log('잘못 칠한 뒤: 강조 칸 ' + after.bad + '개, 메시지: ' + after.text.replace(/\n/g, ' | '));
    await shot('02_paint_error.png');

    // 가짜 시리얼 단계 흐름: 연결 → ① L → READY TO LOAD → ② L → LOADED → ③ C … → STATE OK → ④ V → SOLVED ok=1
    await ev(`window.__page.set(${J(s3)})`);
    const nextOf = `[1,2,3,4].find(n => document.querySelector('#step' + n).classList.contains('next')) || 0`;
    await ev(`document.querySelector('#btnConnect').click()`); await sleep(300);
    const flow = [];
    flow.push(['연결', await ev(`document.querySelector('#connText').textContent`), await ev(nextOf)]);
    for (const n of [1, 2, 3, 4]) {
      await ev(`document.querySelector('#step${n}').click()`); await sleep(400);
      flow.push(['단계 ' + n, await ev(`window.__page.stage`), await ev(nextOf)]);
    }
    const sent = await ev(`window.__sent`);
    const done = await ev(`({ show: document.querySelector('#doneBig').classList.contains('show'), sub: document.querySelector('#doneSub').textContent, prog: document.querySelector('#progText').textContent })`);
    ok(J(sent) === J(['L', 'L', 'C ' + s3, 'V']), '보낸 명령 ' + J(sent));
    ok(J(flow.map(f => f[2])) === J([1, 2, 3, 4, 0]), '다음 단계 강조 순서 ' + J(flow));
    ok(done.show && /3수/.test(done.sub), '완료 표시 없음 ' + J(done));
    console.log('가짜 시리얼 흐름: 보낸 명령 ' + J(sent.map(s => s.length > 10 ? s.slice(0, 8) + '…(' + (s.length - 2) + '자)' : s)) + ', 강조 ' + J(flow.map(f => f[2])) + ', 완료 표시 "' + done.sub + '" / ' + done.prog);
    await shot('03_flow_done.png');

    // P → 받은 STATE 를 전개도에 반영, ERR state 처리
    await ev(`document.querySelector('#doneBig').click(); window.__fakeState = ${J(toStr(new Lib.Cube().apply(Lib.scramble(7, 20))))}; document.querySelector('#btnP').click()`); await sleep(400);
    ok(await ev(`window.__page.fc`) === toStr(new Lib.Cube().apply(Lib.scramble(7, 20))), 'P 의 STATE 가 전개도에 반영 안 됨');
    await ev(`window.__fakeReject = true; document.querySelector('#step3').click()`); await sleep(400);
    const rej = await ev(`({ stage: window.__page.stage, prog: document.querySelector('#progText').textContent })`);
    ok(/거부/.test(rej.prog) && /비틀려/.test(rej.prog) && rej.stage === 4, 'ERR state 처리 ' + J(rej));
    await ev(`window.__fakeReject = false; window.__fakeSolvedAfter = true; window.__page.set(CubeCore.solved()); document.querySelector('#step3').click()`); await sleep(400);
    const as = await ev(`document.querySelector('#progText').textContent`);
    ok(/이미 다 맞춘/.test(as), 'STATE OK + ALREADY SOLVED 처리 ' + as);
    console.log('풀린 배치 보냄 → "' + as + '"');
    console.log('P 상태 반영: 확인, ERR state 응답: "' + rej.prog + '"');
    sock.close();
  } finally { proc.kill(); try { fs.rmSync(profile, { recursive: true, force: true }); } catch { } }
}

// 페이지에 주입하는 가짜 Web Serial (펌웨어 응답 문자열을 흉내)
const FAKE_SERIAL = `
window.__sent = [];
window.__fakeSerial = { requestPort: async () => {
  const enc = new TextEncoder(), dec = new TextDecoder(); let ctrl, buf = '', loadStep = 0;
  const readable = new ReadableStream({ start(c) { ctrl = c; } });
  const say = (...ls) => ls.forEach(l => ctrl.enqueue(enc.encode(l + '\\r\\n')));
  const respond = cmd => setTimeout(() => {
    if (cmd === 'L') say(loadStep++ % 2 === 0 ? 'READY TO LOAD' : 'LOADED');
    else if (cmd.startsWith('C ')) { if (window.__fakeReject) say('ERR state twist'); else if (cmd.slice(2) === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB') say('STATE OK', 'ALREADY SOLVED'); else say('STATE OK'); }
    else if (cmd === 'V') say('SOLVING', 'CROSS (2): R U | nodes=10 ms=3', 'TOTAL 3: R U F', 'CALC nodes=50 ms=120', 'EXECUTING', 'HOOD CLOSE', 'TURN R', 'SPIN Y', 'TURN U', 'FLIP', 'TURN F', 'SOLVED ok=1 moves=3 flips=1 spins=1 calc=120ms exec=3400ms');
    else if (cmd === 'P') say('STATE ' + window.__fakeState, 'MECH loaded=1');
    else say('ERR unknown command');
  }, 20);
  const writable = new WritableStream({ write(chunk) { buf += dec.decode(chunk); let i; while ((i = buf.indexOf('\\n')) >= 0) { const c = buf.slice(0, i); buf = buf.slice(i + 1); window.__sent.push(c); respond(c); } } });
  return { open: async () => { setTimeout(() => say('READY cube-robot v5 (S [seed] | V | D | M <moves> | C <54> | L | E | F | Y k | P | R | Q 0|1 | H | K | O | J)'), 10); }, close: async () => {}, readable, writable };
} };`;

if (!process.argv.includes('--no-browser')) await browserCheck();
console.log(fails ? 'RESULT FAIL (' + fails + ')' : 'RESULT OK');
process.exit(fails ? 1 : 0);
