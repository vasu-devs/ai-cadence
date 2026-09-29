// Turn the research output into the shipped dataset.
//   node scripts/build-data.mjs <research.json>
// Input: { models: [...] } or a bare array, in the research schema.
// Output: src/data/models.json (bundled) and public/models.json (downloadable).
// Fails loudly on malformed input rather than shipping a partial list.

import { readFileSync, writeFileSync } from 'node:fs';

const AS_OF = '2026-09-30';
const CATEGORIES = new Set(['language', 'reasoning', 'multimodal', 'code', 'image', 'video', 'audio', 'science', 'games', 'vision', 'robotics', 'agent', 'historic']);

const input = process.argv[2];
if (!input) {
  console.error('E_DATA_ARGS usage: node scripts/build-data.mjs <research.json>');
  process.exit(1);
}

let parsed;
try {
  parsed = JSON.parse(readFileSync(input, 'utf8'));
} catch (err) {
  console.error(`E_DATA_READ could not read ${input}: ${err.message}`);
  process.exit(1);
}
const rows = Array.isArray(parsed) ? parsed : parsed.models;
if (!Array.isArray(rows) || rows.length < 100) {
  console.error(`E_DATA_SHAPE expected an array of at least 100 models, got ${Array.isArray(rows) ? rows.length : typeof rows}`);
  process.exit(1);
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').replace(/[—–]/g, '-').trim();
const seen = new Set();
const out = [];
const dropped = { date: 0, future: 0, dup: 0, name: 0 };

for (const r of rows) {
  const name = clean(r.name);
  if (!name) { dropped.name++; continue; }
  let date = clean(r.date);
  if (/^\d{4}-\d{2}$/.test(date)) date += '-01';
  if (/^\d{4}$/.test(date)) date += '-01-01';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { dropped.date++; continue; }
  if (date > AS_OF) { dropped.future++; continue; }
  const key = `${name.toLowerCase()}|${date}`;
  if (seen.has(key)) { dropped.dup++; continue; }
  seen.add(key);
  const source = clean(r.source);
  out.push({
    name,
    org: clean(r.org),
    country: clean(r.country),
    date,
    precision: ['day', 'month', 'year'].includes(r.precision) ? r.precision : 'day',
    category: CATEGORIES.has(r.category) ? r.category : 'language',
    open_weights: Boolean(r.open_weights),
    params: clean(r.params),
    note: clean(r.note),
    source: /^https?:\/\//.test(source) ? source : '',
  });
}

out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name)));

const json = JSON.stringify(out);
writeFileSync(new URL('../src/data/models.json', import.meta.url), json);
writeFileSync(
  new URL('../public/models.json', import.meta.url),
  JSON.stringify({ as_of: AS_OF, count: out.length, fields: Object.keys(out[0]), models: out }, null, 1),
);
console.log(`wrote ${out.length} models (dropped ${JSON.stringify(dropped)})`);
