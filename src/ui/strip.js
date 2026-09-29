// The signature element: every release as one vertical line on a time axis.
// Canvas for the marks (thousands of them), DOM for the axis labels.

import { lowerBound, fromDay } from '../lib/stats.js';
import { formatDate, h, reducedMotion } from '../lib/dom.js';
import { timeTicks } from './axis.js';
import { touchInspection } from './touch-tooltip.js';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;

export class Strip {
  /**
   * @param {HTMLElement} root  .strip element containing a canvas and .strip-cursor
   * @param {{axisEl?: HTMLElement|null, tooltip: ReturnType<typeof import('./tooltip.js').createTooltip>,
   *          getPalette: () => any, recentFromDay: number, endDay: number, endLabel?: string,
   *          onBrush?: (from: number|null, to: number|null) => void}} opts
   */
  constructor(root, opts) {
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.cursor = root.querySelector('.strip-cursor');
    this.brushEl = root.querySelector('.strip-brush');
    this.opts = opts;
    this.models = [];
    this.highlight = null;
    this.d0 = 0;
    this.d1 = 1;
    this.reveal = 1;
    this.brush = null;
    this.anim = 0;
    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    this.palette = opts.getPalette();

    new ResizeObserver(() => this.resize()).observe(root);
    this.bindPointer();
  }

  setModels(models) {
    this.models = models;
    this.draw();
  }

  /** Emphasise a subset (Set of model objects); others fade. null clears. */
  setHighlight(set) {
    this.highlight = set;
    this.draw();
  }

  setDomain(d0, d1) {
    cancelAnimationFrame(this.anim);
    this.d0 = d0;
    this.d1 = d1;
    this.draw();
  }

  /** Tween the window. Interpolates the span on a log scale so zooms feel even. */
  animateDomain(d0, d1, ms = 1100) {
    cancelAnimationFrame(this.anim);
    if (reducedMotion() || !this.width) return this.setDomain(d0, d1);
    const s0 = Math.log(this.d1 - this.d0);
    const s1 = Math.log(d1 - d0);
    const e0 = this.d1;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const k = easeInOut(t);
      const span = Math.exp(s0 + (s1 - s0) * k);
      const end = e0 + (d1 - e0) * k;
      this.d0 = end - span;
      this.d1 = end;
      this.draw();
      if (t < 1) this.anim = requestAnimationFrame(tick);
      else {
        this.d0 = d0;
        this.d1 = d1;
        this.draw();
      }
    };
    this.anim = requestAnimationFrame(tick);
  }

  /** Left-to-right draw-in, once, on first view. */
  playReveal(ms = 1800) {
    if (reducedMotion()) return;
    this.reveal = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      this.reveal = easeOut(t);
      this.draw();
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  setBrush(from, to) {
    this.brush = from == null ? null : [from, to];
    this.drawBrush();
  }

  refreshPalette() {
    this.palette = this.opts.getPalette();
    this.draw();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.draw();
  }

  x(day) {
    return ((day - this.d0) / (this.d1 - this.d0)) * this.width;
  }

  dayAt(x) {
    return this.d0 + (x / this.width) * (this.d1 - this.d0);
  }

  draw() {
    const { ctx, dpr, width, height } = this;
    if (!width) return;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);

    const pxPerDay = width / (this.d1 - this.d0);
    const lo = lowerBound(this.models, Math.floor(this.d0) - 1);
    const hi = lowerBound(this.models, Math.ceil(this.d1) + 1);
    const revealX = this.reveal * W;
    const { ink, accent, tickAlpha } = this.palette;
    const recentFrom = this.opts.recentFromDay;

    // When zoomed in far enough, same-day releases fan out inside their day slot
    // so the count stays visible instead of collapsing into one line.
    const fan = pxPerDay >= 5;
    const tickW = Math.max(1, Math.round((fan ? Math.min(3, pxPerDay / 6) : 1) * dpr));

    const layers = [
      { color: ink, alpha: tickAlpha, pick: (m) => m.day < recentFrom },
      { color: accent, alpha: 1, pick: (m) => m.day >= recentFrom },
    ];

    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      let i = lo;
      while (i < hi) {
        // group same-day models
        let j = i;
        while (j < hi && this.models[j].day === this.models[i].day) j++;
        const day = this.models[i].day;
        const count = j - i;
        const cx = (this.x(day + (fan ? 0.5 : 0))) * dpr;
        const slot = pxPerDay * 0.72 * dpr;
        const gap = fan ? Math.min(slot / Math.max(1, count), 5 * dpr) : 0;
        for (let k = i; k < j; k++) {
          const m = this.models[k];
          if (!layer.pick(m)) continue;
          const px = Math.round(cx + (k - i - (count - 1) / 2) * gap - tickW / 2);
          if (px > revealX || px < -tickW || px > W) continue;
          const faded = this.highlight && !this.highlight.has(m);
          ctx.globalAlpha = faded ? layer.alpha * 0.16 : layer.alpha;
          ctx.fillRect(px, 0, tickW, H);
        }
        i = j;
      }
    }
    ctx.globalAlpha = 1;
    this.drawAxis();
    this.drawBrush();
  }

  drawAxis() {
    const el = this.opts.axisEl;
    if (!el || !this.width) return;
    const endLabelDay = this.opts.endDay;
    const endX = this.x(endLabelDay + 0.5);
    const ticks = timeTicks(this.d0, this.d1, this.width).filter((t) => {
      const x = this.x(t.day);
      return x > 24 && x < endX - 92;
    });
    const nodes = ticks.map((t) => h('span', { style: `left:${this.x(t.day).toFixed(1)}px`, text: t.label }));
    if (this.opts.endLabel !== '') {
      nodes.push(
        h('span', {
          class: 'is-edge-end',
          style: `left:${Math.min(this.width, endX + 1).toFixed(1)}px`,
          text: this.opts.endLabel || formatDate(fromDay(endLabelDay)),
        }),
      );
    }
    el.replaceChildren(...nodes);
  }

  drawBrush() {
    if (!this.brushEl) return;
    if (!this.brush || !this.width) {
      this.brushEl.style.display = 'none';
      return;
    }
    const a = Math.max(0, this.x(this.brush[0]));
    const b = Math.min(this.width, this.x(this.brush[1] + 1));
    this.brushEl.style.display = 'block';
    this.brushEl.style.left = `${a}px`;
    this.brushEl.style.width = `${Math.max(2, b - a)}px`;
  }

  /** Models within a few pixels of x, closest first. */
  near(x, radiusPx = 6) {
    const day = this.dayAt(x);
    const r = radiusPx / (this.width / (this.d1 - this.d0));
    const lo = lowerBound(this.models, Math.floor(day - r));
    const hi = lowerBound(this.models, Math.ceil(day + r) + 1);
    const hits = this.models.slice(lo, hi);
    const pool = this.highlight ? hits.filter((m) => this.highlight.has(m)) : hits;
    return pool.sort((a, b) => Math.abs(a.day - day) - Math.abs(b.day - day));
  }

  bindPointer() {
    const { canvas, root } = this;
    const tooltip = this.opts.tooltip;
    let dragFrom = null;

    const localX = (e) => {
      const r = canvas.getBoundingClientRect();
      return Math.max(0, Math.min(r.width, e.clientX - r.left));
    };

    const onMove = (e) => {
      const x = localX(e);
      this.cursor.style.transform = `translateX(${x}px)`;
      root.classList.add('is-hovering');

      if (dragFrom != null && this.opts.onBrush) {
        const a = Math.min(dragFrom, x);
        const b = Math.max(dragFrom, x);
        this.brush = [Math.floor(this.dayAt(a)), Math.floor(this.dayAt(b))];
        this.drawBrush();
        tooltip.hide();
        return;
      }

      const hits = this.near(x);
      if (!hits.length) {
        tooltip.hide();
        return;
      }
      const recentFrom = this.opts.recentFromDay;
      const shown = hits.slice(0, 6);
      const sameDay = shown.every((m) => m.day === shown[0].day);
      tooltip.show(e.clientX, e.clientY, (el) => {
        el.append(
          h('div', { class: 'tt-head', text: sameDay ? formatDate(shown[0].date, shown[0].precision) : 'Nearby releases' }),
          ...shown.map((m) =>
            h(
              'div',
              { class: `tt-row${m.day >= recentFrom ? ' is-recent' : ''}` },
              h('span', {}, h('b', { text: m.name }), ' ', h('em', { text: sameDay ? m.org : `${m.org}, ${formatDate(m.date, m.precision)}` })),
            ),
          ),
          hits.length > shown.length ? h('div', { class: 'tt-more', text: `${hits.length - shown.length} more here` }) : null,
        );
      });
    };
    canvas.addEventListener('pointermove', onMove);
    const touch = touchInspection(canvas, onMove, () => {
      root.classList.remove('is-hovering');
      tooltip.hide();
    });
    canvas.addEventListener('pointerleave', () => {
      if (touch.isPinned()) return;
      root.classList.remove('is-hovering');
      tooltip.hide();
    });

    if (this.opts.onBrush) {
      canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return; // keep vertical scrolling on touch
        dragFrom = localX(e);
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointerup', (e) => {
        if (dragFrom == null) return;
        const x = localX(e);
        const moved = Math.abs(x - dragFrom) > 6;
        dragFrom = null;
        if (moved && this.brush) this.opts.onBrush(this.brush[0], this.brush[1]);
      });
      canvas.addEventListener('dblclick', () => {
        this.brush = null;
        this.drawBrush();
        this.opts.onBrush(null, null);
      });
    }
  }
}
