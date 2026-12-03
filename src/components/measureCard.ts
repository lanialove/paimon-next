// Supply the actual border box to the shared CSS corner scale, batched per frame
// to avoid synchronous style writes inside ResizeObserver callbacks.
let observer: ResizeObserver | undefined;
let frame = 0;
const pending = new Map<HTMLElement, number>();
const written = new WeakMap<HTMLElement, number>();

function flush() {
  frame = 0;
  if (pending.size === 0) return;
  const batch = Array.from(pending);
  pending.clear();
  for (const [node, side] of batch) {
    if (!node.isConnected || written.get(node) === side) continue;
    written.set(node, side);
    node.style.setProperty('--card-short-side', `${side}px`);
  }
}

function scheduleFlush() {
  if (frame !== 0) return;
  frame = requestAnimationFrame(flush);
}

export function measureCard(node: HTMLElement | null) {
  if (!node || typeof ResizeObserver === 'undefined') return;
  observer ??= new ResizeObserver(entries => {
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0];
      const inlineSize = box ? box.inlineSize : entry.contentRect.width;
      const blockSize = box ? box.blockSize : entry.contentRect.height;
      const side = Math.round(Math.min(inlineSize, blockSize));
      const target = entry.target as HTMLElement;
      if (written.get(target) === side && !pending.has(target)) continue;
      pending.set(target, side);
    }
    if (pending.size > 0) scheduleFlush();
  });
  observer.observe(node, { box: 'border-box' });
  return () => {
    pending.delete(node);
    observer?.unobserve(node);
  };
}
