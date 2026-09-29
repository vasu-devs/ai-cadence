// SVG charts: the yearly gap line and the monthly column chart.
// Rendered at the element's real width so text never scales with a viewBox.

import { s, h, monthName } from '../lib/dom.js';
import { formatInterval, formatCount } from '../lib/stats.js';
import { touchInspection } from './touch-tooltip.js';

const GAP_TICKS = [
  [365 * 5, '5 years'],
  [365 * 2, '2 years'],
  [365, '1 year'],
  [182.6, '6 months'],
  [91.3, '3 months'],
  [30.4, '1 month'],
  [14, '2 weeks'],
  [7, '1 week'],
  [3, '3 days'],
  [1, '1 day'],
  [0.5, '12 hours'],
  [0.25, '6 hours'],
  [0.125, '3 hours'],
  [1 / 24, '1 hour'],
];

function observe(el, draw) {
  let raf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }).observe(el);
}

/**
 * Average interval between releases per year, log scale.
 * @param {HTMLElement} figure
 * @param {{year:number,count:number,interval:number}[]} rows  contiguous years
 */
export function gapChart(figure, rows, { tooltip, recentYear }) {
  const svg = figure.querySelector('svg');
  let state = null;

  const draw = () => {
    const W = figure.clientWidth;
    if (!W || !rows.length) return;
    const narrow = W < 640;
    const H = narrow ? 280 : 380;
    const m = { top: 28, right: narrow ? 20 : 170, bottom: 36, left: narrow ? 64 : 84 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;
    const vals = rows.map((r) => r.interval);
    const hiV = Math.max(...vals) * 1.5;
    const loV = Math.min(...vals) / 1.6;
    const L = Math.log;
    const y = (v) => m.top + ((L(hiV) - L(v)) / (L(hiV) - L(loV))) * ih;
    const y0 = rows[0].year;
    const y1 = rows[rows.length - 1].year;
    const x = (yr) => m.left + ((yr - y0) / Math.max(1, y1 - y0)) * iw;

    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.replaceChildren();

    // y grid + labels, thinned to >= 30px apart
    const grid = s('g', { class: 'grid' });
    let lastY = -Infinity;
    for (const [v, label] of GAP_TICKS) {
      if (v > hiV || v < loV) continue;
      const yy = y(v);
      if (yy - lastY < 30) continue;
      lastY = yy;
      grid.append(s('line', { x1: m.left, x2: W - m.right + (narrow ? 0 : 24), y1: yy, y2: yy }));
      svg.append(s('text', { x: m.left - 12, y: yy + 4, 'text-anchor': 'end', text: label }));
    }
    svg.prepend(grid);

    // x labels every 5 or 10 years
    const step = iw / (y1 - y0) < 12 ? 10 : 5;
    for (let yr = Math.ceil(y0 / step) * step; yr <= y1; yr += step) {
      svg.append(s('text', { x: x(yr), y: H - 10, 'text-anchor': 'middle', text: String(yr) }));
    }
    svg.append(s('line', { class: 'baseline', x1: m.left, x2: W - m.right, y1: H - m.bottom + 0.5, y2: H - m.bottom + 0.5 }));

    // line, broken where a year is missing
    let d = '';
    rows.forEach((r, i) => {
      const cmd = i === 0 || r.year - rows[i - 1].year > 1 ? 'M' : 'L';
      d += `${cmd}${x(r.year).toFixed(1)},${y(r.interval).toFixed(1)}`;
    });
    svg.append(s('path', { class: 'line', d }));

    // selective direct label: the latest point only (the title carries the first)
    const first = rows[0];
    const last = rows[rows.length - 1];
    svg.append(s('circle', { class: 'dot', cx: x(first.year), cy: y(first.interval), r: 4 }));
    svg.append(s('circle', { class: `dot${last.year === recentYear ? ' is-recent' : ''}`, cx: x(last.year), cy: y(last.interval), r: 5.5 }));
    const lastLabel = `${last.year}: every ${formatInterval(last.interval)}`;
    svg.append(
      narrow
        ? s('text', { class: 'label-strong', x: x(last.year) - 10, y: y(last.interval) - 14, 'text-anchor': 'end', text: lastLabel })
        : s('text', { class: 'label-strong', x: x(last.year) + 14, y: y(last.interval) + 5, text: lastLabel }),
    );

    // crosshair layer
    const cross = s('line', { class: 'crosshair', x1: 0, x2: 0, y1: m.top, y2: H - m.bottom });
    const hoverDot = s('circle', { class: 'dot hover-dot', r: 4.5, cx: 0, cy: 0 });
    const hit = s('rect', { x: m.left, y: 0, width: iw, height: H, fill: 'transparent' });
    svg.append(cross, hoverDot, hit);
    state = { x, y, m, rows, cross, hoverDot, hit };
  };

  const onMove = (e) => {
    if (!state) return;
    const r = svg.getBoundingClientRect();
    const px = e.clientX - r.left;
    let best = state.rows[0];
    for (const row of state.rows) if (Math.abs(state.x(row.year) - px) < Math.abs(state.x(best.year) - px)) best = row;
    const cx = state.x(best.year);
    state.cross.setAttribute('x1', cx);
    state.cross.setAttribute('x2', cx);
    state.hoverDot.setAttribute('cx', cx);
    state.hoverDot.setAttribute('cy', state.y(best.interval));
    figure.classList.add('is-hovering');
    tooltip.show(e.clientX, e.clientY, (el) =>
      el.append(
        h('div', { class: 'tt-value', text: `Every ${formatInterval(best.interval)}` }),
        h('div', { class: 'tt-sub', text: `${best.year}, ${formatCount(best.count)} release${best.count === 1 ? '' : 's'}` }),
      ),
    );
  };
  svg.addEventListener('pointermove', onMove);
  const touch = touchInspection(svg, onMove, () => {
    figure.classList.remove('is-hovering');
    tooltip.hide();
  });
  svg.addEventListener('pointerleave', () => {
    if (touch.isPinned()) return;
    figure.classList.remove('is-hovering');
    tooltip.hide();
  });

  observe(figure, draw);
  return { redraw: draw };
}

function niceStep(max, target = 4) {
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  for (const k of [1, 2, 2.5, 5, 10]) if (raw <= k * pow) return k * pow;
  return 10 * pow;
}

function roundedTopBar(x, yTop, w, yBase, r) {
  const rr = Math.min(r, w / 2, yBase - yTop);
  if (yBase - yTop <= 0) return '';
  return `M${x},${yBase}V${yTop + rr}Q${x},${yTop} ${x + rr},${yTop}H${x + w - rr}Q${x + w},${yTop} ${x + w},${yTop + rr}V${yBase}Z`;
}

/**
 * Releases per month, one column each. The last three months carry the accent.
 * @param {{key:string,year:number,month:number,count:number}[]} rows
 */
export function monthlyChart(figure, rows, { tooltip, recentKeys }) {
  const svg = figure.querySelector('svg');
  let state = null;

  const draw = () => {
    const W = figure.clientWidth;
    if (!W || !rows.length) return;
    const narrow = W < 640;
    const H = narrow ? 240 : 320;
    const m = { top: 30, right: 8, bottom: 32, left: 40 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;
    const max = Math.max(...rows.map((r) => r.count), 1);
    const stepV = niceStep(max);
    const top = Math.ceil(max / stepV) * stepV;
    const y = (v) => m.top + ih - (v / top) * ih;
    const band = iw / rows.length;
    const bw = Math.max(1, Math.min(24, band - 2));

    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.replaceChildren();

    const grid = s('g', { class: 'grid' });
    for (let v = stepV; v <= top; v += stepV) {
      grid.append(s('line', { x1: m.left, x2: W - m.right, y1: y(v), y2: y(v) }));
      svg.append(s('text', { x: m.left - 10, y: y(v) + 4, 'text-anchor': 'end', text: formatCount(v) }));
    }
    svg.append(grid);

    const bars = rows.map((r, i) => {
      const bx = m.left + i * band + (band - bw) / 2;
      const p = s('path', {
        class: `bar${recentKeys.has(r.key) ? ' is-recent' : ''}`,
        d: roundedTopBar(bx, y(r.count), bw, y(0), 2),
      });
      svg.append(p);
      return p;
    });
    svg.append(s('line', { class: 'baseline', x1: m.left, x2: W - m.right, y1: y(0) + 0.5, y2: y(0) + 0.5 }));

    // year labels at January
    const every = band * 12 < 44 ? 2 : 1;
    rows.forEach((r, i) => {
      if (r.month === 1 && r.year % every === 0) {
        svg.append(s('text', { x: m.left + i * band, y: H - 10, text: String(r.year) }));
      }
    });

    // direct label: the latest month
    const li = rows.length - 1;
    const last = rows[li];
    svg.append(
      s('text', {
        class: 'label-strong',
        x: m.left + li * band + band / 2,
        y: y(last.count) - 10,
        'text-anchor': 'end',
        text: formatCount(last.count),
      }),
    );

    const hit = s('rect', { x: m.left, y: 0, width: iw, height: H, fill: 'transparent' });
    svg.append(hit);
    state = { m, band, bars };
  };

  let hot = -1;
  const onMove = (e) => {
    if (!state) return;
    const r = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(rows.length - 1, Math.floor((e.clientX - r.left - state.m.left) / state.band)));
    if (hot !== i) {
      state.bars[hot]?.classList.remove('is-hot');
      state.bars[i].classList.add('is-hot');
      hot = i;
    }
    const row = rows[i];
    tooltip.show(e.clientX, e.clientY, (el) =>
      el.append(
        h('div', { class: 'tt-value', text: `${formatCount(row.count)} release${row.count === 1 ? '' : 's'}` }),
        h('div', { class: 'tt-sub', text: `${monthName(row.month, true)} ${row.year}` }),
      ),
    );
  };
  svg.addEventListener('pointermove', onMove);
  const touch = touchInspection(svg, onMove, () => {
    state?.bars[hot]?.classList.remove('is-hot');
    hot = -1;
    tooltip.hide();
  });
  svg.addEventListener('pointerleave', () => {
    if (touch.isPinned()) return;
    state?.bars[hot]?.classList.remove('is-hot');
    hot = -1;
    tooltip.hide();
  });

  observe(figure, draw);
  return { redraw: draw };
}
