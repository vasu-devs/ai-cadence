# Cadence

A curated, sourced timeline of 2,872 AI model releases and historic milestones, 1943 to September 2026. The recent entries are much denser than the early ones. This reflects both faster releases and broader documentation; the catalog is not an exhaustive census.

## Run it

```bash
npm install
npm run dev        # local dev server
npm run build      # production build into dist/
npm run preview    # serve dist/ on :4173
npm test           # unit tests (node:test, no extra deps)
```

## Structure

```
index.html              page skeleton; text is filled from data at runtime
public/boot.js          pre-paint theme + social-card mode (kept external for a strict CSP)
public/models.json      the downloadable dataset
src/data/models.json    the bundled dataset (same records, compact)
src/lib/constants.js    every anchor date, region and modality mapping lives here
src/lib/stats.js        pure statistics: windows, yearly gaps, monthly counts, daily grid, filters
src/lib/dom.js          DOM helpers (textContent only) and date formatting
src/ui/strip.js         canvas "barcode" timeline: zoom tween, hover, brush
src/ui/story.js         pinned zoom story driven by IntersectionObserver
src/ui/charts.js        SVG gap line (log scale) and monthly columns
src/ui/calendar.js      day-by-day grid for the last three months (keyboard navigable)
src/ui/index-view.js    searchable, filterable index of cataloged models
src/styles/tokens.css   design tokens (light and dark)
scripts/build-data.mjs  research output -> shipped dataset (fails loudly on bad input)
scripts/og.py           renders public/og.png from the live page (?og mode)
scripts/shoot.py        screenshot QA, both themes
```

## Data

Each record: `name, org, country, date, precision, category, open_weights, params, note, source`.

- `date` is the first public release or announcement, whichever came first.
- `precision` is `day`, `month` or `year`. Month and year records are shown without a day and are excluded from the day-by-day calendar so they cannot fake a spike on the 1st.
- `AS_OF` (in `constants.js` and `build-data.mjs`) anchors every "today" calculation, so the numbers never drift with the viewer's clock.

The curated input snapshot is `data/research-2026-09-30.json`. To reproduce the shipped files, run `node scripts/build-data.mjs data/research-2026-09-30.json`. For a later refresh, update that snapshot, bump `AS_OF` and `RECENT_FROM`, rebuild, then regenerate the social card with `python scripts/og.py`. The catalog is selective and its per-entry sources vary in quality; release counts reflect both industry activity and research coverage.

## Testing

`npm test` covers the statistics layer (`src/lib/stats.js`, region and modality mapping): windowing, yearly intervals with a truncated final year, month filling, the day grid's precision handling, first-vs-latest spans, formatting and every filter combination. UI is checked by screenshot (`scripts/shoot.py`) in light and dark, desktop and mobile.

## Caching

- `/assets/*` is content-hashed by Vite and served `immutable` for a year.
- `/models.json` revalidates hourly, so a data refresh shows up without a cache purge.
- HTML is not cached long, so a redeploy is live immediately.

## Performance

The timeline draws thousands of marks on a canvas, with window lookups by binary search (O(log n) plus the visible slice). The index filters in O(n) per keystroke (debounced), and year groups use `content-visibility: auto`.

## Licence

[MIT](LICENSE).
