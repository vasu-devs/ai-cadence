import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toDay,
  fromDay,
  prepare,
  lowerBound,
  inWindow,
  yearly,
  monthly,
  daily,
  firstVsLatest,
  regionCounts,
  formatInterval,
  formatSpan,
  filterModels,
} from '../src/lib/stats.js';
import { regionOf, groupOf } from '../src/lib/constants.js';

const raw = [
  { name: 'B', org: 'Lab', country: 'USA', date: '2024-01-02', precision: 'day', category: 'language', open_weights: true, note: 'second' },
  { name: 'A', org: 'Lab', country: 'China', date: '2024-01-01', precision: 'day', category: 'image', open_weights: false, note: 'first' },
  { name: 'C', org: 'Other', country: 'France', date: '2024-03-01', precision: 'month', category: 'science', note: 'march' },
  { name: 'Future', country: 'USA', date: '2030-01-01', category: 'language' },
  { name: 'Bad date', country: 'USA', date: '2024', category: 'language' },
  { name: '', country: 'USA', date: '2024-01-01' },
];

test('toDay and fromDay are inverse', () => {
  for (const d of ['1943-01-01', '2000-02-29', '2026-09-30']) assert.equal(fromDay(toDay(d)), d);
  assert.equal(toDay('1970-01-02'), 1);
});

test('prepare drops malformed and future records, sorts ascending, derives fields', () => {
  const m = prepare(raw, '2026-09-30');
  assert.deepEqual(m.map((x) => x.name), ['A', 'B', 'C']);
  assert.equal(m[0].region, 'China');
  assert.equal(m[1].region, 'USA');
  assert.equal(m[2].region, 'Rest');
  assert.equal(m[0].group, 'image');
  assert.equal(m[2].group, 'other');
  assert.equal(m[1].open, true);
  assert.equal(m[0].source, '');
});

test('prepare rejects non-http sources', () => {
  const [m] = prepare([{ name: 'X', date: '2020-01-01', source: 'javascript:alert(1)' }]);
  assert.equal(m.source, '');
  const [n] = prepare([{ name: 'Y', date: '2020-01-01', source: 'https://example.com' }]);
  assert.equal(n.source, 'https://example.com');
});

test('lowerBound and inWindow slice by day inclusively', () => {
  const m = prepare(raw, '2026-09-30');
  assert.equal(lowerBound(m, toDay('2024-01-02')), 1);
  assert.equal(lowerBound(m, toDay('2025-01-01')), 3);
  assert.deepEqual(inWindow(m, toDay('2024-01-01'), toDay('2024-01-02')).map((x) => x.name), ['A', 'B']);
  assert.equal(inWindow(m, toDay('2025-01-01'), toDay('2025-12-31')).length, 0);
});

test('yearly truncates the final year at asOf', () => {
  const m = prepare(raw, '2024-03-31');
  const [row] = yearly(m, '2024-03-31');
  assert.equal(row.year, 2024);
  assert.equal(row.count, 3);
  assert.equal(row.days, 91); // Jan 1 -> Mar 31 in a leap year
  assert.ok(Math.abs(row.interval - 91 / 3) < 1e-9);
});

test('monthly fills empty months through asOf', () => {
  const rows = monthly(prepare(raw), '2023-12', '2024-03-15');
  assert.deepEqual(rows.map((r) => [r.key, r.count]), [
    ['2023-12', 0],
    ['2024-01', 2],
    ['2024-02', 0],
    ['2024-03', 1],
  ]);
});

test('daily excludes non-day precision and reports it as undated', () => {
  const { days, undated } = daily(prepare(raw), '2024-01-01', '2024-03-01');
  assert.equal(days.length, 61);
  assert.equal(days[0].models.length, 1);
  assert.equal(days[1].models.length, 1);
  assert.equal(days.at(-1).models.length, 0);
  assert.equal(undated, 1);
});

test('firstVsLatest measures the first n and the latest n', () => {
  const m = prepare(
    [
      { name: 'a', date: '2000-01-01' },
      { name: 'b', date: '2010-01-01' },
      { name: 'c', date: '2026-09-20' },
      { name: 'd', date: '2026-09-29' },
    ],
    '2026-09-30',
  );
  const r = firstVsLatest(m, 2, '2026-09-30');
  assert.equal(r.firstDays, toDay('2010-01-01') - toDay('2000-01-01'));
  assert.equal(r.latestDays, 10);
  assert.equal(firstVsLatest(m, 3), null);
});

test('regionCounts and regionOf', () => {
  assert.deepEqual(regionCounts(prepare(raw)), { USA: 1, China: 1, Rest: 1 });
  assert.equal(regionOf('United States'), 'USA');
  assert.equal(regionOf(' china '), 'China');
  assert.equal(regionOf('UAE'), 'Rest');
  assert.equal(regionOf(undefined), 'Rest');
  assert.equal(groupOf('reasoning'), 'language');
  assert.equal(groupOf('nonsense'), 'language');
});

test('formatInterval picks a readable unit', () => {
  assert.equal(formatInterval(730.5), '2 years');
  assert.equal(formatInterval(91), '3 months');
  assert.equal(formatInterval(21), '3 weeks');
  assert.equal(formatInterval(3.25), '3.3 days');
  assert.equal(formatInterval(1), '1 day');
  assert.equal(formatInterval(0.375), '9 hours');
  assert.equal(formatInterval(0.01), '14 minutes');
  assert.equal(formatInterval(Infinity), 'no releases');
});

test('formatSpan', () => {
  assert.equal(formatSpan(365.25 * 67), '67 years');
  assert.equal(formatSpan(365.25 * 2.5), '2.5 years');
  assert.equal(formatSpan(120), '4 months');
  assert.equal(formatSpan(23), '23 days');
  assert.equal(formatSpan(0.2), '1 day');
});

test('filterModels combines every filter', () => {
  const m = prepare(raw);
  assert.equal(filterModels(m, {}).length, 3);
  assert.deepEqual(filterModels(m, { region: 'USA' }).map((x) => x.name), ['B']);
  assert.deepEqual(filterModels(m, { group: 'other' }).map((x) => x.name), ['C']);
  assert.deepEqual(filterModels(m, { openOnly: true }).map((x) => x.name), ['B']);
  assert.deepEqual(filterModels(m, { query: 'MARCH' }).map((x) => x.name), ['C']);
  assert.deepEqual(filterModels(m, { fromDay: toDay('2024-01-02'), toDay: toDay('2024-01-31') }).map((x) => x.name), ['B']);
});
