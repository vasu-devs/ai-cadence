// The frontier: one entry per flagship launch from each lab that has competed for
// state of the art. Variants (mini, flash, lite), previews of the same model and
// same-day siblings are left out so each dot is one "new best model" moment.
// Names must match the dataset exactly; tests fail if one goes missing.

export const FRONTIER_LANES = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'google', label: 'Google' },
  { id: 'xai', label: 'xAI' },
  { id: 'meta', label: 'Meta' },
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'alibaba', label: 'Alibaba Qwen' },
  { id: 'moonshot', label: 'Moonshot Kimi' },
  { id: 'zhipu', label: 'Zhipu GLM' },
];

export const FRONTIER_FROM = '2018-01-01';

export const FRONTIER_MODELS = {
  openai: [
    'GPT-1', 'GPT-2', 'GPT-3', 'ChatGPT', 'GPT-4', 'GPT-4 Turbo', 'GPT-4o', 'o1-preview', 'o1', 'o3',
    'GPT-4.5', 'GPT-5', 'GPT-5.1', 'GPT-5.2', 'GPT-5.4', 'GPT-5.5', 'GPT-5.6 Sol', 'GPT-6 Astra', 'GPT-6 Sol', 'GPT-6.1 Sol',
  ],
  anthropic: [
    'Claude', 'Claude 2', 'Claude 2.1', 'Claude 3 Opus', 'Claude 3.5 Sonnet', 'Claude 3.5 Sonnet (new)', 'Claude 3.7 Sonnet',
    'Claude Opus 4', 'Claude Opus 4.1', 'Claude Sonnet 4.5', 'Claude Opus 4.5', 'Claude Opus 4.6', 'Claude Mythos Preview',
    'Claude Opus 4.7', 'Claude Opus 4.8', 'Claude Mythos 5', 'Claude Opus 5', 'Claude Mythos 5.1', 'Claude Opus 5.5',
  ],
  google: [
    'BERT', 'T5', 'LaMDA', 'Gopher', 'Chinchilla', 'PaLM', 'PaLM 2', 'Gemini 1.0 Ultra', 'Gemini 1.5 Pro', 'Gemini 2.0 Flash',
    'Gemini 2.0 Pro Experimental', 'Gemini 2.5 Pro', 'Gemini 3 Pro', 'Gemini 3.1 Pro', 'Gemini 3.5 Pro',
  ],
  xai: ['Grok-1', 'Grok-1.5', 'Grok-2', 'Grok 3', 'Grok 4', 'Grok 4.1', 'Grok 4.20', 'Grok 4.3', 'Grok 4.5', 'Grok 4.6', 'Grok 4.7'],
  meta: ['LLaMA', 'Llama 2', 'Llama 3', 'Llama 3.1', 'Llama 4 Maverick', 'Muse Spark', 'Muse Spark 1.1', 'Muse Spark 1.2', 'Muse Spark 1.3'],
  deepseek: ['DeepSeek-V2', 'DeepSeek-V2.5', 'DeepSeek-V3', 'DeepSeek-R1', 'DeepSeek-V3.1', 'DeepSeek-V3.2', 'DeepSeek-V4-Pro'],
  alibaba: ['Qwen2.5-Max', 'Qwen3', 'Qwen3-Max', 'Qwen3.5', 'Qwen3.6-Max-Preview', 'Qwen3.7-Max', 'Qwen3.8-Max'],
  moonshot: ['Kimi K2', 'Kimi K2 Thinking', 'Kimi K2.5', 'Kimi K2.6', 'Kimi K3'],
  zhipu: ['GLM-4.5', 'GLM-4.6', 'GLM-4.7', 'GLM-5', 'GLM-5.1', 'GLM-5.2', 'GLM-5.3'],
};

/**
 * Resolve the curated names against the prepared model list.
 * Returns events sorted by day, each with its lane, plus any names not found.
 * O(n + f) using a name index.
 */
export function frontierEvents(models) {
  const byName = new Map(models.map((m) => [m.name, m]));
  const events = [];
  const missing = [];
  for (const lane of FRONTIER_LANES) {
    for (const name of FRONTIER_MODELS[lane.id]) {
      const m = byName.get(name);
      if (m) events.push({ ...m, lane: lane.id });
      else missing.push(name);
    }
  }
  events.sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));
  // Days since the previous frontier launch from any lab (null for the first).
  events.forEach((e, i) => {
    e.prev = i > 0 ? events[i - 1] : null;
    e.gap = i > 0 ? e.day - events[i - 1].day : null;
  });
  return { events, missing };
}

/**
 * Frontier launches per calendar year, with the mean interval
 * (days in the year, truncated at asOfDay, divided by launches).
 */
export function frontierByYear(events, fromYear, asOfIso) {
  const [ay] = asOfIso.split('-').map(Number);
  const asOf = Date.UTC(...asOfIso.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))));
  const rows = [];
  for (let y = fromYear; y <= ay; y++) {
    const count = events.filter((e) => e.year === y).length;
    const end = y === ay ? asOf : Date.UTC(y, 11, 31);
    const days = Math.round((end - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
    rows.push({ year: y, count, days, interval: count ? days / count : Infinity });
  }
  return rows;
}
