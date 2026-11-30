// check.mjs — 렌더 전 데이터 단계에서 포스터 글자(src/generated/poster.json)를 근거 파일과 대조한다. 실패가 있으면 종료코드 1.
//   npm run check   (data.mjs 가 먼저 돈다)
// v5/poster/scripts/check.mjs 와 같은 규칙을 JSON 조각에 적용한다:
// 1) 숫자: 글자 속 숫자는 모두 fact(근거 값과 글자 그대로 같음) 이거나 ok(이유 명시) 조각 안에 있어야 한다
// 2) LCD: 16×2 상자의 두 줄은 main.ino 의 같은 lcdShow/fail 호출의 두 문자열, LCD 문구 조각은 main.ino 문자열 리터럴
// 3) 웹 버튼 이름은 v5/web/index.html 에 있는 이름
// 4) IDA* 경로의 수·h = algo_seed1.json trace, 루프의 "첫 수" = totals.solution 앞부분
// 5) 오프라인: src 에 외부 주소 없음
// 6) 색 대비: 글자로 쓰는 색 쌍 4.5:1 이상 (theme.js TEXT_PAIRS)
// 7) (있으면) out/poster_remotion.pdf 1쪽, 728.5 × 1031.8 pt
// 글자 크기(7 pt 이상, 본문 10 pt 이상)와 넘침은 렌더 때 브라우저 안에서 잰다 (src/components/LayoutCheck.jsx → 콘솔 오류).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { loadFacts, inoLiterals, REPO } from '../../poster/scripts/facts.mjs';
import { TEXT_PAIRS } from '../src/theme.js';
import { GEN, OUT, ROOT } from './paths.mjs';

const fails = [];
let passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else fails.push(msg); };

const D = loadFacts();
const F = D.F;
const C = JSON.parse(readFileSync(path.join(GEN, 'poster.json'), 'utf8'));

// ---- main.ino lcdShow/fail 호출 (기존 check.mjs 와 같은 해석) ----
const ino = D.ino;
const lits = inoLiterals(ino);
const calls = [];
{
  let lastFmt = null;
  const execLabels = [...ino.matchAll(/execute\([^;]*F\("([^"]*)"\)\)/g)].map((m) => m[1]);
  for (const line of ino.split('\n')) {
    const sn = line.match(/snprintf\(row1,[^"]*"([^"]*)"/); if (sn) lastFmt = sn[1];
    const c0 = line.search(/\b(?:lcdShow|fail)\(/);
    if (c0 < 0 || /template|void /.test(line)) continue;
    let i = line.indexOf('(', c0) + 1, depth = 1, inStr = false; const st = i;
    for (; i < line.length && depth; i++) { const ch = line[i]; if (ch === '"' && line[i - 1] !== '\\') inStr = !inStr; else if (!inStr) depth += ch === '(' ? 1 : ch === ')' ? -1 : 0; }
    const args = line.slice(st, i - 1);
    const lastComma = args.lastIndexOf(',');
    const a0 = args.slice(0, lastComma), a1 = args.slice(lastComma + 1).trim();
    let r0 = [...a0.matchAll(/F\("([^"]*)"\)/g)].map((m) => m[1]);
    if (a0.trim() === 'label') r0 = execLabels;
    if (a0.trim() === 'name') r0 = ['CROSS', 'F2L', 'OLL', 'PLL'];
    let r1 = [];
    if (/^"/.test(a1)) r1 = [a1.match(/"([^"]*)"/)[1]];
    else if (a1 === 'row1' && lastFmt) r1 = [lastFmt];
    else r1 = [...a1.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    calls.push({ r0, r1 });
  }
}
const cut = (s) => s.slice(0, 16);
const fmtShow = (s) => cut(s.replace(/%l?u/g, '#'));

// ---- 웹 버튼 이름 ----
const webHtml = readFileSync(path.join(REPO, 'v5', 'web', 'index.html'), 'utf8');
const webNames = [...webHtml.matchAll(/<span class="t">([^<]+)<\/span>|<button[^>]*>([^<]+)<\/button>/g)].map((m) => (m[1] || m[2]).trim());

// ---- 조각 걷기 ----
const NAMES = /V5H|NEMA17|MG996R|SG90|A4988|UNO R4 WiFi|R4|F2L|CUBOTino|v5\/[\w./]*|\b3D\b|y\^k|\b[URFDLBy]2\b|OLL|PLL/g;
const SKIP = new Set(['photo', 'webShot', 'qr', 'max', 'found', 'id', 'bound', 'shot']);
const solution = D.algo.totals.solution.split(' ');
const last = D.bounds[D.bounds.length - 1].bound;
const unmarked = [];
let nFact = 0, nOk = 0, nWeb = 0, nLcdTxt = 0, nLcdBox = 0, nTrace = 0;

function plain(s, where) {
  if (/\d/.test(String(s).replace(NAMES, ''))) unmarked.push(`${where}: "${String(s).slice(0, 40)}"`);
}
function lcdBox(rows, where) {
  nLcdBox++;
  ok(rows.length === 2, `${where}: LCD 상자는 두 줄`);
  const hit = calls.some((c) => c.r0.some((a) => fmtShow(a) === cut(rows[0])) && c.r1.some((b) => fmtShow(b) === cut(rows[1])));
  ok(hit, `${where}: LCD "${rows[0]}" / "${rows[1]}" 쌍이 main.ino 의 lcdShow/fail 호출에 없다`);
}
function segment(v, where) {
  if ('fact' in v) { nFact++; ok(F[v.fact], `${where}: fact "${v.fact}" 가 facts 에 없다`); if (F[v.fact]) ok(v.t === F[v.fact].v, `${where}: 숫자 불일치 ${v.fact}: "${v.t}" ≠ 근거 "${F[v.fact].v}" (${F[v.fact].src})`); return; }
  if ('ok' in v) { nOk++; ok(typeof v.ok === 'string' && v.ok.trim(), `${where}: ok 이유가 비어 있다 ("${v.t}")`); return; }
  if ('web' in v) { nWeb++; ok(webNames.includes(v.web) && v.t === v.web, `${where}: 웹 버튼 "${v.web}" 이 v5/web/index.html 에 없다`); return; }
  if ('lcd' in v) { nLcdTxt++; ok(v.t === v.lcd && lits.some((l) => cut(l) === v.lcd || l === v.lcd), `${where}: LCD 문구 "${v.lcd}" 가 main.ino 문자열에 없다`); return; }
  if ('trace' in v) {
    nTrace++;
    const n = D.trace.find((t) => t.id === v.trace && t.bound === v.bound);
    ok(n && v.t === String(n[v.kind]), `${where}: trace ${v.trace}/${v.bound} ${v.kind} "${v.t}" ≠ ${n ? n[v.kind] : '없음'}`);
    return;
  }
  if ('sol' in v) { ok(v.t === solution.slice(0, v.sol).join(' '), `${where}: 첫 수 "${v.t}" ≠ totals.solution 앞 ${v.sol}수`); return; }
  plain(v.t, where);
}
function walk(v, where) {
  if (v == null || typeof v === 'number' || typeof v === 'boolean') return;
  if (typeof v === 'string') { plain(v, where); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${where}[${i}]`)); return; }
  if ('t' in v) { segment(v, where); return; }
  if ('b' in v) { walk(v.b, where + '.b'); return; }
  if ('br' in v) return;
  for (const [k, x] of Object.entries(v)) {
    if (SKIP.has(k)) continue;
    const w = where ? `${where}.${k}` : k;
    if (k === 'lcd' && Array.isArray(x)) { lcdBox(x, w); continue; }
    if (k === 'path' && Array.isArray(x)) {
      // 찾은 크로스: goal → 루트로 이어지는 trace 행, 수 = trace move
      x.forEach((n, i) => {
        const t = D.trace.find((r) => r.id === n.id && r.bound === n.bound);
        ok(t && t.move === n.move, `${w}[${i}]: 수 "${n.move}" ≠ trace`);
        if (i) ok(t && t.parent === x[i - 1].id, `${w}[${i}]: 부모가 앞 노드가 아니다`);
        walk(n.h, `${w}[${i}].h`);
      });
      ok(x.length && x[0].move === null && x[x.length - 1].goal, `${w}: 루트에서 goal 까지가 아니다`);
      ok(x.slice(1).map((n) => n.move).join(' ') === F.crossSeq.v, `${w}: 경로 수 ≠ 크로스 풀이 (${F.crossSeq.v})`);
      continue;
    }
    walk(x, w);
  }
}
walk(C, '');
ok(unmarked.length === 0, '근거 표시 없는 숫자: ' + JSON.stringify(unmarked));
ok(nLcdBox >= 3, `LCD 상자 ${nLcdBox}개 — 장착·보내기·꺼내기 단계마다 있어야 한다`);
ok(new RegExp(`LONG_PRESS_MS = ${Math.round(+F.longS.v * 1000)}`).test(ino), '길게 누르기 시간이 main.ino 와 다르다');
ok(C.ida.bars.length === D.bounds.length && C.ida.bars.every((b, i) => b.max === D.bounds[i].visited && b.found === !!D.bounds[i].goalFound), 'IDA* 막대 길이·찾음 표시가 bounds 와 다르다');
ok(C.ida.path[0].bound === last, 'IDA* 경로가 마지막 한도가 아니다');

// ---- 오프라인 ----
const srcFiles = [];
const scan = (d) => { for (const n of readdirSync(d)) { const p = path.join(d, n); if (statSync(p).isDirectory()) { if (n !== 'generated') scan(p); } else if (/\.(jsx?|css)$/.test(n)) srcFiles.push(p); } };
scan(path.join(ROOT, 'src'));
for (const p of srcFiles) ok(!/(src|href|url)\s*[=(:]\s*["'`]?(https?:)?\/\//i.test(readFileSync(p, 'utf8')), `외부 리소스: ${path.relative(ROOT, p)}`);

// ---- 색 대비 ----
const lum = (hex) => {
  const c = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let minC = 99, minCName = '';
for (const [name, a, b] of TEXT_PAIRS) {
  const c = contrast(a, b);
  if (c < minC) { minC = c; minCName = name; }
  ok(c >= 4.5, `글자 대비 ${name} ${c.toFixed(2)} < 4.5`);
}

// ---- PDF (있으면) ----
const pdfPath = path.join(OUT, 'poster_remotion.pdf');
let pdfMsg = 'PDF 아직 없음 (npm run still)';
if (existsSync(pdfPath)) {
  const bytes = readFileSync(pdfPath);
  const doc = await PDFDocument.load(bytes);
  const { width, height } = doc.getPage(0).getSize();
  ok(doc.getPageCount() === 1, `PDF 쪽 수 ${doc.getPageCount()} ≠ 1`);
  ok(Math.abs(width - 728.5) < 0.5 && Math.abs(height - 1031.8) < 0.5, `PDF 크기 ${width.toFixed(2)} × ${height.toFixed(2)} pt ≠ 728.5 × 1031.8`);
  ok(!/\/URI\b|\/Launch\b|\/GoToR\b|\/JavaScript\b/.test(bytes.toString('latin1')), 'PDF 에 URI·외부 동작이 있다');
  pdfMsg = `PDF ${doc.getPageCount()}쪽 ${width.toFixed(2)} × ${height.toFixed(2)} pt`;
}

console.log(`facts ${nFact}개 대조, ok ${nOk}, 웹 버튼 ${nWeb}, LCD 상자 ${nLcdBox} · 문구 ${nLcdTxt}, trace ${nTrace}, 최소 대비 ${minC.toFixed(2)} (${minCName})`);
console.log(pdfMsg);
if (fails.length) { console.error(`\n실패 ${fails.length}건 (통과 ${passes}):`); for (const m of fails) console.error(' ✗', m); process.exit(1); }
console.log(`모두 통과 (${passes}건)`);
