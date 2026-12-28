// Match the original HTML's deterministic easing rather than browser-dependent smooth scrolling.
export const scrollAnimations = new WeakMap<HTMLElement, () => void>();
export function scrollPaneTo(pane: HTMLElement | null, top: number) {
  if (!pane) return;
  scrollAnimations.get(pane)?.();
  const end = Math.max(0, Math.min(top, pane.scrollHeight - pane.clientHeight)),
    start = pane.scrollTop,
    distance = end - start;
  if (Math.abs(distance) < 0.5 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    pane.scrollTop = end;
    return;
  }
  const duration = Math.max(320, Math.min(700, 250 + Math.sqrt(Math.abs(distance)) * 10));
  const interruptions = ["wheel", "touchstart", "pointerdown", "keydown"],
    previous = pane.style.scrollBehavior;
  pane.style.scrollBehavior = "auto";
  let frame = 0,
    started: number | null = null,
    stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    pane.style.scrollBehavior = previous;
    for (const event of interruptions) pane.removeEventListener(event, stop);
    if (scrollAnimations.get(pane) === stop) scrollAnimations.delete(pane);
  };
  const step = (now: number) => {
    if (stopped || !pane.isConnected) {
      stop();
      return;
    }
    if (started === null) started = now;
    const t = Math.min(1, (now - started) / duration),
      eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    pane.scrollTop = start + distance * eased;
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  scrollAnimations.set(pane, stop);
  for (const event of interruptions) pane.addEventListener(event, stop, { passive: true });
  frame = requestAnimationFrame(step);
}
