// One shared tooltip for every chart. Positioned with transforms only.

export function createTooltip(el) {
  let visible = false;

  function place(x, y) {
    const pad = 16;
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    let left = x + pad;
    let top = y + pad;
    if (left + w > window.innerWidth - 8) left = x - w - pad;
    if (top + hgt > window.innerHeight - 8) top = y - hgt - pad;
    el.style.transform = `translate3d(${Math.round(Math.max(8, left))}px, ${Math.round(Math.max(8, top))}px, 0)`;
  }

  return {
    /** @param {number} x client x  @param {number} y client y  @param {(el: HTMLElement) => void} build */
    show(x, y, build) {
      el.replaceChildren();
      build(el);
      if (!visible) {
        el.classList.add('is-visible');
        visible = true;
      }
      place(x, y);
    },
    hide() {
      if (!visible) return;
      el.classList.remove('is-visible');
      visible = false;
    },
  };
}
