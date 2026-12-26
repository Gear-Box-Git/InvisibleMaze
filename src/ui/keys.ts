const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/** Arrow keys move between a screen's buttons by where they are, and Esc goes back. Returns a function that stops it. */
export function menuKeys(root: HTMLElement, back?: () => void): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && back) {
      if (!e.repeat) back();
      return;
    }
    const dir = ARROWS[e.code];
    if (!dir) return;
    const from = document.activeElement;
    // Left and right belong to a slider.
    if (from instanceof HTMLInputElement && dir[0]) return;
    e.preventDefault();
    const all = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((el) => el.offsetParent);
    if (!from || !root.contains(from)) return all[0]?.focus();
    const a = from.getBoundingClientRect();
    let best: HTMLElement | undefined;
    let bestCost = Infinity;
    for (const el of all) {
      if (el === from) continue;
      const b = el.getBoundingClientRect();
      const x = b.x + b.width / 2 - a.x - a.width / 2;
      const y = b.y + b.height / 2 - a.y - a.height / 2;
      const ahead = x * dir[0] + y * dir[1];
      // Buttons that overlap sideways count as straight ahead, however wide they are.
      const gap = dir[0] ? Math.max(a.top - b.bottom, b.top - a.bottom, 0) : Math.max(a.left - b.right, b.left - a.right, 0);
      const cost = ahead + gap * 2 + Math.abs(dir[0] ? y : x) * 0.15;
      if (ahead > 4 && cost < bestCost) [best, bestCost] = [el, cost];
    }
    best?.focus();
  };
  addEventListener('keydown', onKey);
  return () => removeEventListener('keydown', onKey);
}
