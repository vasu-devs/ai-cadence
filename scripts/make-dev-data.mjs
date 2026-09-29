// DEV ONLY: writes a synthetic, clearly fake dataset so the UI can be built
// before the researched dataset lands. Never shipped: build-data.mjs overwrites it.
import { writeFileSync } from 'node:fs';

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const cats = ['language', 'language', 'reasoning', 'multimodal', 'code', 'image', 'video', 'audio', 'science', 'vision'];
const countries = ['USA', 'USA', 'USA', 'China', 'China', 'France', 'UK', 'UAE', 'South Korea'];
const out = [];
const start = Date.UTC(1943, 0, 1);
const end = Date.UTC(2026, 8, 30);
for (let i = 0; i < 1100; i++) {
  // Density rises steeply towards the end.
  const t = 1 - Math.pow(rand(), 0.09);
  const ms = end - t * (end - start);
  const date = new Date(ms).toISOString().slice(0, 10);
  out.push({
    name: `Dev Model ${i + 1}`,
    org: `Dev Lab ${1 + (i % 17)}`,
    country: countries[i % countries.length],
    date,
    precision: 'day',
    category: cats[i % cats.length],
    open_weights: i % 3 === 0,
    params: i % 4 === 0 ? `${(i % 70) + 1}B` : '',
    note: 'Synthetic placeholder record for layout work.',
    source: 'https://example.com',
  });
}
writeFileSync(new URL('../src/data/models.json', import.meta.url), JSON.stringify(out));
console.log(`wrote ${out.length} synthetic records`);
