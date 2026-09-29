// The searchable index of every model. One filter row scopes the strip and the list.

import { h, debounce, formatShortDate, formatDate } from '../lib/dom.js';
import { filterModels, formatCount, toDay, fromDay } from '../lib/stats.js';
import { CATEGORY_LABELS, MODALITY_GROUPS, RANGE_PRESETS, REGION_IDS, REGION_LABELS } from '../lib/constants.js';

export class IndexView {
  /**
   * @param {{models:any[], strip:import('./strip.js').Strip, listEl:HTMLElement, form:HTMLFormElement,
   *          resultsEl:HTMLElement, resetBtn:HTMLButtonElement, recentFromDay:number, endDay:number}} o
   */
  constructor(o) {
    Object.assign(this, o);
    this.firstDay = this.models[0]?.day ?? 0;
    this.state = { query: '', region: 'all', group: 'all', openOnly: false, range: 'all', fromDay: null, toDay: null };
    this.buildControls();
    this.apply();
  }

  buildControls() {
    const segs = {
      range: [...RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label }))],
      region: [{ id: 'all', label: 'Everywhere' }, ...REGION_IDS.map((id) => ({ id, label: REGION_LABELS[id] }))],
      group: [{ id: 'all', label: 'Everything' }, ...MODALITY_GROUPS.map((g) => ({ id: g.id, label: g.label }))],
    };
    this.segButtons = {};
    for (const [key, options] of Object.entries(segs)) {
      const host = this.form.querySelector(`[data-seg="${key}"]`);
      this.segButtons[key] = options.map((opt) =>
        h('button', {
          type: 'button',
          'aria-pressed': String(this.state[key] === opt.id),
          dataset: { value: opt.id },
          text: opt.label,
          onclick: () => this.setSeg(key, opt.id),
        }),
      );
      host.replaceChildren(...this.segButtons[key]);
    }

    const q = this.form.querySelector('input[name="q"]');
    q.addEventListener(
      'input',
      debounce(() => {
        this.state.query = q.value;
        this.apply();
      }, 140),
    );
    const open = this.form.querySelector('input[name="open"]');
    open.addEventListener('change', () => {
      this.state.openOnly = open.checked;
      this.apply();
    });
    this.resetBtn.addEventListener('click', () => this.reset());
  }

  setSeg(key, value) {
    this.state[key] = value;
    if (key === 'range') {
      const preset = RANGE_PRESETS.find((p) => p.id === value);
      this.state.fromDay = preset?.from ? toDay(preset.from) : null;
      this.state.toDay = null;
      this.strip.setBrush(null);
    }
    this.apply();
  }

  /** Custom range from the strip brush. null clears back to the preset. */
  setCustomRange(from, to) {
    if (from == null) return this.setSeg('range', this.state.range === 'custom' ? 'all' : this.state.range);
    this.state.range = 'custom';
    this.state.fromDay = from;
    this.state.toDay = to;
    this.strip.setBrush(from, to);
    this.apply({ keepDomain: true });
  }

  /** Jump here from the calendar with a single day selected. */
  showDay(day) {
    this.state.range = 'recent';
    const preset = RANGE_PRESETS.find((p) => p.id === 'recent');
    this.updateDomain(toDay(preset.from));
    this.setCustomRange(day, day);
    this.listEl.closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  reset() {
    this.state = { query: '', region: 'all', group: 'all', openOnly: false, range: 'all', fromDay: null, toDay: null };
    this.form.querySelector('input[name="q"]').value = '';
    this.form.querySelector('input[name="open"]').checked = false;
    this.strip.setBrush(null);
    this.apply();
  }

  updateDomain(fromDayN) {
    const from = fromDayN ?? this.firstDay;
    const pad = Math.max(1, (this.endDay - from) * 0.004);
    this.strip.setDomain(from - pad, this.endDay + 1 + pad);
  }

  isDirty() {
    const s = this.state;
    return s.query || s.region !== 'all' || s.group !== 'all' || s.openOnly || s.range !== 'all';
  }

  apply({ keepDomain = false } = {}) {
    const s = this.state;
    for (const [key, buttons] of Object.entries(this.segButtons)) {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.value === s[key]));
    }
    const filtered = filterModels(this.models, s);
    this.filtered = filtered;

    if (!keepDomain) {
      const preset = RANGE_PRESETS.find((p) => p.id === s.range);
      this.updateDomain(preset?.from ? toDay(preset.from) : null);
    }
    const everything = filtered.length === this.models.length;
    this.strip.setHighlight(everything ? null : new Set(filtered));

    const rangeText =
      s.range === 'custom'
        ? s.fromDay === s.toDay
          ? ` on ${formatDate(fromDay(s.fromDay))}`
          : ` between ${formatDate(fromDay(s.fromDay))} and ${formatDate(fromDay(s.toDay))}`
        : '';
    this.resultsEl.replaceChildren(
      'Showing ',
      h('strong', { text: formatCount(filtered.length) }),
      ` of ${formatCount(this.models.length)} models${rangeText}`,
    );
    this.resetBtn.hidden = !this.isDirty();
    this.renderList(filtered);
  }

  renderList(list) {
    if (!list.length) {
      this.listEl.replaceChildren(
        h(
          'div',
          { class: 'empty' },
          h('strong', { text: 'No models match these filters.' }),
          'Try a shorter search or a wider date range.',
        ),
      );
      return;
    }
    const byYear = new Map();
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (!byYear.has(m.year)) byYear.set(m.year, []);
      byYear.get(m.year).push(m);
    }
    const frag = document.createDocumentFragment();
    for (const [year, items] of byYear) {
      frag.append(
        h(
          'section',
          { class: 'year-group', 'aria-label': `${year}, ${items.length} models` },
          h('h3', { class: 'year-label' }, String(year), h('small', { text: `${formatCount(items.length)} model${items.length === 1 ? '' : 's'}` })),
          h('ol', { class: 'rows', reversed: true }, items.map((m) => this.row(m))),
        ),
      );
    }
    this.listEl.replaceChildren(frag);
  }

  row(m) {
    const recent = m.day >= this.recentFromDay;
    const name = m.source
      ? h('a', { class: 'row-name', href: m.source, target: '_blank', rel: 'noopener noreferrer', text: m.name })
      : h('span', { class: 'row-name', text: m.name });
    const tags = [CATEGORY_LABELS[m.category] || m.category, m.open ? 'Open weights' : null, m.params ? m.params : null].filter(Boolean);
    return h(
      'li',
      { class: `row${recent ? ' is-recent' : ''}` },
      h('span', { class: 'row-date', text: formatShortDate(m.date, m.precision) }),
      h('div', {}, name, h('span', { class: 'row-meta', text: [m.org, m.country].filter(Boolean).join(', ') })),
      h('div', { class: 'row-note' }, m.note, h('span', { class: 'row-tags' }, tags.map((t) => h('span', { text: t })))),
    );
  }
}
