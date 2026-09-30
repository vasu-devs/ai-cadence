import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare } from '../src/lib/stats.js';
import { frontierEvents, frontierByYear, FRONTIER_LANES, FRONTIER_MODELS } from '../src/lib/frontier.js';

const models = prepare(JSON.parse(readFileSync(new URL('../src/data/models.json', import.meta.url), 'utf8')));

test('every curated frontier name exists in the shipped dataset', () => {
  const { missing } = frontierEvents(models);
  assert.deepEqual(missing, []);
});

test('every lane has models and no name is listed twice', () => {
  const all = FRONTIER_LANES.flatMap((l) => FRONTIER_MODELS[l.id]);
  assert.equal(new Set(all).size, all.length);
  for (const l of FRONTIER_LANES) assert.ok(FRONTIER_MODELS[l.id].length > 0, l.id);
});

test('events are sorted and gaps are measured to the previous launch', () => {
  const { events } = frontierEvents(models);
  assert.equal(events[0].gap, null);
  for (let i = 1; i < events.length; i++) {
    assert.ok(events[i].day >= events[i - 1].day);
    assert.equal(events[i].gap, events[i].day - events[i - 1].day);
  }
});

test('frontierByYear counts launches and truncates the current year', () => {
  const events = [
    { year: 2025, day: 1 },
    { year: 2026, day: 2 },
    { year: 2026, day: 3 },
  ];
  const rows = frontierByYear(events, 2024, '2026-01-10');
  assert.deepEqual(rows.map((r) => [r.year, r.count]), [[2024, 0], [2025, 1], [2026, 2]]);
  assert.equal(rows[2].days, 10);
  assert.equal(rows[2].interval, 5);
  assert.equal(rows[0].interval, Infinity);
});
