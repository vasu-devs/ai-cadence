// Central configuration for the Cadence site. Every date the site reasons about
// is anchored here so stats, copy and charts can never disagree.

/** The dataset's "as of" date (YYYY-MM-DD). All "today" math uses this, not the viewer's clock. */
export const AS_OF = '2026-09-30';

/** The window the site calls "the last three months". Calendar and strip emphasis share it. */
export const RECENT_FROM = '2026-07-01';

export const MS_PER_DAY = 86_400_000;

/** Countries are folded into three regions. Three is the categorical ceiling we allow. */
export const REGION_IDS = ['USA', 'China', 'Rest'];
export const REGION_LABELS = {
  USA: 'United States',
  China: 'China',
  Rest: 'Rest of world',
};

const COUNTRY_ALIASES = {
  usa: 'USA',
  us: 'USA',
  'u.s.': 'USA',
  'united states': 'USA',
  'united states of america': 'USA',
  america: 'USA',
  china: 'China',
  prc: 'China',
  'hong kong': 'China',
};

/** @param {string} country */
export function regionOf(country) {
  const key = String(country || '').trim().toLowerCase();
  return COUNTRY_ALIASES[key] || 'Rest';
}

/** Research categories are grouped into five modality filters. */
export const MODALITY_GROUPS = [
  { id: 'language', label: 'Language', cats: ['language', 'reasoning', 'multimodal', 'code', 'agent'] },
  { id: 'image', label: 'Image', cats: ['image'] },
  { id: 'video', label: 'Video', cats: ['video'] },
  { id: 'audio', label: 'Audio', cats: ['audio'] },
  { id: 'other', label: 'Science and more', cats: ['science', 'games', 'vision', 'robotics', 'historic'] },
];

const CATEGORY_TO_GROUP = Object.fromEntries(
  MODALITY_GROUPS.flatMap((g) => g.cats.map((c) => [c, g.id])),
);

/** @param {string} category */
export function groupOf(category) {
  return CATEGORY_TO_GROUP[category] || 'language';
}

export const CATEGORY_LABELS = {
  language: 'Language',
  reasoning: 'Reasoning',
  multimodal: 'Multimodal',
  code: 'Code',
  agent: 'Agent',
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  science: 'Science',
  games: 'Games',
  vision: 'Vision',
  robotics: 'Robotics',
  historic: 'Landmark',
};

/** Zoom-story windows, oldest first. Each ends at AS_OF. */
export const STORY_WINDOWS = [
  { id: 'all', from: '1943-01-01', title: 'Selected AI model releases since 1943.' },
  { id: 'alexnet', from: '2012-09-30', title: 'Since AlexNet, September 2012.' },
  { id: 'chatgpt', from: '2022-11-30', title: 'Since ChatGPT, November 2022.' },
  { id: 'recent', from: RECENT_FROM, title: 'July, August and September 2026.' },
];

/** Date-range presets for the index. `from: null` means all time. */
export const RANGE_PRESETS = [
  { id: 'all', label: 'All time', from: null },
  { id: 'alexnet', label: 'Since 2012', from: '2012-01-01' },
  { id: 'chatgpt', label: 'Since ChatGPT', from: '2022-11-30' },
  { id: 'recent', label: 'Last 3 months', from: RECENT_FROM },
];

/** Monthly chart starts here; earlier months are too sparse to read as columns. */
export const MONTHLY_FROM = '2018-01';
/** Region small multiples start here. */
export const REGIONS_FROM = '2018-01-01';
