'use strict';
/* Small UI toolkit: icons, photos, the plate ring, charts, sheets and toasts. */

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  train: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  food: '<path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M18 21V3c-2.5 1.5-3.5 5-3.5 10H18"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V6M17 16v-7"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  flame: '<path d="M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.2-4 2.5-5 .2 2 1 2.8 2 3C10.5 8 10 6 12 3z"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.500 2.500h5"/>',
  calendar: '<path d="M4 6h16v15H4zM4 10h16M8 3v5M16 3v5"/>',
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
  camera: '<path d="M4 8h3l1.5-3h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4M12 8v4l3 2"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.200-1.800zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 4.500 3.700 4.500M16 6h3.500c0 3-1.500 4.500-3.700 4.500M12 14v4M8 21h8M9.500 18h5"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.1"/>',
  scale: '<path d="M4 4h16v16H4zM8 9a5.500 5.500 0 0 1 8 0M12 11.500 14 8.500"/>'
};
const icon = (name, cls = '') => '<svg class="i ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';

/* Photos are decorative; the surrounding text always names what they show. */
const img = (id, size = 'card', position = '') => '<img class="ph' + (id.startsWith('yt:') ? ' yt' : '') + '" src="' + esc(photoUrl(id, size)) + '" alt="" crossorigin="anonymous" decoding="async" loading="' + (size === 'hero' ? 'eager' : 'lazy') + '"' + (position ? ' style="object-position:' + esc(position) + '"' : '') + '>';

/* The signature element: a progress ring drawn like a bumper plate. */
function plate(pct, inner = '', cls = '', attrs = '') {
  const r = 52, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return '<div class="plate ' + cls + '" ' + attrs + '><svg viewBox="0 0 120 120" aria-hidden="true">' +
    '<circle class="pl-disc" cx="60" cy="60" r="59"/>' +
    '<circle class="pl-track" cx="60" cy="60" r="' + r + '"/>' +
    '<circle class="pl-fill" cx="60" cy="60" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - p)).toFixed(1) + '" style="--c:' + c.toFixed(1) + '"/>' +
    '<circle class="pl-groove" cx="60" cy="60" r="41"/>' +
    '</svg><div class="pl-in">' + inner + '</div></div>';
}
function setPlate(el, pct) {
  const f = el && el.querySelector('.pl-fill');
  if (!f) return;
  const c = Number(f.style.getPropertyValue('--c'));
  f.style.strokeDashoffset = (c * (1 - Math.max(0, Math.min(1, pct)))).toFixed(1);
}

const bar = (value, goal, cls = '') => '<div class="bar ' + cls + '"><i style="width:' + Math.min(100, goal ? value / goal * 100 : 0).toFixed(1) + '%"></i></div>';

/* Line chart with touch read-out. points: [{x:'label', y:number}] */
function lineChart(points, unitLabel) {
  if (!points.length) return '';
  const W = 340, H = 150, L = 8, R = 8, T = 16, B = 14;
  const ys = points.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || Math.max(1, hi * 0.1);
  const min = lo - span * 0.15, max = hi + span * 0.15;
  const xy = points.map((p, i) => [points.length === 1 ? W / 2 : L + i * (W - L - R) / (points.length - 1), T + (max - p.y) / (max - min) * (H - T - B)]);
  const line = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const last = points.at(-1);
  const data = points.map((p, i) => [+(xy[i][0] / W).toFixed(4), +(xy[i][1] / H).toFixed(4), p.y, p.x]);
  return '<div class="chart" data-chart="' + esc(JSON.stringify(data)) + '" data-unit="' + esc(unitLabel) + '">' +
    '<div class="chart-read"><b>' + esc(last.y) + '</b> <span>' + esc(unitLabel) + '</span><small>' + esc(last.x) + '</small></div>' +
    '<div class="chart-plot"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Trend, latest ' + esc(last.y + ' ' + unitLabel) + '">' +
    (xy.length > 1 ? '<path class="ch-area" d="' + line + ' L' + xy.at(-1)[0].toFixed(1) + ' ' + H + ' L' + xy[0][0].toFixed(1) + ' ' + H + 'Z"/><path class="ch-line" d="' + line + '"/>' : '') +
    '</svg><i class="ch-dot" style="left:' + (data.at(-1)[0] * 100) + '%;top:' + (data.at(-1)[1] * 100) + '%"></i></div></div>';
}
function scrubChart(el, clientX) {
  const data = JSON.parse(el.dataset.chart), box = el.querySelector('.chart-plot').getBoundingClientRect();
  const fx = (clientX - box.left) / box.width;
  const near = data.reduce((a, b) => Math.abs(b[0] - fx) < Math.abs(a[0] - fx) ? b : a);
  const dot = el.querySelector('.ch-dot'), read = el.querySelector('.chart-read');
  dot.style.left = near[0] * 100 + '%'; dot.style.top = near[1] * 100 + '%';
  read.querySelector('b').textContent = near[2]; read.querySelector('small').textContent = near[3];
}

function barChart(items, goal) {
  const max = Math.max(goal || 0, ...items.map(x => x.v), 1) * 1.08;
  return '<div class="bars">' + (goal ? '<div class="bars-goal" style="bottom:calc(32px + (100% - 46px) * ' + (goal / max).toFixed(4) + ')"></div>' : '') +
    items.map(x => '<div class="bars-col' + (x.now ? ' now' : '') + '"><div class="bars-track"><i style="height:' + (x.v / max * 100).toFixed(1) + '%" title="' + esc(x.v) + '"></i></div><span>' + esc(x.label) + '</span></div>').join('') + '</div>';
}

const niceDate = (d, opts = { day: 'numeric', month: 'short' }) => fromDate(d).toLocaleDateString('en-GB', opts);
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const relDate = d => { const n = daysBetween(d, today()); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? n + ' days ago' : niceDate(d); };
const clock = secs => { secs = Math.max(0, Math.floor(secs)); const h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(secs % 60); };
const time12 = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' am' : ' pm'); };

/* ---------- toasts ---------- */

function toast(message, action) {
  const box = $('toasts');
  if (!box) return;
  [...box.children].filter(n => n.dataset.msg === message).forEach(n => n.remove());
  while (box.children.length > 2) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.dataset.msg = message;
  const span = document.createElement('span');
  span.textContent = message;
  el.appendChild(span);
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => { el.remove(); action.run(); };
    el.appendChild(b);
  }
  box.appendChild(el);
  if (!action || !action.sticky) setTimeout(() => el.remove(), action ? 7000 : 3200);
}

/* ---------- sheets ---------- */

let sheetReturn = null, sheetDone = null;

function openSheet(title, body, done) {
  closeSheet();
  sheetReturn = document.activeElement;
  sheetDone = done || null;
  const wrap = document.createElement('div');
  wrap.id = 'sheet';
  wrap.innerHTML = '<div class="scrim" data-act="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2><button class="round" data-act="closeSheet" aria-label="Close">' + icon('close') + '</button></header><div class="sheet-body">' + body + '</div></div>';
  document.body.appendChild(wrap);
  document.body.classList.add('locked');
  wrap.querySelector('.sheet').setAttribute('tabindex', '-1');
  wrap.querySelector('.sheet').focus({ preventScroll: true });
}

function closeSheet() {
  const wrap = $('sheet');
  if (!wrap) return;
  wrap.remove();
  document.body.classList.remove('locked');
  if (sheetReturn && sheetReturn.isConnected) sheetReturn.focus({ preventScroll: true });
  const done = sheetDone; sheetDone = null;
  if (done) done();
}

let confirmResolve = null;
function ask(title, message, yes, danger) {
  return new Promise(resolve => {
    openSheet(title, '<p class="soft">' + esc(message) + '</p><button class="btn block ' + (danger ? 'danger' : 'primary') + '" data-act="confirmYes">' + esc(yes) + '</button><button class="btn block ghost" data-act="closeSheet">Cancel</button>', () => { confirmResolve = null; resolve(false); });
    confirmResolve = () => { sheetDone = null; closeSheet(); confirmResolve = null; resolve(true); };
  });
}
