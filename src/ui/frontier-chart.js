// Frontier swimlanes: one lane per lab, one dot per flagship launch.
// Dots in the last three months carry the accent; the latest model in each lane is direct-labeled.

import { s, h, formatDate } from '../lib/dom.js';
import { toDay } from '../lib/stats.js';
import { touchInspection } from './touch-tooltip.js';

function observe(el, draw) {
  let raf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }).observe(el);
}

/**
 * @param {HTMLElement} figure
 * @param {{id:string,label:string}[]} lanes
 * @param {any[]} events  sorted frontier events with .lane, .gap, .prev
 * @param {{tooltip:any, fromIso:string, endDay:number, recentFromDay:number}} opts
 */
export function frontierChart(figure, lanes, events, { tooltip, fromIso, endDay, recentFromDay }) {
  const svg = figure.querySelector('svg');
  let state = null;

  const draw = () => {
    const W = figure.clientWidth;
    if (!W) return;
    const narrow = W < 720;
    const laneH = narrow ? 30 : 38;
    const m = { top: 8, right: narrow ? 12 : 150, bottom: 34, left: narrow ? 96 : 132 };
    const H = m.top + lanes.length * laneH + m.bottom;
    const iw = W - m.left - m.right;
    const d0 = toDay(fromIso);
    const d1 = endDay + 12;
    const x = (day) => m.left + ((day - d0) / (d1 - d0)) * iw;
    const laneY = new Map(lanes.map((l, i) => [l.id, m.top + i * laneH + laneH / 2]));

    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.replaceChildren();

    // year gridlines + labels
    const grid = s('g', { class: 'grid' });
    const [y0] = fromIso.split('-').map(Number);
    const yEnd = new Date(endDay * 86_400_000).getUTCFullYear();
    for (let y = y0; y <= yEnd; y++) {
      const gx = x(toDay(`${y}-01-01`));
      grid.append(s('line', { x1: gx, x2: gx, y1: m.top, y2: H - m.bottom }));
      if (!narrow || y % 2 === 0) svg.append(s('text', { x: gx + 4, y: H - 12, text: String(y) }));
    }
    svg.append(grid);

    // lanes
    for (const lane of lanes) {
      const ly = laneY.get(lane.id);
      svg.append(s('line', { class: 'lane', x1: m.left, x2: W - m.right, y1: ly, y2: ly }));
      svg.append(s('text', { class: 'label-soft', x: m.left - 14, y: ly + 4, 'text-anchor': 'end', text: lane.label }));
    }

    // recent window wash
    const rx = x(recentFromDay);
    svg.append(s('rect', { class: 'recent-wash', x: rx, y: m.top, width: Math.max(0, x(endDay + 1) - rx), height: H - m.top - m.bottom }));

    // dots, older first so recent ones sit on top
    const placed = [];
    for (const e of events) {
      const cx = x(e.day);
      const cy = laneY.get(e.lane);
      svg.append(s('circle', { class: `dot${e.day >= recentFromDay ? ' is-recent' : ''}`, cx, cy, r: narrow ? 4 : 5 }));
      placed.push({ e, cx, cy });
    }

    // direct label: latest launch per lane (wide screens only)
    if (!narrow) {
      for (const lane of lanes) {
        const last = [...events].reverse().find((e) => e.lane === lane.id);
        if (!last) continue;
        svg.append(s('text', { class: 'label-end', x: W - m.right + 14, y: laneY.get(lane.id) + 4, text: last.name }));
      }
    }

    const hover = s('circle', { class: 'dot hover-dot', r: 8, cx: 0, cy: 0 });
    svg.append(hover, s('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }));
    state = { placed, hover };
  };

  const onMove = (ev) => {
    if (!state) return;
    const r = svg.getBoundingClientRect();
    const px = ev.clientX - r.left;
    const py = ev.clientY - r.top;
    let best = null;
    let bestD = 28 * 28;
    for (const p of state.placed) {
      const d = (p.cx - px) ** 2 + ((p.cy - py) * 1.6) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (!best) {
      figure.classList.remove('is-hovering');
      tooltip.hide();
      return;
    }
    state.hover.setAttribute('cx', best.cx);
    state.hover.setAttribute('cy', best.cy);
    figure.classList.add('is-hovering');
    const e = best.e;
    const gapText = e.prev
      ? e.gap === 0
        ? `Same day as ${e.prev.name}`
        : `${e.gap} day${e.gap === 1 ? '' : 's'} after ${e.prev.name}`
      : 'The first on this chart';
    tooltip.show(ev.clientX, ev.clientY, (el) =>
      el.append(
        h('div', { class: 'tt-value', text: e.name }),
        h('div', { class: 'tt-sub', text: `${e.org}, ${formatDate(e.date, e.precision)}` }),
        h('div', { class: 'tt-sub', text: gapText }),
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
