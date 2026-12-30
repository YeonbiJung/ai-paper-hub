// 화면 조각, 차트, 논문 지도
export const KO = document.documentElement.lang !== 'en';
export const t = (en, ko) => KO ? ko : en;
const SVG = new Set(['svg', 'line', 'rect', 'circle', 'path', 'text']);
/** 요소를 만든다. 글은 항상 텍스트로만 넣어 외부 데이터가 HTML로 읽히지 않는다. */
export function h(tag, attrs, ...kids) {
  const e = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false));
  return e;
}
export const ext = (href, ...kids) => h('a', { href: /^https:\/\//.test(href) ? href : null, target: '_blank', rel: 'noopener' }, ...kids);

export const YEARS = [2022, 2023, 2024, 2025, 2026];
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const month = m => t(MON[m - 1], m + '월');
export const md = s => s ? t(`${MON[+s.slice(5, 7) - 1]} ${+s.slice(8)}`, `${+s.slice(5, 7)}월 ${+s.slice(8)}일`) : '–';
export const ymd = s => t(`${md(s)}, ${s.slice(0, 4)}`, `${s.slice(0, 4)}년 ${md(s)}`);
export const span = (a, b) => a === b ? md(a) : a.slice(0, 7) === b.slice(0, 7) ? t(`${md(a)}–${+b.slice(8)}`, `${md(a)}~${+b.slice(8)}일`) : t(`${md(a)} – ${md(b)}`, `${md(a)}~${md(b)}`);
export const num = v => v == null ? '–' : Math.abs(v) >= 100 || Number.isInteger(v) ? Math.round(v).toLocaleString('ko') : String(+v.toFixed(1));
export const count = n => t(`${n.toLocaleString()} papers`, `${n.toLocaleString()}편`);

const tipEl = document.getElementById('tip');
export function tip(e, title, ...lines) {
  if (!title) { tipEl.hidden = true; return; }
  tipEl.replaceChildren(h('b', {}, title), ...lines.filter(Boolean).map(x => h('div', {}, x)));
  tipEl.hidden = false;
  const r = e.currentTarget?.getBoundingClientRect?.(), x = e.clientX ?? r.left + r.width / 2, y = e.clientY ?? r.top + r.height / 2;
  tipEl.style.left = Math.max(8, Math.min(innerWidth - tipEl.offsetWidth - 8, x + 14)) + 'px';
  tipEl.style.top = (y + tipEl.offsetHeight + 24 > innerHeight ? y - tipEl.offsetHeight - 12 : y + 18) + 'px';
}
/** 표시보다 넓은 투명 칸에 설명을 단다. 키보드로도 열린다. */
const hot = (box, title, ...lines) => h('rect', { class: 'hit', ...box, tabindex: 0, role: 'img', 'aria-label': [title, ...lines].filter(Boolean).join(', '), onpointermove: e => tip(e, title, ...lines), onfocus: e => tip({ currentTarget: e.currentTarget }, title, ...lines), onpointerleave: () => tip(), onblur: () => tip() });

function scale(max, n) {
  const raw = (max || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw * .999), out = [];
  for (let v = 0; ; v += step) { out.push(+v.toFixed(6)); if (v >= max * .999) return out; }
}
const mid = m => t(`Middle half ${num(m.p25)}–${num(m.p75)}`, `가운데 절반 ${num(m.p25)}~${num(m.p75)}`);

/** 학회 비교: 10~90% 선, 가운데 절반 막대, 중앙값 점 */
export function rangeChart(rows, label) {
  const W = 880, L = 118, R = 31, T = 24, H = T + rows.length * R + 4;
  const ticks = scale(Math.max(0, ...rows.map(r => r.m?.p90 || 0)), 6), top = ticks.at(-1), X = v => L + (W - L - 60) * v / top;
  const s = h('svg', { viewBox: `0 0 ${W} ${H}`, style: 'min-width:600px', role: 'group', 'aria-label': label });
  ticks.forEach(v => s.append(h('line', { class: 'g', x1: X(v), x2: X(v), y1: T - 6, y2: H }), h('text', { x: X(v), y: 11, 'text-anchor': 'middle' }, num(v))));
  rows.forEach(({ name, m, why }, i) => {
    const y = T + i * R + R / 2;
    s.append(h('text', { class: 'n', x: 0, y: y + 5 }, name));
    if (!m) return s.append(h('text', { x: L, y: y + 4 }, why));
    s.append(h('line', { x1: X(m.p10), x2: X(m.p90), y1: y, y2: y, stroke: 'var(--mark)', 'stroke-opacity': .6, 'stroke-width': 1.5 }),
      h('rect', { x: X(m.p25), y: y - 7, width: Math.max(3, X(m.p75) - X(m.p25)), height: 14, rx: 4, fill: 'var(--soft)' }),
      h('circle', { cx: X(m.median), cy: y, r: 5, fill: 'var(--mark)', stroke: 'var(--card)', 'stroke-width': 2 }),
      h('text', { class: 'v', x: X(m.p90) + 9, y: y + 4 }, num(m.median)),
      hot({ x: 0, y: y - R / 2, width: W, height: R }, `${name} ${t('median', '중앙값')} ${num(m.median)}`, mid(m), t(`10–90%: ${num(m.p10)}–${num(m.p90)}`, `10~90%: ${num(m.p10)}~${num(m.p90)}`), count(m.n)));
  });
  return s;
}
/** 연도별 변화: 가운데 절반 막대와 중앙값 선 */
export function trendChart(points, label) {
  const W = 300, H = 170, L = 42, B = 24, T = 18, have = points.filter(p => p.m);
  const ticks = scale(Math.max(...have.map(p => p.m.p75)) * 1.08 || 1, 3), top = ticks.at(-1), Y = v => H - B - (H - B - T) * v / top, X = i => L + (W - L) * (i + .5) / points.length;
  const s = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': label });
  ticks.forEach(v => s.append(h('line', { class: 'g', x1: L, x2: W, y1: Y(v), y2: Y(v) }), h('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, num(v))));
  points.forEach((p, i) => s.append(h('text', { x: X(i), y: H - 6, 'text-anchor': 'middle' }, p.year)));
  have.forEach(p => { const i = points.indexOf(p); s.append(h('rect', { x: X(i) - 8, width: 16, y: Y(p.m.p75), height: Math.max(3, Y(p.m.p25) - Y(p.m.p75)), rx: 4, fill: 'var(--soft)' })); });
  s.append(h('path', { d: have.map((p, k) => `${k ? 'L' : 'M'}${X(points.indexOf(p))},${Y(p.m.median)}`).join(''), fill: 'none', stroke: 'var(--mark)', 'stroke-width': 2 }));
  have.forEach((p, k) => {
    const i = points.indexOf(p), m = p.m;
    s.append(h('circle', { cx: X(i), cy: Y(m.median), r: 5, fill: 'var(--mark)', stroke: 'var(--card)', 'stroke-width': 2 }));
    if (k === have.length - 1) s.append(h('text', { class: 'v', x: X(i), y: Y(m.p75) - 6, 'text-anchor': 'middle' }, num(m.median)));
    s.append(hot({ x: X(i) - 25, y: T, width: 50, height: H - B - T }, `${p.year} ${t('median', '중앙값')} ${num(m.median)}`, mid(m), count(m.n)));
  });
  return s;
}
/** 섹션 구성: 논문에 나오는 순서대로 평균 단어 수 */
export function sectionChart(types, name) {
  const A = types.filter(x => x.share >= .03).sort((a, b) => a.pos - b.pos), W = 760, L = 150, R = 31, H = A.length * R, top = Math.max(...A.map(x => x.mean));
  const s = h('svg', { viewBox: `0 0 ${W} ${H}`, style: 'min-width:560px', role: 'group', 'aria-label': t('Mean words by section', '섹션별 평균 단어 수') });
  A.forEach((x, i) => {
    const y = i * R + R / 2, w = Math.max(3, (W - L - 230) * x.mean / top), share = Math.round(x.share * 100);
    s.append(h('text', { class: 'n', x: 0, y: y + 5 }, name(x.id)), h('path', { d: `M${L},${y - 9}h${w - 3}q4,0 4,4v10q0,4 -4,4h${3 - w}z`, fill: 'var(--mark)', opacity: x.share < .5 ? .5 : 1 }),
      h('text', { class: 'v', x: L + w + 9, y: y + 4 }, t(`${num(x.mean)} words`, `${num(x.mean)}단어`)), h('text', { x: W, y: y + 4, 'text-anchor': 'end' }, t(`in ${share}%`, `논문의 ${share}%`)),
      hot({ x: 0, y: y - R / 2, width: W, height: R }, `${name(x.id)}: ${num(x.mean)}`, mid(x), t('Common titles: ', '자주 쓰는 제목: ') + x.names.join(', ')));
  });
  return s;
}
const yday = s => { const d = new Date(s + 'T00:00Z'); return (d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5; };
/** 여러 해의 투고 마감(점)과 개최(막대)를 한 해 위에 겹친다 */
export function yearStrip(rows) {
  const W = 920, L = 118, R = 33, T = 24, H = T + rows.length * R, X = d => L + (W - L - 6) * d / 366;
  const s = h('svg', { viewBox: `0 0 ${W} ${H}`, style: 'min-width:660px', role: 'group', 'aria-label': t('Deadlines and conference dates', '투고 마감과 개최 시기') });
  for (let m = 1; m <= 12; m++) { const x = X(yday(`2024-${String(m).padStart(2, '0')}-01`)); s.append(h('line', { class: 'g', x1: x, x2: x, y1: 16, y2: H }), h('text', { x: x + 4, y: 11 }, month(m))); }
  rows.forEach(({ name, editions }, i) => {
    const y = T + i * R + R / 2;
    s.append(h('text', { class: 'n', x: 0, y: y + 5 }, name));
    editions.forEach(e => {
      const o = .32 + .17 * (e.year - 2022), a = X(yday(e.start)), w = Math.max(6, X(yday(e.end)) - a), c = X(yday(e.submit));
      s.append(h('rect', { x: a, y: y - 7, width: w, height: 14, rx: 3, fill: 'var(--mark)', opacity: o }), h('circle', { cx: c, cy: y, r: 6, fill: 'var(--due)', opacity: o, stroke: 'var(--card)', 'stroke-width': 1.5 }),
        hot({ x: a - 5, y: y - 14, width: w + 10, height: 28 }, `${name} ${e.year} ${t('conference', '개최')}`, `${e.start.slice(0, 4)} · ${span(e.start, e.end)}`, e.place), hot({ x: c - 10, y: y - 14, width: 20, height: 28 }, `${name} ${e.year} ${t('deadline', '투고 마감')}`, ymd(e.submit)));
    });
  });
  return h('div', {}, h('div', { class: 'scroll' }, s), h('ul', { class: 'legend', style: 'margin-top:12px' }, h('li', {}, h('i', { style: 'background:var(--due)' }), t('Submission deadline', '투고 마감')), h('li', {}, h('i', { style: 'background:var(--mark);border-radius:3px' }), t('Conference', '개최')), h('li', {}, t('Darker is more recent (2022→2026)', '진할수록 최근(2022→2026)'))));
}

/** 논문 지도. data={n,x,y,...}, color(i)=점 색 */
export class PaperMap {
  constructor(canvas, data, color, { quiet = false, wheel = true, ox = .5, onPick, onHover } = {}) {
    Object.assign(this, { canvas, ox, k: 1, cx: .5, cy: .5, on: null, sel: -1, labels: [], boost: 1.3, g: canvas.getContext('2d') });
    this.setData(data, color);
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(canvas);
    if (quiet) return;
    const pts = new Map(); let moved = 0, gap = 0;
    canvas.addEventListener('wheel', e => { if (!wheel && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY); }, { passive: false });
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved = gap = 0; });
    canvas.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) { const i = this.at(e.offsetX, e.offsetY); canvas.style.cursor = i < 0 ? 'grab' : 'pointer'; return onHover?.(e, i); }
      const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom(q / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = q; }
      else { this.cx -= dx / this.size; this.cy -= dy / this.size; this.draw(); }
    });
    canvas.addEventListener('pointerup', e => { if (moved < 6 && pts.size === 1) { const i = this.at(e.offsetX, e.offsetY, 14); if (i >= 0) onPick?.(i); } pts.delete(e.pointerId); gap = 0; });
    canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); gap = 0; });
    canvas.addEventListener('pointerleave', e => onHover?.(e, -1));
  }
  setData(d, color) {
    this.d = d; this.groups = new Map();
    for (let i = 0; i < d.n; i++) { const c = color(i); if (!this.groups.has(c)) this.groups.set(c, []); this.groups.get(c).push(i); }
  }
  get size() { return Math.min(this.canvas.clientWidth, this.canvas.clientHeight) * .95 * this.k; }
  px(x) { return (x / 4095 - this.cx) * this.size + this.canvas.clientWidth * this.ox; }
  py(y) { return (y / 4095 - this.cy) * this.size + this.canvas.clientHeight / 2; }
  zoom(f, x = this.canvas.clientWidth * this.ox, y = this.canvas.clientHeight / 2) {
    const dx = x - this.canvas.clientWidth * this.ox, dy = y - this.canvas.clientHeight / 2, a = this.size;
    this.k = Math.max(.8, Math.min(40, this.k * f)); const b = this.size;
    this.cx += dx / a - dx / b; this.cy += dy / a - dy / b; this.draw();
  }
  focus(i) { this.sel = i; this.k = Math.max(5, this.k); this.cx = this.d.x[i] / 4095; this.cy = this.d.y[i] / 4095; this.draw(); }
  reset() { this.k = 1; this.cx = this.cy = .5; this.sel = -1; this.draw(); }
  at(x, y, r = 10) {
    let best = -1, bd = r * r; const { d, on, size } = this, ax = this.px(0), ay = this.py(0), f = size / 4095;
    for (let i = 0; i < d.n; i++) { if (on && !on[i]) continue; const q = (ax + d.x[i] * f - x) ** 2 + (ay + d.y[i] * f - y) ** 2; if (q < bd) { bd = q; best = i; } }
    return best;
  }
  draw() { this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.paint(); }); }
  paint() {
    const { canvas: c, g, d, on } = this, D = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
    const cw = Math.round(W * D), ch = Math.round(H * D); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
    const base = Math.min(5, .9 * Math.sqrt(this.k) * Math.max(.8, Math.min(W, H) / 600)), ax = this.px(0), ay = this.py(0), f = this.size / 4095;
    const dots = (list, want, r) => { g.beginPath(); for (const i of list) { if (want !== null && !!on[i] !== want) continue; const x = ax + d.x[i] * f, y = ay + d.y[i] * f; if (x < -6 || y < -6 || x > W + 6 || y > H + 6) continue; if (r < 1.3) g.rect(x - r, y - r, r * 1.8, r * 1.8); else { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.3); } } g.fill(); };
    if (on) { g.globalAlpha = .35; g.fillStyle = '#5c6579'; for (const l of this.groups.values()) dots(l, false, base * .8); }
    g.globalAlpha = on ? .95 : .72;
    for (const [col, l] of this.groups) { g.fillStyle = col; dots(l, on ? true : null, on ? base * this.boost : base); }
    g.globalAlpha = 1;
    if (this.sel >= 0) { g.beginPath(); g.arc(this.px(d.x[this.sel]), this.py(d.y[this.sel]), base + 6, 0, 6.3); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
    g.font = '600 13px "Pretendard","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; const used = [];
    for (const l of this.labels) {
      const x = this.px(l.x), y = this.py(l.y), w = g.measureText(l.t).width / 2 + 6;
      if (x < w || x > W - w || y < 16 || y > H - 46 || used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 21)) continue;
      used.push([x, y, w]); g.strokeStyle = '#0c1018d9'; g.lineWidth = 4; g.strokeText(l.t, x, y); g.fillStyle = '#fff'; g.fillText(l.t, x, y);
    }
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.raf); }
}
