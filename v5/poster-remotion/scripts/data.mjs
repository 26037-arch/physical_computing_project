// data.mjs — 렌더 전 데이터 단계: 기존 포스터의 facts(근거 파일에서 직접 읽음)로 글자 조각을 만들어
// src/generated/poster.json 에 쓴다. React 는 이 JSON 의 글자만 그린다. 웹 화면 썸네일은 public/ 으로 복사한다.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { loadFacts } from '../../poster/scripts/facts.mjs';
import { buildContent, REPO_URL } from './content.mjs';
import { GEN, PUBLIC, REPO, ROOT } from './paths.mjs';

const D = loadFacts();
const WEB_SHOT = 'web_01_initial.png';
mkdirSync(PUBLIC, { recursive: true });
copyFileSync(path.join(REPO, 'v5', 'web', 'shots', '01_initial.png'), path.join(PUBLIC, WEB_SHOT));

const content = buildContent(D, { remotionDir: ROOT, webShot: WEB_SHOT });
const qr = QRCode.create('https://' + REPO_URL, { errorCorrectionLevel: 'M' });
content.qr = { size: qr.modules.size, bits: Array.from(qr.modules.data).map((x) => (x ? 1 : 0)).join('') };

mkdirSync(GEN, { recursive: true });
writeFileSync(path.join(GEN, 'poster.json'), JSON.stringify(content, null, 1));
console.log('src/generated/poster.json  facts', Object.keys(D.F).length, '· QR', qr.modules.size + '×' + qr.modules.size);
