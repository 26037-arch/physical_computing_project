// 헤드리스 Chrome 으로 index.html 을 시간별로 그려 PNG 로 저장한다.
//   node render.js --times 0,1.5,3 --out shots [--params '{"az0":-120}']
//   node render.js --fps 30 --len 4.87 --out frames
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const dir = __dirname;
const args = process.argv.slice(2);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.ttf': 'font/ttf', '.js': 'text/javascript', '.woff2': 'font/woff2' };

async function main() {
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
    for (let i = 0; i < 60 && !ws; i++) {
      await sleep(250);
      try { const r = await fetch(`http://127.0.0.1:${dbgPort}/json/new?` + encodeURIComponent(`http://127.0.0.1:${webPort}/index.html`), { method: 'PUT' }); ws = (await r.json()).webSocketDebuggerUrl; } catch (_) {}
    }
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
    await send('Page.enable');
    let ok = false;
    for (let i = 0; i < 160 && !ok; i++) { await sleep(250); ok = await ev('window.ERR ? "ERR " + window.ERR : !!window.READY').catch(() => false); if (typeof ok === 'string') throw new Error(ok); }
    if (!ok) throw new Error('page not ready');
    console.log('FLIPINFO', JSON.stringify(await ev('window.FLIPINFO || null')));
    if (val('--params')) await ev(`Object.assign(P, ${val('--params')}); true`);
    const out = path.resolve(dir, val('--out') || 'shots'); fs.mkdirSync(out, { recursive: true });
    let times;
    if (val('--times')) times = val('--times').split(',').map(Number);
    else { const fps = +(val('--fps') || 30), len = +(val('--len') || await ev('P.len')); times = []; const f0 = +(val('--from') || 0), f1 = Math.min(Math.round(len * fps), +(val('--to') || 1e9)); for (let i = f0; i < f1; i++) times.push(i / fps); }
    const t0 = Date.now();
    for (let i = 0; i < times.length; i++) {
      await ev(`renderAt(${times[i]})`);
      await ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
      const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 1 } });
      const name = val('--times') ? `t_${times[i]}.png` : `f_${String(Math.round(times[i] * (+(val('--fps') || 30)))).padStart(4, '0')}.png`;
      fs.writeFileSync(path.join(out, name), Buffer.from(shot.result.data, 'base64'));
      if (i % 20 === 0) console.log(i, '/', times.length, ((Date.now() - t0) / 1000).toFixed(1) + 's');
    }
    console.log('done', times.length);
  } finally { stop(); }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
