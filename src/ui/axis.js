// Time-axis tick generation for a [fromDay, toDay] window (epoch days).

import { fromDay, toDay } from '../lib/stats.js';
import { monthName } from '../lib/dom.js';

// Ordered finest to coarsest. The finest step that fits the width wins.
const STEPS = [
  { unit: 'semimonth' },
  { unit: 'month', n: 1 },
  { unit: 'month', n: 3 },
  { unit: 'month', n: 6 },
  { unit: 'year', n: 1 },
  { unit: 'year', n: 2 },
  { unit: 'year', n: 5 },
  { unit: 'year', n: 10 },
  { unit: 'year', n: 20 },
  { unit: 'year', n: 50 },
];

function ticksFor(step, d0, d1) {
  const out = [];
  const [y0] = fromDay(d0).split('-').map(Number);
  const [y1] = fromDay(d1).split('-').map(Number);
  if (step.unit === 'year') {
    const start = Math.ceil(y0 / step.n) * step.n;
    for (let y = start; y <= y1; y += step.n) {
      const d = toDay(`${y}-01-01`);
      if (d >= d0 && d <= d1) out.push({ day: d, label: String(y) });
    }
    return out;
  }
  for (let y = y0; y <= y1; y++) {
    for (let m = 1; m <= 12; m++) {
      const days = step.unit === 'semimonth' ? [1, 15] : [1];
      for (const dd of days) {
        if (step.unit === 'month' && (m - 1) % step.n !== 0) continue;
        const iso = `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
        const d = toDay(iso);
        if (d < d0 || d > d1) continue;
        let label;
        if (step.unit === 'semimonth') label = `${monthName(m)} ${dd}`;
        else if (m === 1 || out.length === 0) label = `${monthName(m)} ${y}`;
        else label = monthName(m);
        out.push({ day: d, label });
      }
    }
  }
  return out;
}

/**
 * @returns {{day: number, label: string}[]}
 */
export function timeTicks(d0, d1, widthPx, minGapPx = 84) {
  const maxTicks = Math.max(2, Math.floor(widthPx / minGapPx));
  for (const step of STEPS) {
    const t = ticksFor(step, d0, d1);
    if (t.length <= maxTicks && t.length > 0) return t;
  }
  return [];
}
