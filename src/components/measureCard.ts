// Supply the actual border box to the shared CSS corner scale, including after reflow.
let observer: ResizeObserver | undefined;

export function measureCard(node: HTMLElement | null) {
  if (!node) return;
  observer ??= new ResizeObserver(entries => {
    for (const entry of entries) {
      const { inlineSize, blockSize } = entry.borderBoxSize[0];
      (entry.target as HTMLElement).style.setProperty('--card-short-side', `${Math.min(inlineSize, blockSize)}px`);
    }
  });
  observer.observe(node, { box: 'border-box' });
  return () => observer?.unobserve(node);
}
