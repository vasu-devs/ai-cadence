// Pure, dependency-free statistics over the model list. No DOM access here, so
// everything is unit-testable under `node --test`.

import { AS_OF, MS_PER_DAY, groupOf, regionOf } from './constants.js';

/** Days since the Unix epoch (UTC) for a YYYY-MM-DD string. */
export function toDay(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / MS_PER_DAY);
}

/** Inverse of toDay: epoch day -> YYYY-MM-DD. */
export function fromDay(day) {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/**
 * Normalise raw records into the shape the UI uses, drop anything malformed or
 * dated after AS_OF, and sort oldest first (by name for same-day ties).
 * O(n log n).
 */
export function prepare(raw, asOf = AS_OF) {
  const limit = toDay(asOf);
  const out = [];
  for (const r of raw) {
    if (!r || !r.name || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
    const day = toDay(r.date);
    if (!Number.isFinite(day) || day > limit) continue;
    out.push({
      name: String(r.name),
      org: String(r.org || ''),
      country: String(r.country || ''),
      region: regionOf(r.country),
      date: r.date,
      day,
      year: Number(r.date.slice(0, 4)),
      precision: r.precision || 'day',
      category: r.category || 'language',
      group: groupOf(r.category),
      open: Boolean(r.open_weights),
      params: String(r.params || ''),
      note: String(r.note || ''),
      source: /^https?:\/\//.test(r.source || '') ? r.source : '',
    });
  }
  out.sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));
  return out;
}

/** Index of the first element with day >= target in a day-sorted list. O(log n). */
export function lowerBound(models, targetDay) {
  let lo = 0;
  let hi = models.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (models[mid].day < targetDay) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Models with from <= day <= to, from a day-sorted list. O(log n + k). */
export function inWindow(models, fromDayN, toDayN) {
  return models.slice(lowerBound(models, fromDayN), lowerBound(models, toDayN + 1));
}

/** Inclusive number of days in a window. */
export function spanDays(fromDayN, toDayN) {
  return toDayN - fromDayN + 1;
}

/** Mean interval between releases, in days, over a window. Infinity if none. */
export function meanInterval(count, days) {
  return count > 0 ? days / count : Infinity;
}

/**
 * Per-year release counts and mean interval (days in the year / releases).
 * The final year is truncated at AS_OF so a partial year is not penalised.
 */
export function yearly(models, asOf = AS_OF) {
  const last = toDay(asOf);
  const counts = new Map();
  for (const m of models) counts.set(m.year, (counts.get(m.year) || 0) + 1);
  const rows = [];
  for (const [year, count] of [...counts].sort((a, b) => a[0] - b[0])) {
    const start = toDay(`${year}-01-01`);
    const end = Math.min(toDay(`${year}-12-31`), last);
    const days = spanDays(start, end);
    rows.push({ year, count, days, interval: meanInterval(count, days) });
  }
  return rows;
}

/** Month rows YYYY-MM from `fromKey` through the month containing asOf, with counts. */
export function monthly(models, fromKey, asOf = AS_OF) {
  const counts = new Map();
  for (const m of models) {
    const k = m.date.slice(0, 7);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const rows = [];
  let [y, mo] = fromKey.split('-').map(Number);
  const [ey, emo] = asOf.slice(0, 7).split('-').map(Number);
  while (y < ey || (y === ey && mo <= emo)) {
    const key = `${y}-${String(mo).padStart(2, '0')}`;
    rows.push({ key, year: y, month: mo, count: counts.get(key) || 0 });
    mo += 1;
    if (mo > 12) {
      mo = 1;
      y += 1;
    }
  }
  return rows;
}

/**
 * One row per calendar day in [fromIso, toIso] with the day-precision models
 * released that day. Month/year-precision records are excluded (they are pinned
 * to the 1st and would fake a spike); they are counted in `undated`.
 */
export function daily(models, fromIso, toIso) {
  const from = toDay(fromIso);
  const to = toDay(toIso);
  const days = [];
  const byDay = new Map();
  for (let d = from; d <= to; d++) {
    const row = { day: d, date: fromDay(d), models: [] };
    days.push(row);
    byDay.set(d, row);
  }
  let undated = 0;
  for (const m of inWindow(models, from, to)) {
    if (m.precision !== 'day') {
      undated++;
      continue;
    }
    byDay.get(m.day).models.push(m);
  }
  return { days, undated };
}

/**
 * Time taken by the first `n` releases (first -> nth) versus the latest `n`
 * (nth-from-last -> asOf). Spans in days; null when there are too few models.
 */
export function firstVsLatest(models, n, asOf = AS_OF) {
  if (models.length < n * 2) return null;
  return {
    n,
    firstDays: models[n - 1].day - models[0].day,
    latestDays: toDay(asOf) - models[models.length - n].day,
  };
}

/** Count of models per region. */
export function regionCounts(models) {
  const c = { USA: 0, China: 0, Rest: 0 };
  for (const m of models) c[m.region]++;
  return c;
}

/**
 * Human interval: "2.1 years", "5 months", "12 days", "9 hours".
 * Uses the largest unit that keeps the number readable.
 */
export function formatInterval(days) {
  if (!Number.isFinite(days)) return 'no releases';
  const plural = (v, unit) => `${v} ${unit}${v === 1 ? '' : 's'}`;
  const round = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  if (days >= 365) return plural(round(days / 365.25), 'year');
  if (days >= 60) return plural(round(days / 30.44), 'month');
  if (days >= 14) return plural(round(days / 7), 'week');
  if (days >= 1) return plural(round(days), 'day');
  const hours = days * 24;
  if (hours >= 1) return plural(round(hours), 'hour');
  return plural(Math.max(1, Math.round(hours * 60)), 'minute');
}

/** Human span for "took X": years, months or whole days. */
export function formatSpan(days) {
  if (days >= 365) {
    const y = days / 365.25;
    return `${y >= 10 ? Math.round(y) : Math.round(y * 10) / 10} years`;
  }
  if (days >= 60) return `${Math.round(days / 30.44)} months`;
  const d = Math.max(1, Math.round(days));
  return `${d} day${d === 1 ? '' : 's'}`;
}

/** 1234 -> "1,234" */
export function formatCount(n) {
  return n.toLocaleString('en-US');
}

/**
 * Case-insensitive filter over name/org/note/params. Pure; the UI debounces.
 * @param {ReturnType<typeof prepare>} models
 * @param {{query?: string, region?: string, group?: string, openOnly?: boolean, fromDay?: number|null, toDay?: number|null}} f
 */
export function filterModels(models, f) {
  const q = (f.query || '').trim().toLowerCase();
  return models.filter((m) => {
    if (f.region && f.region !== 'all' && m.region !== f.region) return false;
    if (f.group && f.group !== 'all' && m.group !== f.group) return false;
    if (f.openOnly && !m.open) return false;
    if (f.fromDay != null && m.day < f.fromDay) return false;
    if (f.toDay != null && m.day > f.toDay) return false;
    if (q && !`${m.name} ${m.org} ${m.note} ${m.params}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
