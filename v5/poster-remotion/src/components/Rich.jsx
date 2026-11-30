// 글자 조각(scripts/content.mjs 형식)을 그린다. 근거 표시는 data-* 속성으로 남겨 둔다 (디버깅용).
import { LCD, MONO, WEBBTN, pt } from '../theme.js';

const webStyle = { display: 'inline-block', whiteSpace: 'nowrap', fontSize: pt(9.5), fontWeight: 700, color: WEBBTN.ink, background: WEBBTN.bg, borderRadius: 4, padding: '0 6px', lineHeight: 1.45, margin: '1px 0' };
const lcdStyle = { whiteSpace: 'nowrap', fontFamily: MONO, fontSize: pt(9.5), background: LCD.bg, color: LCD.ink, padding: '0 4px', fontWeight: 700, borderRadius: 2 };
const monoStyle = { fontFamily: MONO, fontVariantLigatures: 'none', fontFeatureSettings: '"liga" 0, "calt" 0' };

export const Rich = ({ s, bold }) => {
  if (s == null) return null;
  if (Array.isArray(s)) return <>{s.map((x, i) => <Rich key={i} s={x} bold={bold} />)}</>;
  if (typeof s === 'string') return s;
  if (s.br) return <br />;
  if (s.b) return <b style={{ fontWeight: 700 }}><Rich s={s.b} bold /></b>;
  if ('web' in s) return <span data-web={s.web} style={webStyle}>{s.t}</span>;
  if ('lcd' in s) return <code data-lcdtxt={s.lcd} style={lcdStyle}>{s.t}</code>;
  if ('fact' in s) return <span data-fact={s.fact}>{s.t}</span>;
  if ('ok' in s) return <span data-ok={s.ok}>{s.t}</span>;
  if (s.mono) return <span style={monoStyle}>{s.t}</span>;
  if (s.i) return <i>{s.t}</i>;
  return s.t;
};

// 조각 → 평문 (SVG 안 글자 등)
export const plain = (s) => {
  if (s == null) return '';
  if (Array.isArray(s)) return s.map(plain).join('');
  if (typeof s === 'string') return s;
  if (s.br) return '\n';
  if (s.b) return plain(s.b);
  return s.t;
};
