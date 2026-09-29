// Let a tap inspect a chart without blocking normal vertical scrolling.
// The tooltip stays open until the next tap elsewhere or page scroll.
export function touchInspection(surface, onTap, onDismiss) {
  let start = null;
  let pinned = false;

  const dismiss = () => {
    if (!pinned) return;
    pinned = false;
    onDismiss();
  };

  surface.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') start = { x: event.clientX, y: event.clientY };
  });
  surface.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'touch' || !start) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    start = null;
    if (moved > 8) return;
    pinned = true;
    onTap(event);
  });
  surface.addEventListener('pointercancel', () => { start = null; });
  document.addEventListener('pointerdown', (event) => {
    if (pinned && !surface.contains(event.target)) dismiss();
  }, { passive: true });
  window.addEventListener('scroll', dismiss, { passive: true });

  return { isPinned: () => pinned };
}
