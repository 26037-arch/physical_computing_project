// 움직이는 포스터: PosterLoop (1214 × 1718, 30 fps, 24 s) → out/poster_loop.mp4 (H.264 yuv420p, bt709, 소리 없음)
//   npm run loop
// 끝에 ffprobe 로 해상도·fps·길이를 찍고, 첫 프레임과 끝 프레임의 차이를 이웃 프레임 차이와 비교한다(이음새 검사).
// 브라우저 콘솔 오류(배치 검사 LAYOUT 포함)가 있으면 종료코드 1.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { BROWSER, CHROMIUM, OUT, logCollector, makeBundle } from './paths.mjs';

const t0 = Date.now();
fs.mkdirSync(OUT, { recursive: true });
const serveUrl = await makeBundle();
const errors = [];
const infos = [];
const opts = { browserExecutable: BROWSER, chromiumOptions: CHROMIUM, onBrowserLog: logCollector(errors, infos), logLevel: 'error' };
const composition = await selectComposition({ serveUrl, id: 'PosterLoop', ...opts });
const final = path.join(OUT, 'poster_loop.mp4');
const tmp = path.join(OUT, 'poster_loop.tmp.mp4');
let last = -1;
await renderMedia({
  serveUrl, composition, outputLocation: tmp, overwrite: true,
  codec: 'h264', crf: 20, x264Preset: 'medium', pixelFormat: 'yuv420p', colorSpace: 'bt709',
  muted: true, enforceAudioTrack: false,
  ...opts,
  onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; process.stdout.write(`\rPosterLoop ${String(p * 10).padStart(3)}%`); } },
});
process.stdout.write('\n');
for (const m of [...new Set(infos)]) console.log(m);
if (errors.length) {
  fs.rmSync(tmp, { force: true });
  console.error(`브라우저 콘솔 오류 ${errors.length}건`);
  for (const e of [...new Set(errors)].slice(0, 30)) console.error('  ' + e);
  process.exit(1);
}
// faststart 로 옮겨 담기 (재인코딩 없음)
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-c', 'copy', '-movflags', '+faststart', final]);
fs.rmSync(tmp, { force: true });

const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', final], { encoding: 'utf8' }));
const v = probe.streams.find((x) => x.codec_type === 'video');
const mb = fs.statSync(final).size / 1e6;
console.log(`${path.relative(process.cwd(), final)}  ${v.width}x${v.height} ${v.r_frame_rate} fps ${v.codec_name} ${v.pix_fmt} ${v.color_space || ''}, ${Number(probe.format.duration).toFixed(2)} s, ${v.nb_frames} frames, ${mb.toFixed(1)} MB`);

// 이음새: |끝 − 처음| 평균 밝기 차이 vs 이웃 프레임 차이의 중앙값
try {
  const n = composition.durationInFrames;
  const grab = (a, b) => {
    const r = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "${final}" -filter_complex "[0:v]split[x][y];[x]select='eq(n\\,${a})',setpts=PTS-STARTPTS[p];[y]select='eq(n\\,${b})',setpts=PTS-STARTPTS[q];[p][q]blend=all_mode=difference,format=gray,signalstats,metadata=print:key=lavfi.signalstats.YAVG" -frames:v 1 -f null - 2>&1 | grep -o 'YAVG=[0-9.]*' | head -1`], { encoding: 'utf8' });
    return Number((r.match(/YAVG=([\d.]+)/) || [])[1]);
  };
  const seam = grab(n - 1, 0);
  const neigh = [[0, 1], [150, 151], [300, 301], [450, 451], [600, 601]].map(([a, b]) => grab(a, b)).sort((x, y) => x - y);
  console.log(`이음새: 끝→처음 평균 차이 ${seam.toFixed(3)} · 이웃 프레임 차이 중앙값 ${neigh[2].toFixed(3)} (최대 ${neigh[4].toFixed(3)})`);
} catch (e) {
  console.log('이음새 검사 건너뜀: ' + e.message.split('\n')[0]);
}
console.log(`콘솔 오류 0 · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
