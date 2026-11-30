// 경로·브라우저·번들 공통
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(ROOT, '..', '..');
export const GEN = path.join(ROOT, 'src', 'generated');
export const PUBLIC = path.join(ROOT, 'public');
export const OUT = path.join(ROOT, 'out');

// chrome-headless-shell 다운로드가 막힌 환경이라 시스템 Chrome 을 쓴다 (v5/video 와 같은 요령). REMOTION_BROWSER 로 바꿀 수 있다.
export const BROWSER = process.env.REMOTION_BROWSER
  || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p))
  || null;
export const CHROMIUM = { gl: process.env.REMOTION_GL || 'angle', headless: true };

export async function makeBundle() {
  const { bundle } = await import('@remotion/bundler');
  const nm = (p) => path.join(ROOT, 'node_modules', p);
  return bundle({
    entryPoint: path.join(ROOT, 'src', 'index.jsx'),
    publicDir: PUBLIC,
    outDir: path.join(OUT, 'bundle'),
    onProgress: () => {},
    // v5/video/src 의 Robot3D·Cube3D·Fonts 를 그대로 가져다 쓴다. 그 파일들이 v5/video/node_modules 의 react·three 를
    // 따로 부르면 React·three 가 두 벌이 되므로 이 프로젝트의 것 한 벌로 묶는다.
    webpackOverride: (c) => ({
      ...c,
      resolve: {
        ...c.resolve,
        alias: {
          ...(c.resolve && c.resolve.alias),
          react: nm('react'),
          'react-dom': nm('react-dom'),
          three: nm('three'),
          '@react-three/fiber': nm('@react-three/fiber'),
          remotion: nm('remotion'),
          '@remotion/three': nm('@remotion/three'),
          '@fontsource/jetbrains-mono': nm('@fontsource/jetbrains-mono'),
        },
      },
    }),
  });
}

export function logCollector(errors, infos) {
  return (log) => {
    const t = log.type || '';
    const text = typeof log.text === 'string' ? log.text : JSON.stringify(log);
    if (t === 'error') errors.push(text);
    else if (infos && /^LAYOUT/.test(text)) infos.push(text);
  };
}
