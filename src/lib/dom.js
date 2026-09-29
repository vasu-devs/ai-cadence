// Tiny DOM helpers. All text goes through textContent, never innerHTML, because
// model names and notes are data we did not author.

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * h('div', { class: 'x', dataset: { a: 1 } }, 'text', childNode)
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  applyAttrs(el, attrs);
  appendAll(el, children);
  return el;
}

/** Same as h() for SVG elements. */
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  applyAttrs(el, attrs);
  appendAll(el, children);
  return el;
}

function applyAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

function appendAll(el, children) {
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Set the text of every [data-bind=key] element. */
export function bindText(key, value) {
  for (const el of document.querySelectorAll(`[data-bind="${key}"]`)) el.textContent = value;
}

/** Replace the children of every [data-bind=key] element. */
export function bindNodes(key, ...nodes) {
  for (const el of document.querySelectorAll(`[data-bind="${key}"]`)) el.replaceChildren(...nodes.flat());
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Debounce for input handlers. */
export function debounce(fn, ms) {
  let t = 0;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "2026-08-05" -> "Aug 5, 2026" (precision-aware). */
export function formatDate(iso, precision = 'day') {
  const [y, m, d] = iso.split('-').map(Number);
  if (precision === 'year') return String(y);
  if (precision === 'month') return `${MONTHS[m - 1]} ${y}`;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "2026-08-05" -> "Aug 5" / "Aug" / "" by precision (used in rows under a year heading). */
export function formatShortDate(iso, precision = 'day') {
  const [, m, d] = iso.split('-').map(Number);
  if (precision === 'year') return '';
  if (precision === 'month') return MONTHS[m - 1];
  return `${MONTHS[m - 1]} ${d}`;
}

/** "2026-08-05" -> "Wed, Aug 5" */
export function formatWeekday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[wd]}, ${MONTHS[m - 1]} ${d}`;
}

export function monthName(m, long = false) {
  return (long ? MONTHS_LONG : MONTHS)[m - 1];
}
