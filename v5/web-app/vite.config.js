import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
import fs from 'node:fs';

// 빌드 산출물(dist/index.html)을 v5/web/index.html 로 옮긴다 (단일 파일, 외부 URL 없음).
// v5/sim 의 cube.js·tables.js·solver.js(펌웨어와 같은 CFOP 풀이기)는 고치지 않고 그대로 <script> 로 넣는다.
const here = path.dirname(new URL(import.meta.url).pathname);
const sim = path.resolve(here, '../sim');
const outFile = path.resolve(here, '../web/index.html');
const simScripts = () => ({
  name: 'inline-sim-solver',
  transformIndexHtml(html) {
    const body = ['cube.js', 'tables.js', 'solver.js']
      .map((f) => `<script id="sim-${f.replace('.js', '')}">\n${fs.readFileSync(path.join(sim, f), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`)
      .join('\n');
    return html.replace('<!--SIM-SOLVER-->', body);
  },
});
export default defineConfig({
  base: './',
  plugins: [
    react(),
    simScripts(),
    viteSingleFile({ removeViteModuleLoader: true }),
    {
      name: 'emit-to-web',
      apply: 'build',
      closeBundle() {
        fs.copyFileSync(path.resolve(here, 'dist/index.html'), outFile);
        console.log(`\n=> ${outFile} (${(fs.statSync(outFile).size / 1048576).toFixed(2)} MB)`);
      },
    },
  ],
  build: { target: 'es2020', chunkSizeWarningLimit: 20000, assetsInlineLimit: 100000000 },
});
