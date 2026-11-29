// node cap.js --mode full|label --jobs jobs.json --out dir [--port N]
// full : 전체 화면 (#sec, #subs 숨김) 1920x1080
// label: #sec 만 (검은 배경, WebGL 그리기 생략) 0,0,640x130
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const dir = __dirname, args = process.argv.slice(2);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.ttf': 'font/ttf', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const LABEL_CSS = '#sec { font-size: 32px !important; top: 38px !important; letter-spacing: .5px !important; }';
async function main() {
  const mode = val('--mode'), jobs = JSON.parse(fs.readFileSync(val('--jobs'), 'utf8')), out = path.resolve(val('--out'));
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((req, res) => {
    const f = path.join(dir, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const webPort = server.address().port, dbgPort = +(val('--port') || (9400 + Math.floor(Math.random() * 300)));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cubemv-'));
  const browser = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + dbgPort,
    '--user-data-dir=' + profile, '--window-size=1920,1080', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
    '--hide-scrollbars', '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
  const stop = () => { try { browser.kill(); } catch (_) {} server.close(); };
  try {
    let ws = null;
    for (let i = 0; i < 60 && !ws; i++) { await sleep(250); try { const r = await fetch(`http://127.0.0.1:${dbgPort}/json/new?` + encodeURIComponent(`http://127.0.0.1:${webPort}/index.html`), { method: 'PUT' }); ws = (await r.json()).webSocketDebuggerUrl; } catch (_) {} }
    if (!ws) throw new Error('no debug port');
    const sock = new WebSocket(ws); await new Promise((res, rej) => { sock.onopen = res; sock.onerror = rej; });
    let id = 0; const wait = new Map();
    sock.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
    const send = (method, params = {}) => new Promise((res) => { const n = ++id; wait.set(n, res); sock.send(JSON.stringify({ id: n, method, params })); });
    const ev = async (expression) => {
      const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (m.result && m.result.exceptionDetails) throw new Error(JSON.stringify(m.result.exceptionDetails).slice(0, 600));
      return m.result.result.value;
    };
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    let ok = false;
    for (let i = 0; i < 160 && !ok; i++) { await sleep(250); ok = await ev('window.ERR ? "ERR " + window.ERR : !!window.READY').catch(() => false); if (typeof ok === 'string') throw new Error(ok); }
    if (!ok) throw new Error('page not ready');
    const css = mode === 'label'
      ? LABEL_CSS + ' html, body { background: #000 !important; } body > *:not(#sec) { visibility: hidden !important; }'
      : LABEL_CSS + ' #sec, #subs { visibility: hidden !important; }';
    await ev(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); return true; })()`);
    if (mode === 'label') await ev('renderer.render = () => {}; renderer.clear = () => {}; true');
    const clip = mode === 'label' ? { x: 0, y: 0, width: 640, height: 130, scale: 1 } : { x: 0, y: 0, width: 1920, height: 1080, scale: 1 };
    const t0 = Date.now();
    for (let i = 0; i < jobs.length; i++) {
      const j = jobs[i];
      if (j.v !== undefined) await ev(`renderAt(${j.v})`);
      if (j.text !== undefined) await ev(`(() => { const e = document.getElementById('sec'); e.textContent = ${JSON.stringify(j.text)}; e.style.opacity = 1; return true; })()`);
      await ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
      const shot = await send('Page.captureScreenshot', { format: 'png', clip });
      fs.writeFileSync(path.join(out, j.name + '.png'), Buffer.from(shot.result.data, 'base64'));
      if (i % 50 === 0) console.log(i, '/', jobs.length, ((Date.now() - t0) / 1000).toFixed(1) + 's');
    }
    console.log('done', jobs.length);
  } finally { stop(); }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
