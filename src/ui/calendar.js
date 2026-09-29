// Day-by-day grid for the last three months. Weeks are columns, Monday first.
// Keyboard: roving tabindex, arrows move by day (up/down) and week (left/right).

import { h, formatWeekday, monthName } from '../lib/dom.js';
import { fromDay } from '../lib/stats.js';

function level(n) {
  if (n === 0) return 0;
  if (n === 1) return 1;
  if (n === 2) return 2;
  if (n <= 4) return 3;
  return 4;
}

/**
 * @param {HTMLElement} grid
 * @param {{day:number,date:string,models:any[]}[]} days  contiguous
 * @param {{tooltip:any, onPick:(day:number)=>void}} opts
 */
export function renderCalendar(grid, days, { tooltip, onPick }) {
  const first = days[0].day;
  // epoch day 0 (1970-01-01) was a Thursday -> Monday-based weekday index
  const mondayIndex = (d) => (((d + 3) % 7) + 7) % 7;
  const startMonday = first - mondayIndex(first);
  const weeks = Math.ceil((days[days.length - 1].day - startMonday + 1) / 7);
  grid.style.setProperty('--weeks', weeks);

  const nodes = [];
  // month labels on row 1, in the column of the week containing the 1st
  const seen = new Set();
  for (const d of days) {
    const [y, m, dd] = d.date.split('-').map(Number);
    if (dd === 1 || (d === days[0] && !seen.has(m))) {
      seen.add(m);
      const col = Math.floor((d.day - startMonday) / 7) + 2;
      nodes.push(h('span', { class: 'cal-month', style: `grid-column:${col} / span 4`, text: `${monthName(m)}${m === 1 ? ` ${y}` : ''}` }));
    }
  }
  ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach((label, i) => {
    if (label) nodes.push(h('span', { class: 'cal-dow', style: `grid-row:${i + 2}`, text: label }));
  });

  const cells = [];
  for (const d of days) {
    const n = d.models.length;
    const col = Math.floor((d.day - startMonday) / 7) + 2;
    const row = mondayIndex(d.day) + 2;
    const names = d.models.map((m) => m.name);
    const label = `${formatWeekday(d.date)}: ${n === 0 ? 'no releases' : `${n} release${n === 1 ? '' : 's'}, ${names.join(', ')}`}`;
    const cell = h('button', {
      type: 'button',
      class: 'cal-cell',
      role: 'gridcell',
      tabindex: '-1',
      'aria-label': label,
      dataset: { level: String(level(n)), day: String(d.day) },
      style: `grid-column:${col};grid-row:${row}`,
    });
    cell._day = d;
    cells.push(cell);
    nodes.push(cell);
  }
  grid.replaceChildren(...nodes);

  const firstActive = cells.find((c) => c._day.models.length) || cells[0];
  firstActive.tabIndex = 0;

  const show = (cell, x, y) => {
    const d = cell._day;
    const shown = d.models.slice(0, 9);
    tooltip.show(x, y, (el) => {
      el.append(h('div', { class: 'tt-head' }, formatWeekday(d.date), ' ', h('span', { text: d.models.length ? `${d.models.length} release${d.models.length === 1 ? '' : 's'}` : 'no releases' })));
      for (const m of shown) el.append(h('div', { class: 'tt-row is-recent' }, h('span', {}, h('b', { text: m.name }), ' ', h('em', { text: m.org }))));
      if (d.models.length > shown.length) el.append(h('div', { class: 'tt-more', text: `${d.models.length - shown.length} more` }));
    });
  };

  grid.addEventListener('pointerover', (e) => {
    const cell = e.target.closest('.cal-cell');
    if (cell && cell._day) show(cell, e.clientX, e.clientY);
  });
  grid.addEventListener('pointermove', (e) => {
    const cell = e.target.closest('.cal-cell');
    if (cell && cell._day) show(cell, e.clientX, e.clientY);
    else tooltip.hide();
  });
  grid.addEventListener('pointerleave', () => tooltip.hide());
  grid.addEventListener('focusin', (e) => {
    const cell = e.target.closest('.cal-cell');
    if (!cell) return;
    const r = cell.getBoundingClientRect();
    show(cell, r.right, r.bottom);
  });
  grid.addEventListener('focusout', () => tooltip.hide());
  grid.addEventListener('click', (e) => {
    const cell = e.target.closest('.cal-cell');
    if (cell && cell._day && cell._day.models.length) onPick(cell._day.day);
  });
  grid.addEventListener('keydown', (e) => {
    const cell = e.target.closest('.cal-cell');
    if (!cell) return;
    const i = cells.indexOf(cell);
    const delta = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (delta == null) return;
    e.preventDefault();
    const next = cells[Math.max(0, Math.min(cells.length - 1, i + delta))];
    cell.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  });

  return { lastDate: fromDay(days[days.length - 1].day) };
}
