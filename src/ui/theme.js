// Light/dark handling. The OS preference wins until the viewer picks a theme.

const KEY = 'cadence-theme';

export function initTheme(button, onChange) {
  const root = document.documentElement;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const current = () => root.dataset.theme || (mq.matches ? 'dark' : 'light');

  const label = () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    button.textContent = next === 'dark' ? 'Dark' : 'Light';
    button.setAttribute('aria-label', `Switch to ${next} theme`);
    const meta = document.querySelectorAll('meta[name="theme-color"]');
    meta.forEach((m) => m.setAttribute('content', current() === 'dark' ? '#101113' : '#f1f2ee'));
  };

  button.addEventListener('click', () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode: theme still applies for this visit */
    }
    label();
    onChange();
  });

  mq.addEventListener('change', () => {
    label();
    onChange();
  });

  label();
}

/** Resolved colors for canvas drawing (canvas cannot read CSS variables itself). */
export function readPalette() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name) => cs.getPropertyValue(name).trim();
  return {
    ink: v('--ink'),
    ink3: v('--ink-3'),
    accent: v('--accent'),
    ground: v('--ground'),
    hair: v('--hair'),
    tickAlpha: parseFloat(v('--tick-alpha')) || 0.5,
  };
}
