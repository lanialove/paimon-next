import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { InsightEdge, InsightNode } from '../data/types';
import { clusterColorIndex, formatMessages } from './insightsAnalytics';

type Point = { x: number; y: number };
type Camera = Point & { zoom: number };
export type PositionedNode = InsightNode & { px: number; py: number };

export interface InsightGraphHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusCluster: (clusterId: number) => void;
}

const initialCamera: Camera = { x: 0, y: 0, zoom: 1 };
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 5;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function graphPositions(nodes: InsightNode[], width: number, height: number): PositionedNode[] {
  if (!nodes.length) return [];
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padX = Math.min(84, width * 0.12);
  const padTop = Math.min(104, height * 0.15);
  const padBottom = width <= 960 ? Math.min(148, height * 0.21) : Math.min(116, height * 0.18);
  return nodes.map(node => ({
    ...node,
    px: padX + (maxX === minX ? 0.5 : (node.x - minX) / (maxX - minX)) * (width - 2 * padX),
    py: padTop + (maxY === minY ? 0.5 : (node.y - minY) / (maxY - minY)) * (height - padTop - padBottom),
  }));
}

function labelSide(
  node: PositionedNode,
  camera: Camera,
  width: number,
  obstacles?: PositionedNode[],
) {
  const x = node.px * camera.zoom + camera.x;
  const y = node.py * camera.zoom + camera.y;
  const estWidth = node.word.length * 8.8;
  if (x + 10 + estWidth > width - 10) return 'left';
  if (obstacles) {
    const minClearance = (dir: 1 | -1) => {
      let best = Infinity;
      for (const other of obstacles) {
        if (other.word === node.word) continue;
        const ox = other.px * camera.zoom + camera.x;
        const oy = other.py * camera.zoom + camera.y;
        const dx = (ox - x) * dir;
        if (dx > 0 && dx < estWidth + 24 && Math.abs(oy - y) < 12) {
          if (dx < best) best = dx;
        }
      }
      return best;
    };
    const rightHit = minClearance(1);
    if (rightHit < Infinity) {
      const leftFitsEdge = x - 10 - estWidth >= 10;
      const leftHit = minClearance(-1);
      if (leftFitsEdge && leftHit > rightHit) return 'left';
    }
  }
  return 'right';
}

export function visibleLabels(
  nodes: PositionedNode[],
  camera: Camera,
  selected: string | null,
  hovered: string | null,
  width: number,
  prioritized?: Set<string>,
) {
  const occupied: { left: number; right: number; top: number; bottom: number }[] = [];
  const visible = new Set<string>();
  const rank = (word: string) => (
    word === selected ? 3 : word === hovered ? 2 : prioritized?.has(word) ? 1 : 0
  );
  const ordered = [...nodes].sort((a, b) => rank(b.word) - rank(a.word) || b.count - a.count);
  for (const node of ordered) {
    const x = node.px * camera.zoom + camera.x;
    const side = labelSide(node, camera, width);
    const left = side === 'left' ? x - 7 - node.word.length * 7.6 : x + 7;
    const top = node.py * camera.zoom + camera.y - 9;
    const box = { left, top, right: left + node.word.length * 7.6 + 5, bottom: top + 18 };
    if (!occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) {
      occupied.push(box);
      visible.add(node.word);
    }
  }
  return visible;
}

function baseNodeRadius(node: InsightNode): number {
  if (typeof node.radius === 'number' && Number.isFinite(node.radius)) {
    return clamp(4.5 + (node.radius - 6) * 0.52, 4.5, 12.5);
  }
  return clamp(4.5 + Math.sqrt(Math.max(0, node.count) / 95), 4.5, 12.5);
}

function canonicalEdgeKey(a: string, b: string) {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

export interface InsightGraphProps {
  nodes: InsightNode[];
  edges: InsightEdge[];
  selected: string | null;
  hoveredWord: string | null;
  onHoverWord: (word: string | null) => void;
  activeCluster: number | null;
  clusterOrder: Map<number, number>;
  period: string;
  hasDetailsPanel: boolean;
  overviewOpen: boolean;
  onChoose: (word: string) => void;
  onBackgroundClick?: () => void;
  children?: React.ReactNode;
}

export const InsightGraph = forwardRef<InsightGraphHandle, InsightGraphProps>(function InsightGraph(
  {
    nodes,
    edges,
    selected,
    hoveredWord,
    onHoverWord,
    activeCluster,
    clusterOrder,
    period,
    hasDetailsPanel,
    overviewOpen,
    onChoose,
    onBackgroundClick,
    children,
  },
  ref,
) {
  const reduced = useReducedMotion();
  const gridPatternId = useId();
  const container = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ moved: false, word: '' });
  const [size, setSize] = useState({ width: 1000, height: 620 });
  const [measured, setMeasured] = useState(false);
  const [camera, setCameraState] = useState<Camera>(initialCamera);
  const cameraRef = useRef<Camera>(initialCamera);
  const animFrame = useRef<number | null>(null);
  const userMovedRef = useRef(false);
  const lastFocusTargetRef = useRef<string | null>(null);
  const prevPeriodRef = useRef(period);
  const prevSelectedRef = useRef<string | null>(selected);

  const cancelAnimation = useCallback(() => {
    if (animFrame.current !== null) {
      cancelAnimationFrame(animFrame.current);
      animFrame.current = null;
    }
  }, []);

  const setCameraImmediate = useCallback((updater: Camera | ((old: Camera) => Camera)) => {
    cancelAnimation();
    const next = typeof updater === 'function' ? updater(cameraRef.current) : updater;
    cameraRef.current = next;
    setCameraState(next);
  }, [cancelAnimation]);

  const animateCameraTo = useCallback((target: Camera, duration = 360) => {
    cancelAnimation();
    const clamped: Camera = {
      x: target.x,
      y: target.y,
      zoom: clamp(target.zoom, MIN_ZOOM, MAX_ZOOM),
    };
    if (reduced || typeof requestAnimationFrame === 'undefined' || duration <= 0) {
      cameraRef.current = clamped;
      setCameraState(clamped);
      return;
    }
    const startCam = { ...cameraRef.current };
    if (
      Math.abs(startCam.x - clamped.x) < 0.4
      && Math.abs(startCam.y - clamped.y) < 0.4
      && Math.abs(startCam.zoom - clamped.zoom) < 0.002
    ) {
      cameraRef.current = clamped;
      setCameraState(clamped);
      return;
    }
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next: Camera = {
        x: startCam.x + (clamped.x - startCam.x) * eased,
        y: startCam.y + (clamped.y - startCam.y) * eased,
        zoom: startCam.zoom + (clamped.zoom - startCam.zoom) * eased,
      };
      cameraRef.current = next;
      setCameraState(next);
      if (t < 1) {
        animFrame.current = requestAnimationFrame(tick);
      } else {
        animFrame.current = null;
      }
    };
    animFrame.current = requestAnimationFrame(tick);
  }, [cancelAnimation, reduced]);

  useEffect(() => cancelAnimation, [cancelAnimation]);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const nextW = entry.contentRect.width;
      const nextH = entry.contentRect.height;
      if (nextW > 0 && nextH > 0) {
        setSize({ width: nextW, height: nextH });
        setMeasured(true);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const zoomAt = useCallback((factor: number, point: Point, animate = false) => {
    const old = cameraRef.current;
    const zoom = clamp(old.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    const ratio = zoom / old.zoom;
    const target: Camera = {
      zoom,
      x: point.x - (point.x - old.x) * ratio,
      y: point.y - (point.y - old.y) * ratio,
    };
    userMovedRef.current = true;
    if (animate) animateCameraTo(target, 220);
    else setCameraImmediate(target);
  }, [animateCameraTo, setCameraImmediate]);

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      zoomAt(Math.exp(-event.deltaY * 0.0015), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const positions = useMemo(() => graphPositions(nodes, size.width, size.height), [nodes, size]);
  const byWord = useMemo(() => new Map(positions.map(node => [node.word, node])), [positions]);

  const safeBox = useCallback((panelOpen: boolean, withOverview: boolean) => {
    if (size.width > 760) {
      const left = withOverview ? Math.min(size.width * 0.44, 396) : 52;
      const right = panelOpen ? Math.max(left + 260, size.width - 404) : size.width - 48;
      return { left, right, top: 96, bottom: size.height - 96 };
    }
    return {
      left: 24,
      right: size.width - 24,
      top: 76,
      bottom: panelOpen ? Math.max(180, size.height - 404) : size.height - 150,
    };
  }, [size.height, size.width]);

  const idleCameraForLayout = useCallback((withOverview: boolean): Camera => {
    if (!withOverview || size.width <= 760 || !positions.length) return initialCamera;
    const xs = positions.map(n => n.px);
    const ys = positions.map(n => n.py);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const box = safeBox(false, true);
    const availW = Math.max(240, box.right - box.left);
    const availH = Math.max(220, box.bottom - box.top);
    const spanW = Math.max(maxX - minX, 120);
    const spanH = Math.max(maxY - minY, 120);
    const zoom = clamp(Math.min(availW / spanW, availH / spanH) * 0.94, 0.7, 1.05);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    return { zoom, x: cx - midX * zoom, y: cy - midY * zoom };
  }, [positions, safeBox, size.width]);

  useImperativeHandle(ref, () => ({
    zoomIn() {
      zoomAt(1.32, { x: size.width / 2, y: size.height / 2 }, true);
    },
    zoomOut() {
      zoomAt(1 / 1.32, { x: size.width / 2, y: size.height / 2 }, true);
    },
    resetView() {
      userMovedRef.current = false;
      animateCameraTo(idleCameraForLayout(!selected && overviewOpen), 340);
    },
    focusCluster(clusterId: number) {
      const members = positions.filter(node => (node.community ?? 0) === clusterId);
      if (!members.length) return;
      const xs = members.map(m => m.px);
      const ys = members.map(m => m.py);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const box = safeBox(hasDetailsPanel, !hasDetailsPanel && overviewOpen);
      const spanW = Math.max(maxX - minX, 90);
      const spanH = Math.max(maxY - minY, 90);
      const availW = Math.max(180, (box.right - box.left) * 0.84);
      const availH = Math.max(160, (box.bottom - box.top) * 0.82);
      const zoom = clamp(Math.min(availW / spanW, availH / spanH), 0.9, 2.45);
      const cx = (box.left + box.right) / 2;
      const cy = (box.top + box.bottom) / 2;
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      userMovedRef.current = true;
      animateCameraTo({
        zoom,
        x: cx - midX * zoom,
        y: cy - midY * zoom,
      }, 420);
    },
  }), [animateCameraTo, hasDetailsPanel, idleCameraForLayout, overviewOpen, positions, safeBox, selected, size.height, size.width, zoomAt]);

  useEffect(() => {
    if (prevPeriodRef.current !== period) {
      prevPeriodRef.current = period;
      userMovedRef.current = false;
      if (!selected) {
        lastFocusTargetRef.current = null;
        animateCameraTo(idleCameraForLayout(overviewOpen), 360);
      }
    }
  }, [animateCameraTo, idleCameraForLayout, overviewOpen, period, selected]);

  useEffect(() => {
    if (prevSelectedRef.current && !selected) {
      userMovedRef.current = false;
    }
    prevSelectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    if (!measured || selected || activeCluster !== null || userMovedRef.current) return;
    animateCameraTo(idleCameraForLayout(overviewOpen), 340);
  }, [activeCluster, animateCameraTo, idleCameraForLayout, measured, overviewOpen, selected]);

  useEffect(() => {
    if (!selected) {
      lastFocusTargetRef.current = null;
      return;
    }
    const targetNode = byWord.get(selected);
    if (!targetNode || !measured) return;
    const focusKey = `${period}::${selected}`;
    if (lastFocusTargetRef.current === focusKey && userMovedRef.current) return;
    lastFocusTargetRef.current = focusKey;
    userMovedRef.current = false;

    const group = [targetNode];
    for (const edge of edges) {
      if (edge.source === selected) {
        const neighbour = byWord.get(edge.target);
        if (neighbour) group.push(neighbour);
      } else if (edge.target === selected) {
        const neighbour = byWord.get(edge.source);
        if (neighbour) group.push(neighbour);
      }
    }

    const box = safeBox(hasDetailsPanel, false);
    const availW = Math.max(180, (box.right - box.left) * 0.86);
    const availH = Math.max(160, (box.bottom - box.top) * 0.82);
    const xs = group.map(n => n.px);
    const ys = group.map(n => n.py);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    let targetZoom = clamp(cameraRef.current.zoom, 1.3, 2.0);
    let midX = targetNode.px;
    let midY = targetNode.py;
    if (group.length > 1) {
      const spanW = Math.max(maxX - minX, 80);
      const spanH = Math.max(maxY - minY, 80);
      const fitZoom = Math.min(availW / spanW, availH / spanH);
      targetZoom = clamp(fitZoom, size.width > 760 ? 1.0 : 0.88, 2.05);
      // Keep the selected node close to center while preventing far neighbors from clipping off-screen.
      const boxMidX = (minX + maxX) / 2;
      const boxMidY = (minY + maxY) / 2;
      midX = targetNode.px * 0.35 + boxMidX * 0.65;
      midY = targetNode.py * 0.35 + boxMidY * 0.65;
    }

    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    animateCameraTo({
      zoom: targetZoom,
      x: cx - midX * targetZoom,
      y: cy - midY * targetZoom,
    }, 380);
  }, [animateCameraTo, byWord, edges, hasDetailsPanel, measured, period, safeBox, selected, size.width]);

  const selectedNeighbors = useMemo(() => {
    const set = new Set<string>();
    if (!selected) return set;
    for (const edge of edges) {
      if (edge.source === selected) set.add(edge.target);
      else if (edge.target === selected) set.add(edge.source);
    }
    return set;
  }, [edges, selected]);

  const hoverNeighbors = useMemo(() => {
    const set = new Set<string>();
    if (!hoveredWord) return set;
    for (const edge of edges) {
      if (edge.source === hoveredWord) set.add(edge.target);
      else if (edge.target === hoveredWord) set.add(edge.source);
    }
    return set;
  }, [edges, hoveredWord]);

  const prioritizedLabels = useMemo(() => {
    const set = new Set<string>(selectedNeighbors);
    if (!selected && hoveredWord) {
      for (const word of hoverNeighbors) set.add(word);
    }
    return set;
  }, [hoverNeighbors, hoveredWord, selected, selectedNeighbors]);

  const labels = useMemo(
    () => visibleLabels(positions, camera, selected, hoveredWord, size.width, prioritizedLabels),
    [positions, camera, selected, hoveredWord, size.width, prioritizedLabels],
  );

  const activeObstacleNodes = useMemo(() => {
    if (!selected && !hoveredWord && activeCluster === null) return positions;
    return positions.filter(node => {
      if (selected) return node.word === selected || selectedNeighbors.has(node.word);
      if (hoveredWord) return node.word === hoveredWord || hoverNeighbors.has(node.word);
      return (node.community ?? 0) === activeCluster;
    });
  }, [activeCluster, hoverNeighbors, hoveredWord, positions, selected, selectedNeighbors]);

  // Order by selection/cluster only (never hover) so pointer/focus events never reorder DOM nodes mid-interaction.
  const orderedPositions = useMemo(() => {
    const tier = (node: PositionedNode) => {
      if (selected) {
        if (node.word === selected) return 3;
        if (selectedNeighbors.has(node.word)) return 2;
        return 0;
      }
      if (activeCluster !== null) {
        return (node.community ?? 0) === activeCluster ? 2 : 0;
      }
      return 1;
    };
    return [...positions].sort((a, b) => tier(a) - tier(b));
  }, [activeCluster, positions, selected, selectedNeighbors]);

  const maxStrength = useMemo(() => {
    let peak = 0;
    for (const edge of edges) {
      const value = edge.strength ?? edge.score;
      if (value > peak) peak = value;
    }
    return peak || 1;
  }, [edges]);

  const pairEdge = useMemo(() => {
    if (!selected || !hoveredWord || selected === hoveredWord) return null;
    return edges.find(
      edge =>
        (edge.source === selected && edge.target === hoveredWord)
        || (edge.source === hoveredWord && edge.target === selected),
    ) ?? null;
  }, [edges, hoveredWord, selected]);

  function coords(event: React.PointerEvent<SVGSVGElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, coords(event));
    if (pointers.current.size === 1) {
      gesture.current = {
        moved: false,
        word: (event.target as Element).closest('[data-word]')?.getAttribute('data-word') ?? '',
      };
    } else {
      gesture.current.moved = true;
    }
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const old = pointers.current.get(event.pointerId);
    if (!old) return;
    const before = [...pointers.current.values()];
    const next = coords(event);
    pointers.current.set(event.pointerId, next);
    const after = [...pointers.current.values()];
    if (Math.hypot(next.x - old.x, next.y - old.y) > 2) gesture.current.moved = true;
    if (gesture.current.moved) userMovedRef.current = true;
    if (before.length === 1) {
      setCameraImmediate(c => ({ ...c, x: c.x + next.x - old.x, y: c.y + next.y - old.y }));
    } else if (before.length === 2) {
      const oldMid = { x: (before[0].x + before[1].x) / 2, y: (before[0].y + before[1].y) / 2 };
      const newMid = { x: (after[0].x + after[1].x) / 2, y: (after[0].y + after[1].y) / 2 };
      const oldDistance = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y);
      const newDistance = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
      setCameraImmediate(c => {
        const zoom = clamp(c.zoom * (newDistance / (oldDistance || 1)), MIN_ZOOM, MAX_ZOOM);
        const ratio = zoom / c.zoom;
        return {
          zoom,
          x: newMid.x - (oldMid.x - c.x) * ratio,
          y: newMid.y - (oldMid.y - c.y) * ratio,
        };
      });
    }
  }

  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    if (!gesture.current.moved) {
      if (gesture.current.word) onChoose(gesture.current.word);
      else onBackgroundClick?.();
    }
    gesture.current.word = '';
  }

  const zoomScaleDivisor = Math.pow(camera.zoom, 0.72);
  const edgePairAnchor = pairEdge
    ? { a: byWord.get(pairEdge.source), b: byWord.get(pairEdge.target), edge: pairEdge }
    : null;
  const edgeTransition = reduced ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const };
  const nodeTransition = reduced ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="insights-canvas" ref={container}>
      <svg
        ref={svg}
        className="insights-svg"
        role="group"
        aria-label="Карта слов. Перетаскивайте для перемещения; плюс и минус меняют масштаб."
        tabIndex={0}
        viewBox={`0 0 ${size.width} ${size.height}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={event => {
          pointers.current.delete(event.pointerId);
          gesture.current.word = '';
        }}
        onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          const step = event.shiftKey ? 100 : 30;
          if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            zoomAt(1.25, { x: size.width / 2, y: size.height / 2 }, true);
          } else if (event.key === '-') {
            event.preventDefault();
            zoomAt(0.8, { x: size.width / 2, y: size.height / 2 }, true);
          } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
            event.preventDefault();
            userMovedRef.current = true;
            setCameraImmediate(c => ({
              ...c,
              x: c.x + (event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0),
              y: c.y + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0),
            }));
          }
        }}
      >
        <defs>
          <pattern id={gridPatternId} width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" className="insights-grid-dot" />
          </pattern>
        </defs>
        <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`}>
          <rect
            x={-4000}
            y={-4000}
            width={10000}
            height={10000}
            fill={`url(#${gridPatternId})`}
            pointerEvents="none"
          />

          <g className="insights-edges-layer">
            {edges.map(edge => {
              const a = byWord.get(edge.source);
              const b = byWord.get(edge.target);
              if (!a || !b) return null;
              const strength = edge.strength ?? edge.score;
              const weight = Math.sqrt(clamp(strength / maxStrength, 0, 1));

              const isPair = Boolean(
                selected
                && hoveredWord
                && selected !== hoveredWord
                && ((edge.source === selected && edge.target === hoveredWord)
                  || (edge.source === hoveredWord && edge.target === selected)),
              );
              const isSelectedEdge = Boolean(selected && (edge.source === selected || edge.target === selected));
              const isHoverEdge = Boolean(!selected && hoveredWord && (edge.source === hoveredWord || edge.target === hoveredWord));
              const otherEnd = selected ? (edge.source === selected ? b : a) : hoveredWord ? (edge.source === hoveredWord ? b : a) : a;
              const clusterMatches = activeCluster === null
                || (a.community ?? 0) === activeCluster
                || (b.community ?? 0) === activeCluster;

              const isDim = Boolean(
                (selected && !isSelectedEdge)
                || (!selected && hoveredWord && !isHoverEdge)
                || (!selected && !hoveredWord && activeCluster !== null && !clusterMatches),
              );

              const edgeColorIdx = clusterColorIndex(otherEnd.community, clusterOrder);
              let strokeWidth = 0.9 + weight * 1.25;
              let strokeOpacity = 0.17 + weight * 0.28;
              let className = 'insights-edge';

              if (isPair) {
                className += ' is-pair';
                strokeWidth = 2.6 + weight * 1.5;
                strokeOpacity = 1;
              } else if (isSelectedEdge) {
                className += ' is-active';
                strokeWidth = 1.45 + weight * 2.15;
                strokeOpacity = 0.54 + weight * 0.4;
              } else if (isHoverEdge) {
                className += ' is-hover-active';
                strokeWidth = 1.5 + weight * 1.75;
                strokeOpacity = 0.65 + weight * 0.3;
              } else if (isDim) {
                className += ' is-dim';
                strokeOpacity = 0.05;
              }

              return (
                <motion.line
                  key={canonicalEdgeKey(edge.source, edge.target)}
                  className={className}
                  style={{ '--cluster-color': `var(--cluster-${edgeColorIdx})`, strokeWidth } as CSSProperties}
                  initial={false}
                  animate={{
                    x1: a.px,
                    y1: a.py,
                    x2: b.px,
                    y2: b.py,
                    strokeOpacity,
                  }}
                  transition={edgeTransition}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </g>

          <g className="insights-nodes-layer">
            <AnimatePresence initial={false}>
              {orderedPositions.map(node => {
                const isSelected = node.word === selected;
                const isHovered = node.word === hoveredWord;
                const isNeighbor = selected ? selectedNeighbors.has(node.word) : false;
                const isHoverNeighbor = !selected && hoveredWord ? hoverNeighbors.has(node.word) : false;
                const matchesCluster = activeCluster === null || (node.community ?? 0) === activeCluster;
                const isDim = Boolean(
                  (selected && !isSelected && !isNeighbor)
                  || (!selected && hoveredWord && !isHovered && !isHoverNeighbor)
                  || (!selected && !hoveredWord && activeCluster !== null && !matchesCluster),
                );
                const isHighlighted = isSelected || isHovered || isNeighbor || isHoverNeighbor;

                const colorIdx = clusterColorIndex(node.community, clusterOrder);
                const radius = baseNodeRadius(node) / zoomScaleDivisor;
                const side = labelSide(node, camera, size.width, isSelected || isHovered ? activeObstacleNodes : undefined);
                const labelOffset = (isSelected ? radius * 1.68 : radius) + 6 / camera.zoom;
                const showLabel = isSelected || isHovered || labels.has(node.word);

                const className = [
                  'insights-graph-node',
                  isSelected ? 'is-selected' : '',
                  isNeighbor ? 'is-neighbor' : '',
                  isHovered ? 'is-hovered' : '',
                  isDim ? 'is-dim' : '',
                ].filter(Boolean).join(' ');

                const nodeOpacity = isDim ? 0.16 : 1;
                const coreScale = isSelected ? 1.15 : isHovered ? 1.24 : 1;

                return (
                  <motion.g
                    key={node.word}
                    data-word={node.word}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.word}, ${formatMessages(node.count)}`}
                    aria-pressed={isSelected}
                    className={className}
                    style={{ '--cluster-color': `var(--cluster-${colorIdx})` } as CSSProperties}
                    initial={reduced ? false : { opacity: 0, x: node.px, y: node.py }}
                    animate={{ opacity: nodeOpacity, x: node.px, y: node.py }}
                    exit={reduced ? undefined : { opacity: 0 }}
                    transition={nodeTransition}
                    onPointerEnter={() => onHoverWord(node.word)}
                    onPointerLeave={() => onHoverWord(null)}
                    onFocus={() => onHoverWord(node.word)}
                    onBlur={() => onHoverWord(null)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onChoose(node.word);
                      }
                    }}
                  >
                    <motion.g
                      className="insights-node-core"
                      animate={{ scale: coreScale }}
                      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 28 }}
                    >
                      {isSelected && (
                        <>
                          <circle className="insights-node-halo" cx={0} cy={0} r={radius * 2.55} />
                          <circle className="insights-node-ring" cx={0} cy={0} r={radius * 1.58} />
                        </>
                      )}
                      {!isSelected && isHovered && (
                        <circle className="insights-node-hover-ring" cx={0} cy={0} r={radius * 1.55} />
                      )}
                      <circle className="insights-node-dot" cx={0} cy={0} r={radius} />
                    </motion.g>

                    {showLabel && (
                      <text
                        x={side === 'left' ? -labelOffset : labelOffset}
                        y={(isSelected ? 5 : 4) / camera.zoom}
                        textAnchor={side === 'left' ? 'end' : 'start'}
                        fontSize={(isSelected ? 15.5 : isHighlighted ? 13.5 : 12.5) / camera.zoom}
                      >
                        {node.word}
                      </text>
                    )}

                    <circle className="insights-hit" cx={0} cy={0} r={Math.max(16 / camera.zoom, radius * 1.8)} />
                  </motion.g>
                );
              })}
            </AnimatePresence>
          </g>

          {edgePairAnchor?.a && edgePairAnchor.b && (() => {
            const mx = (edgePairAnchor.a.px + edgePairAnchor.b.px) / 2;
            const my = (edgePairAnchor.a.py + edgePairAnchor.b.py) / 2;
            const badgeText = formatMessages(edgePairAnchor.edge.count, true);
            const pillWidth = Math.max(96, badgeText.length * 6.8 + 22);
            return (
              <g
                className="insights-edge-badge"
                transform={`translate(${mx} ${my}) scale(${1 / camera.zoom})`}
                pointerEvents="none"
              >
                <rect x={-pillWidth / 2} y={-13} width={pillWidth} height={26} rx={13} />
                <text x={0} y={4} textAnchor="middle">{badgeText}</text>
              </g>
            );
          })()}
        </g>
      </svg>
      {children}
    </div>
  );
});
