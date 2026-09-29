// The pinned zoom story: one strip, four windows, each ending today.
// Steps are detected with IntersectionObserver (no scroll listeners).

import { reducedMotion } from '../lib/dom.js';

/**
 * @param {HTMLElement} section
 * @param {import('./strip.js').Strip} strip
 * @param {{from:number, to:number, render:(copyEl:HTMLElement, figEl:HTMLElement)=>void}[]} steps
 */
export function initStory(section, strip, steps) {
  const copy = section.querySelector('[data-story-copy]');
  const fig = section.querySelector('[data-story-figure]');
  const bars = [...section.querySelectorAll('.story-progress i')];
  const markers = [...section.querySelectorAll('[data-step]')];
  let current = -1;
  let swapTimer = 0;

  // Markers split the scroll length evenly; the first starts at the section top.
  const place = () => {
    const vh = window.innerHeight;
    const run = section.offsetHeight - vh;
    markers.forEach((mk, i) => {
      mk.style.top = `${(run / steps.length) * i}px`;
      mk.style.height = `${run / steps.length + (i === steps.length - 1 ? vh : 0)}px`;
    });
  };
  place();
  window.addEventListener('resize', place);

  const go = (i, { animate = true } = {}) => {
    if (i === current) return;
    current = i;
    bars.forEach((b, k) => {
      b.classList.toggle('is-on', k <= i);
      b.classList.toggle('is-current', k === i);
    });
    const step = steps[i];
    const pad = Math.max(1, (step.to - step.from) * 0.004);
    if (animate) strip.animateDomain(step.from - pad, step.to + pad, 1200);
    else strip.setDomain(step.from - pad, step.to + pad);

    clearTimeout(swapTimer);
    if (!animate || reducedMotion()) {
      step.render(copy, fig);
      return;
    }
    copy.classList.add('is-leaving');
    fig.classList.add('is-leaving');
    swapTimer = setTimeout(() => {
      step.render(copy, fig);
      copy.classList.remove('is-leaving');
      fig.classList.remove('is-leaving');
    }, 260);
  };

  go(0, { animate: false });

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) go(Number(e.target.dataset.step));
      }
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  markers.forEach((m) => io.observe(m));
}
