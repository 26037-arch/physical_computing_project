// 정지 포스터: Poster 컴포지션 1프레임을 scale 2 로 PNG(2428 × 3436) → B4 1쪽 PDF(257 × 364 mm = 728.50 × 1031.81 pt).
//   npm run still            → out/poster_remotion.png, out/poster_remotion.pdf
//   npm run stills           → + 움직이는 버전 중간 프레임 몇 장 out/stills/loop_*.png (배치 눈 확인용)
// 브라우저 콘솔 오류(배치 검사 LAYOUT 포함)가 하나라도 있으면 종료코드 1.
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { renderStill, selectComposition } from '@remotion/renderer';
import { BROWSER, CHROMIUM, OUT, logCollector, makeBundle } from './paths.mjs';

const withFrames = process.argv.includes('--frames');
const t0 = Date.now();
fs.mkdirSync(OUT, { recursive: true });
const serveUrl = await makeBundle();
const errors = [];
const infos = [];
const opts = { browserExecutable: BROWSER, chromiumOptions: CHROMIUM, onBrowserLog: logCollector(errors, infos), logLevel: 'error' };

const png = path.join(OUT, 'poster_remotion.png');
{
  const composition = await selectComposition({ serveUrl, id: 'Poster', ...opts });
  await renderStill({ serveUrl, composition, frame: 0, output: png, imageFormat: 'png', scale: 2, overwrite: true, ...opts });
}

// PDF: 이미지 한 장을 정확한 B4 MediaBox 에 꽉 채운다 (2428 × 3436 px 는 B4 비율과 0.1 % 안쪽 차이)
const pdfPath = path.join(OUT, 'poster_remotion.pdf');
{
  const MM = 72 / 25.4;
  const Wp = 257 * MM;
  const Hp = 364 * MM;
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(fs.readFileSync(png));
  const page = doc.addPage([Wp, Hp]);
  page.drawImage(img, { x: 0, y: 0, width: Wp, height: Hp });
  doc.setTitle('큐브 풀이 로봇 (Remotion 판)');
  doc.setAuthor('1반 6팀 · 1103 김재혁 · 1105 나준우');
  doc.setSubject('컴퓨터과학 2 피지컬 컴퓨팅 · 포스터 B4 (Remotion 으로 다시 만든 판, 제출본 아님)');
  doc.setCreator('v5/poster-remotion/scripts/still.mjs');
  doc.setProducer('Remotion renderStill + pdf-lib');
  fs.writeFileSync(pdfPath, await doc.save());
  const chk = await PDFDocument.load(fs.readFileSync(pdfPath));
  const { width, height } = chk.getPage(0).getSize();
  if (chk.getPageCount() !== 1 || Math.abs(width - 728.5) > 0.5 || Math.abs(height - 1031.8) > 0.5) {
    console.error(`PDF 크기·쪽 수 이상: ${chk.getPageCount()}쪽 ${width} × ${height}`);
    process.exit(1);
  }
  console.log(`PDF  ${path.relative(process.cwd(), pdfPath)}  1쪽 ${width.toFixed(2)} × ${height.toFixed(2)} pt, ${(fs.statSync(pdfPath).size / 1e6).toFixed(2)} MB`);
}
console.log(`PNG  ${path.relative(process.cwd(), png)}  ${img2size(png)}, ${(fs.statSync(png).size / 1e6).toFixed(2)} MB`);

if (withFrames) {
  const dir = path.join(OUT, 'stills');
  fs.mkdirSync(dir, { recursive: true });
  const composition = await selectComposition({ serveUrl, id: 'PosterLoop', ...opts });
  // 로봇 뒤집기 중 · 한도 6 트리 자라는 중 · 경로 강조 · 되감기 · 끝 프레임
  const picks = [['f0000', 0], ['f0090_flip', 90], ['f0240_bound6', 240], ['f0480_path', 480], ['f0600_rewind', 600], ['f0719_last', composition.durationInFrames - 1]];
  for (const [tag, f] of picks) {
    const out = path.join(dir, `loop_${tag}.png`);
    await renderStill({ serveUrl, composition, frame: f, output: out, imageFormat: 'png', overwrite: true, ...opts });
    console.log(`     ${path.relative(process.cwd(), out)}  frame ${f}/${composition.durationInFrames}`);
  }
}

for (const m of [...new Set(infos)]) console.log(m);
if (errors.length) {
  console.error(`브라우저 콘솔 오류 ${errors.length}건`);
  for (const e of [...new Set(errors)].slice(0, 30)) console.error('  ' + e);
  process.exit(1);
}
console.log(`콘솔 오류 0 · ${((Date.now() - t0) / 1000).toFixed(1)} s`);

function img2size(p) {
  const b = fs.readFileSync(p);
  return `${b.readUInt32BE(16)} × ${b.readUInt32BE(20)} px`;
}
