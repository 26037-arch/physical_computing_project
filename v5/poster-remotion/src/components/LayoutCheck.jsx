// 렌더 안 배치 검사 (v5/poster build.mjs 의 검사와 같은 기준): 쪽 여백 밖 넘침, [data-box] 상자 밖 넘침,
// 7 pt 미만 글자, 본문([data-body]) 10 pt 미만, JetBrains Mono 로드. 문제는 console.error("LAYOUT ...") 로 내보내
// still.mjs·loop.mjs 의 "콘솔 오류 0" 검사가 잡는다. 결과 요약은 console.log("LAYOUT ok ...").
import { useEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';
import { H, W, mm, pt } from '../theme.js';

export function runLayoutCheck(page) {
  const pr = page.getBoundingClientRect();
  const k = pr.width / W; // 화면 px / 설계 px
  const bad = [];
  const name = (el) => el.tagName.toLowerCase() + (el.dataset && el.dataset.name ? `[${el.dataset.name}]` : '') + ' "' + (el.textContent || '').trim().slice(0, 16) + '"';
  const box = (r) => ({ l: (r.left - pr.left) / k, t: (r.top - pr.top) / k, r: (r.right - pr.left) / k, b: (r.bottom - pr.top) / k });
  const lim = { l: mm(8.5), t: mm(6), r: W - mm(8.5), b: H - mm(6) };
  for (const el of page.querySelectorAll('*')) {
    if (el.tagName === 'CANVAS' || el.closest('[data-deco]')) continue;
    const rr = el.getBoundingClientRect();
    if (!rr.width || !rr.height) continue;
    const r = box(rr);
    if (r.l < lim.l - 0.5 || r.r > lim.r + 0.5 || r.t < lim.t - 0.5 || r.b > lim.b + 0.5) bad.push(`쪽 여백 넘침 ${name(el)} (${r.l.toFixed(0)},${r.t.toFixed(0)})-(${r.r.toFixed(0)},${r.b.toFixed(0)})`);
    const host = el.parentElement && el.parentElement.closest('[data-box]');
    if (host && host !== el) {
      const h = box(host.getBoundingClientRect());
      if (r.l < h.l - 1 || r.r > h.r + 1 || r.t < h.t - 1 || r.b > h.b + 1) bad.push(`상자 넘침 ${name(el)} ⊄ ${host.dataset.box} (${(r.r - h.r).toFixed(1)}, ${(r.b - h.b).toFixed(1)})`);
    }
  }
  let minPt = 99;
  let minWhere = '';
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (el.closest('[data-skip-size]')) continue;
    let px;
    if (el instanceof SVGElement) {
      const t = el.closest('text');
      if (!t) continue;
      const ctm = t.getScreenCTM();
      px = (parseFloat(getComputedStyle(el).fontSize) * Math.hypot(ctm.a, ctm.b)) / k;
    } else px = parseFloat(getComputedStyle(el).fontSize);
    // 화면 opacity 0 인 글자(움직이는 버전에서 아직 안 나온 것)는 건너뛴다
    const p = px / pt(1);
    if (p < minPt) { minPt = p; minWhere = n.nodeValue.trim().slice(0, 16); }
    if (p < 6.95) bad.push(`7 pt 미만 ${p.toFixed(2)} pt "${n.nodeValue.trim().slice(0, 16)}"`);
    if (el.closest('[data-body]') && !el.closest('code,[data-lcd],[data-web]') && p < 9.95) bad.push(`본문 10 pt 미만 ${p.toFixed(2)} pt "${n.nodeValue.trim().slice(0, 16)}"`);
  }
  const mono = [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'JetBrains Mono' && f.status === 'loaded');
  if (!mono) bad.push('JetBrains Mono 로드 안 됨');
  const kr = document.fonts.check(`16px "Noto Sans CJK KR"`, '큐브');
  if (!kr) bad.push('Noto Sans CJK KR 없음');
  // 내용 맨 아래
  const lastB = Math.max(...[...page.children].map((c) => box(c.getBoundingClientRect()).b));
  return { bad: [...new Set(bad)], minPt, minWhere, bottomMm: lastB / mm(1) };
}

export const LayoutCheck = ({ pageRef, tag }) => {
  const [handle] = useState(() => delayRender('layout-check'));
  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => requestAnimationFrame(() => {
      if (!alive) return;
      const page = pageRef.current;
      if (page) {
        const r = runLayoutCheck(page);
        for (const m of r.bad.slice(0, 25)) console.error('LAYOUT ' + tag + ': ' + m);
        console.log(`LAYOUT ${r.bad.length ? 'FAIL' : 'ok'} ${tag} · 최소 글자 ${r.minPt.toFixed(2)} pt "${r.minWhere}" · 내용 아래 끝 ${r.bottomMm.toFixed(1)} mm / 364`);
      }
      continueRender(handle);
    }));
    return () => { alive = false; };
  }, [handle, pageRef, tag]);
  return null;
};
