import { afterEach, describe, expect, it, vi } from 'vitest';

describe('measureCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('batches style writes in requestAnimationFrame and skips unchanged rounded values', async () => {
    let observerCallback!: (entries: ResizeObserverEntry[]) => void;
    const observe = vi.fn();
    const unobserve = vi.fn();
    let rafCallback: FrameRequestCallback | undefined;

    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: (entries: ResizeObserverEntry[]) => void) {
        observerCallback = callback;
      }
      observe = observe;
      unobserve = unobserve;
    });
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => {
      rafCallback = cb;
      return 1;
    }));

    const { measureCard } = await import('./measureCard');
    const setProperty = vi.fn();
    const node = { isConnected: true, style: { setProperty } } as unknown as HTMLElement;

    const cleanup = measureCard(node);
    expect(observe).toHaveBeenCalledWith(node, { box: 'border-box' });

    observerCallback([
      { target: node, borderBoxSize: [{ inlineSize: 320.2, blockSize: 240.4 }] } as unknown as ResizeObserverEntry,
      { target: node, borderBoxSize: [{ inlineSize: 320.1, blockSize: 240.2 }] } as unknown as ResizeObserverEntry,
    ]);

    expect(setProperty).not.toHaveBeenCalled();
    expect(rafCallback).toBeTypeOf('function');

    rafCallback!(16);
    expect(setProperty).toHaveBeenCalledTimes(1);
    expect(setProperty).toHaveBeenCalledWith('--card-short-side', '240px');

    observerCallback([
      { target: node, borderBoxSize: [{ inlineSize: 350, blockSize: 240.3 }] } as unknown as ResizeObserverEntry,
    ]);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    observerCallback([
      { target: node, borderBoxSize: [{ inlineSize: 350, blockSize: 260.4 }] } as unknown as ResizeObserverEntry,
    ]);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
    rafCallback!(32);
    expect(setProperty).toHaveBeenCalledTimes(2);
    expect(setProperty).toHaveBeenLastCalledWith('--card-short-side', '260px');

    cleanup?.();
    expect(unobserve).toHaveBeenCalledWith(node);
  });
});
