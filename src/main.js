import './styles/site.css';
import raw from './data/models.json';
import { AS_OF, RECENT_FROM, STORY_WINDOWS, MONTHLY_FROM, REGIONS_FROM, REGION_IDS, REGION_LABELS } from './lib/constants.js';
import {
  prepare,
  toDay,
  inWindow,
  spanDays,
  meanInterval,
  yearly,
  monthly,
  daily,
  firstVsLatest,
  regionCounts,
  formatInterval,
  formatSpan,
  formatCount,
} from './lib/stats.js';
import { h, bindText, bindNodes, formatDate, formatWeekday, monthName, reducedMotion } from './lib/dom.js';
import { createTooltip } from './ui/tooltip.js';
import { initTheme, readPalette } from './ui/theme.js';
import { Strip } from './ui/strip.js';
import { initStory } from './ui/story.js';
import { gapChart, monthlyChart } from './ui/charts.js';
import { renderCalendar } from './ui/calendar.js';
import { IndexView } from './ui/index-view.js';
import { frontierChart } from './ui/frontier-chart.js';
import { FRONTIER_LANES, FRONTIER_FROM, frontierEvents, frontierByYear } from './lib/frontier.js';

const models = prepare(raw);
const endDay = toDay(AS_OF);
const recentFromDay = toDay(RECENT_FROM);
const tooltip = createTooltip(document.querySelector('[data-tooltip]'));
const strips = [];
const charts = [];

let palette = readPalette();
const getPalette = () => palette;

const makeStrip = (key, extra = {}) => {
  const strip = new Strip(document.querySelector(`[data-strip="${key}"]`), {
    axisEl: document.querySelector(`[data-axis="${key}"]`),
    tooltip,
    getPalette,
    recentFromDay,
    endDay,
    ...extra,
  });
  strips.push(strip);
  return strip;
};

const recent = inWindow(models, recentFromDay, endDay);
const recentDays = spanDays(recentFromDay, endDay);

/* ---------------- hero ---------------- */

const fvl = firstVsLatest(models, 100);
if (fvl) {
  bindText('hero-then', `The first 100 entries span ${formatSpan(fvl.firstDays)}.`);
  bindText('hero-now', `The latest 100 span ${formatSpan(fvl.latestDays)}.`);
}
bindText('hero-sub', `A curated, sourced record of ${formatCount(models.length)} AI model releases and milestones from 1943 to September 2026.`);
bindText('hero-cta', `Browse ${formatCount(models.length)} entries`);

const hero = makeStrip('hero');
hero.setModels(models);
{
  const first = models[0].day;
  const pad = (endDay - first) * 0.004;
  hero.setDomain(first - pad, endDay + 1 + pad);
  if (!document.documentElement.classList.contains('is-og')) hero.playReveal(2000);
}

/* ---------------- zoom story ---------------- */

const STORY_BODY = {
  all: 'The perceptron, ELIZA, Deep Blue. For most of this history, milestones arrived years apart.',
  alexnet: 'Deep learning starts to work. Labs begin shipping models the way software companies ship versions.',
  chatgpt: 'The race goes public. Every lab ships, then ships again, then ships a smaller, faster version.',
  recent: 'Zoom into the last three months. It still reads as a solid line.',
};

const storyStrip = makeStrip('story');
storyStrip.setModels(models);
initStory(
  document.querySelector('[data-story]'),
  storyStrip,
  STORY_WINDOWS.map((w) => {
    const from = Math.max(toDay(w.from), models[0].day);
    const list = inWindow(models, from, endDay);
    const days = spanDays(from, endDay);
    const interval = meanInterval(list.length, days);
    return {
      from,
      to: endDay + 1,
      render: (copy, fig) => {
        copy.querySelector('[data-bind="story-title"]').textContent = w.title;
        copy.querySelector('[data-bind="story-body"]').textContent = STORY_BODY[w.id];
        fig.querySelector('[data-bind="story-count"]').textContent = formatCount(list.length);
        fig.querySelector('[data-bind="story-rate"]').replaceChildren(
          `releases in ${formatSpan(days)}. One every `,
          h('strong', { text: formatInterval(interval) }),
          '.',
        );
      },
    };
  }),
);

/* ---------------- frontier: SOTA flagships only ---------------- */

{
  const { events, missing } = frontierEvents(models);
  if (missing.length) console.error('E_FRONTIER_MISSING', missing);
  const years = frontierByYear(events, Number(FRONTIER_FROM.slice(0, 4)), AS_OF);
  const early = years.find((y) => y.year === 2020) || years[0];
  const now = years[years.length - 1];
  const recentLaunches = events.filter((e) => e.day >= recentFromDay);
  bindText('frontier-title', `Frontier models: ${early.count === 1 ? 'one a year' : `one every ${formatInterval(early.interval)}`} in ${early.year}. One every ${formatInterval(now.interval)} in ${now.year}.`);
  bindText(
    'frontier-lede',
    `Only the flagships this time, the models that competed for best in the world. ${formatCount(events.length)} launches from nine labs since 2018, and ${formatCount(now.count)} of them landed in ${now.year} alone.`,
  );
  charts.push(
    frontierChart(document.querySelector('[data-chart="frontier"]'), FRONTIER_LANES, events, {
      tooltip,
      fromIso: FRONTIER_FROM,
      endDay,
      recentFromDay,
    }),
  );

  const yearsHost = document.querySelector('[data-frontier-years]');
  yearsHost.style.setProperty('--years', years.length);
  yearsHost.replaceChildren(
    ...years.map((y) =>
      h(
        'div',
        { class: `frontier-year${y.year === now.year ? ' is-current' : ''}` },
        h('b', { text: y.year === now.year ? `${y.year} so far` : String(y.year) }),
        h('strong', { text: formatCount(y.count) }),
        h('span', { text: y.count ? `one every ${formatInterval(y.interval)}` : 'none' }),
      ),
    ),
  );

  bindText(
    'frontier-recent-title',
    `${formatCount(recentLaunches.length)} frontier launches since July 1. One every ${formatInterval(meanInterval(recentLaunches.length, recentDays))}.`,
  );
  document.querySelector('[data-frontier-list]').replaceChildren(
    ...[...recentLaunches].reverse().map((e) => {
      const [, mo, d] = e.date.split('-').map(Number);
      return h(
        'li',
        {},
        h('time', { datetime: e.date, text: `${monthName(mo)} ${d}` }),
        h('div', {}, e.source ? h('a', { href: e.source, target: '_blank', rel: 'noopener noreferrer' }, h('b', { text: e.name })) : h('b', { text: e.name }), h('span', { text: e.org })),
      );
    }),
  );
}

/* ---------------- pace: yearly gap + monthly ---------------- */

const years = yearly(models);
// Plot from the first year after which every year has at least one release.
let startIdx = years.length - 1;
while (startIdx > 0 && years[startIdx - 1].year === years[startIdx].year - 1) startIdx--;
const gapRows = years.slice(startIdx);
const g0 = gapRows[0];
const gN = gapRows[gapRows.length - 1];
bindText('pace-title', `In this catalog, ${g0.year} averaged one entry every ${formatInterval(g0.interval)}. ${gN.year}: every ${formatInterval(gN.interval)}.`);
const recentInterval = meanInterval(recent.length, recentDays);
bindText(
  'pace-lede',
  `Since July 1 the average gap is ${formatInterval(recentInterval)}. This catalog shows a much denser recent record; broader tracking also contributes to the rise.`,
);
charts.push(gapChart(document.querySelector('[data-chart="gap"]'), gapRows, { tooltip, recentYear: Number(AS_OF.slice(0, 4)) }));

const months = monthly(models, MONTHLY_FROM);
const recentKeys = new Set(months.slice(-3).map((r) => r.key));
charts.push(monthlyChart(document.querySelector('[data-chart="monthly"]'), months, { tooltip, recentKeys }));
{
  const lastMonth = months[months.length - 1];
  const beaten = years.filter((y) => y.year < lastMonth.year && y.count <= lastMonth.count).pop();
  bindText('month-value', formatCount(lastMonth.count));
  bindText(
    'month-label',
    `models released in ${monthName(lastMonth.month, true)} ${lastMonth.year}.${beaten ? ` More than in all of ${beaten.year}.` : ''}`,
  );
}

/* ---------------- the quarter, day by day ---------------- */

const index = { current: null };
const cal = daily(models, RECENT_FROM, AS_OF);
renderCalendar(document.querySelector('[data-calendar]'), cal.days, {
  tooltip,
  onPick: (day) => index.current?.showDay(day),
});
{
  const active = cal.days.filter((d) => d.models.length).length;
  const busiest = cal.days.reduce((a, b) => (b.models.length > a.models.length ? b : a), cal.days[0]);
  const fact = (value, label) => h('div', {}, h('dt', { class: 'fact-value', text: value }), h('dd', { class: 'fact-label', text: label }));
  bindNodes(
    'cal-facts',
    fact(formatCount(recent.length), `models released between July 1 and September 30. One every ${formatInterval(recentInterval)}.`),
    fact(`${active} of ${cal.days.length}`, 'days had at least one new model. Click any day to list them.'),
    fact(formatCount(busiest.models.length), `releases on ${formatWeekday(busiest.date)}, the busiest day.`),
  );
}

/* ---------------- regions ---------------- */

{
  const from = toDay(REGIONS_FROM);
  const since = inWindow(models, from, endDay);
  const recentByRegion = regionCounts(recent);
  const share = (n) => Math.round((n / Math.max(1, recent.length)) * 100);
  bindText('regions-title', 'America, China and everyone else.');
  bindText(
    'regions-lede',
    `The same timeline since 2018, split by where each lab is based. Since July 1, ${share(recentByRegion.USA)}% of new models came from American labs and ${share(recentByRegion.China)}% from Chinese labs.`,
  );
  const host = document.querySelector('[data-regions]');
  const rows = REGION_IDS.map((id) => {
    const list = since.filter((m) => m.region === id);
    const strip = h('div', { class: 'strip' }, h('canvas', { role: 'img', 'aria-label': `${REGION_LABELS[id]}: ${list.length} releases since 2018` }), h('div', { class: 'strip-cursor' }));
    const row = h(
      'div',
      { class: 'region-row' },
      h('div', { class: 'region-name' }, REGION_LABELS[id], h('span', { class: 'region-count', text: `${formatCount(list.length)} since 2018` })),
      strip,
      h('div', { class: 'region-recent' }, h('strong', { text: formatCount(recentByRegion[id]) }), 'since July 1'),
    );
    return { row, strip, list };
  });
  const axis = h('div', { class: 'axis', 'aria-hidden': 'true' });
  host.replaceChildren(...rows.map((r) => r.row), h('div', { class: 'regions-axis' }, axis));
  rows.forEach((r, i) => {
    const s = new Strip(r.strip, {
      axisEl: i === rows.length - 1 ? axis : null,
      tooltip,
      getPalette,
      recentFromDay,
      endDay,
    });
    strips.push(s);
    s.setModels(r.list);
    s.setDomain(from, endDay + 1 + (endDay - from) * 0.004);
  });
}

/* ---------------- index ---------------- */

{
  const form = document.querySelector('[data-controls]');
  const indexStrip = makeStrip('index', { onBrush: (a, b) => index.current?.setCustomRange(a, b) });
  indexStrip.setModels(models);
  bindText('index-title', `Explore the catalog. ${formatCount(models.length)} entries.`);
  index.current = new IndexView({
    models,
    strip: indexStrip,
    listEl: document.querySelector('[data-list]'),
    form,
    resultsEl: document.querySelector('[data-bind="results"]'),
    resetBtn: document.querySelector('[data-reset]'),
    recentFromDay,
    endDay,
  });
}

/* ---------------- method + footer ---------------- */

{
  const counts = regionCounts(models);
  const p = (...parts) => h('p', {}, ...parts);
  bindNodes(
    'method',
    p(
      h('strong', { text: 'What counts. ' }),
      'Selected, publicly announced AI models and major versions across language, image, video, audio, science, robotics and other fields, plus historic milestones. Silent API refreshes and minor fine-tunes are generally excluded. Inclusion is editorial, not an exhaustive census.',
    ),
    p(
      h('strong', { text: 'Dates. ' }),
      'Each model is dated to its first public release or announcement, whichever came first. Systems from before the web are dated to the year or month; they show without a day.',
    ),
    p(
      h('strong', { text: 'Sources. ' }),
      'Lab announcements, model cards, papers, Epoch AI, Wikipedia and contemporary coverage informed this catalog. Each entry links to a source. Some links are secondary or broad pages; dates, attribution and inclusion may need correction.',
    ),
    p(
      h('strong', { text: 'Coverage. ' }),
      `${formatCount(models.length)} models: ${formatCount(counts.USA)} from the United States, ${formatCount(counts.China)} from China and ${formatCount(counts.Rest)} from the rest of the world. This is not every model ever released. Counts depend on the selection rules and how thoroughly each period was researched; they should not be read as an industry-wide release rate.`,
    ),
  );
  bindText('footer-asof', `Data as of ${formatDate(AS_OF)}.`);
}

/* ---------------- theme ---------------- */

initTheme(document.querySelector('[data-theme-toggle]'), () => {
  palette = readPalette();
  strips.forEach((s) => s.refreshPalette());
});

if (reducedMotion()) document.documentElement.classList.add('reduced-motion');
