import { useEffect, useMemo, useRef, useState } from 'react';
import type { InsightEdge, InsightNode } from '../data/types';

type Point = { x: number; y: number };
type Camera = Point & { zoom: number };
type PositionedNode = InsightNode & { px: number; py: number };
const initialCamera: Camera = { x: 0, y: 0, zoom: 1 };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function graphPositions(nodes: InsightNode[], width: number, height: number): PositionedNode[] {
  if (!nodes.length) return [];
  const xs = nodes.map(n => n.x); const ys = nodes.map(n => n.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const padX = Math.min(75, width * .13), padTop = Math.min(160, height * .24), padBottom = Math.min(100, height * .15);
  return nodes.map(node => ({ ...node,
    px: padX + (maxX === minX ? .5 : (node.x - minX) / (maxX - minX)) * (width - 2 * padX),
    py: padTop + (maxY === minY ? .5 : (node.y - minY) / (maxY - minY)) * (height - padTop - padBottom),
  }));
}

function labelSide(node: PositionedNode, camera: Camera, width: number) {
  return node.px * camera.zoom + camera.x + 7 + node.word.length * 7.6 > width - 8 ? 'left' : 'right';
}

export function visibleLabels(nodes: PositionedNode[], camera: Camera, selected: string | null, hovered: string | null, width: number) {
  const occupied: { left: number; right: number; top: number; bottom: number }[] = [];
  const visible = new Set<string>();
  const ordered = [...nodes].sort((a, b) => Number(b.word === selected || b.word === hovered) - Number(a.word === selected || a.word === hovered) || b.count - a.count);
  for (const node of ordered) {
    const x = node.px * camera.zoom + camera.x;
    const left = labelSide(node, camera, width) === 'left' ? x - 7 - node.word.length * 7.6 : x + 7;
    const top = node.py * camera.zoom + camera.y - 9;
    const box = { left, top, right: left + node.word.length * 7.6 + 5, bottom: top + 18 };
    if (!occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) {
      occupied.push(box); visible.add(node.word);
    }
  }
  return visible;
}

export function InsightGraph({ nodes, edges, selected, period, onChoose, children }: {
  nodes: InsightNode[]; edges: InsightEdge[]; selected: string | null; period: string;
  onChoose: (word: string) => void; children?: React.ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ moved: false, word: '' });
  const [size, setSize] = useState({ width: 1000, height: 620 });
  const [camera, setCamera] = useState<Camera>(initialCamera);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => {
    const element = container.current; if (!element) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element); return () => observer.disconnect();
  }, []);
  useEffect(() => { setCamera(initialCamera); setHovered(null); }, [period]);
  function zoomAt(factor: number, point: Point) {
    setCamera(old => {
      const zoom = clamp(old.zoom * factor, .65, 5); const ratio = zoom / old.zoom;
      return { zoom, x: point.x - (point.x - old.x) * ratio, y: point.y - (point.y - old.y) * ratio };
    });
  }
  useEffect(() => {
    const element = svg.current; if (!element) return;
    const wheel = (event: WheelEvent) => { event.preventDefault(); const rect = element.getBoundingClientRect(); zoomAt(Math.exp(-event.deltaY * .0015), { x: event.clientX - rect.left, y: event.clientY - rect.top }); };
    element.addEventListener('wheel', wheel, { passive: false }); return () => element.removeEventListener('wheel', wheel);
  }, []);
  const positions = useMemo(() => graphPositions(nodes, size.width, size.height), [nodes, size]);
  const byWord = useMemo(() => new Map(positions.map(node => [node.word, node])), [positions]);
  const focus = hovered || selected;
  const connected = useMemo(() => new Set(edges.filter(edge => edge.source === focus || edge.target === focus).flatMap(edge => [edge.source, edge.target])), [edges, focus]);
  const labels = useMemo(() => visibleLabels(positions, camera, selected, hovered, size.width), [positions, camera, selected, hovered, size.width]);
  function coords(event: React.PointerEvent<SVGSVGElement>) { const rect = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; }
  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, coords(event));
    if (pointers.current.size === 1) gesture.current = { moved: false, word: (event.target as Element).closest('[data-word]')?.getAttribute('data-word') ?? '' };
    else gesture.current.moved = true;
  }
  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const old = pointers.current.get(event.pointerId); if (!old) return;
    const before = [...pointers.current.values()]; const next = coords(event);
    pointers.current.set(event.pointerId, next); const after = [...pointers.current.values()];
    if (Math.hypot(next.x - old.x, next.y - old.y) > 1) gesture.current.moved = true;
    if (before.length === 1) setCamera(c => ({ ...c, x: c.x + next.x - old.x, y: c.y + next.y - old.y }));
    else if (before.length === 2) {
      const oldMid = { x: (before[0].x + before[1].x) / 2, y: (before[0].y + before[1].y) / 2 };
      const newMid = { x: (after[0].x + after[1].x) / 2, y: (after[0].y + after[1].y) / 2 };
      const oldDistance = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y);
      const newDistance = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
      setCamera(c => { const zoom = clamp(c.zoom * (newDistance / (oldDistance || 1)), .65, 5); const ratio = zoom / c.zoom; return { zoom, x: newMid.x - (oldMid.x - c.x) * ratio, y: newMid.y - (oldMid.y - c.y) * ratio }; });
    }
  }
  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    if (!gesture.current.moved && gesture.current.word) onChoose(gesture.current.word);
    gesture.current.word = '';
  }
  return <div className="insights-canvas" ref={container}>
    <svg ref={svg} className="insights-svg" role="group" aria-label="Карта слов. Перетаскивайте для перемещения; плюс и минус меняют масштаб." tabIndex={0}
      viewBox={`0 0 ${size.width} ${size.height}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={event => { pointers.current.delete(event.pointerId); gesture.current.word = ''; }}
      onKeyDown={event => { if (event.target !== event.currentTarget) return; const step = event.shiftKey ? 100 : 30; if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomAt(1.25, { x: size.width / 2, y: size.height / 2 }); } else if (event.key === '-') { event.preventDefault(); zoomAt(.8, { x: size.width / 2, y: size.height / 2 }); } else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) { event.preventDefault(); setCamera(c => ({ ...c, x: c.x + (event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0), y: c.y + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0) })); } }}>
      <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`}>
        {edges.map((edge, index) => { const a = byWord.get(edge.source), b = byWord.get(edge.target); if (!a || !b) return null; const active = focus && (edge.source === focus || edge.target === focus); return <line key={`${edge.source}-${edge.target}-${index}`} x1={a.px} y1={a.py} x2={b.px} y2={b.py} className={active ? 'is-active' : focus ? 'is-dim' : ''} vectorEffect="non-scaling-stroke" />; })}
        {positions.map(node => <g key={node.word} data-word={node.word} tabIndex={0} role="button" aria-label={`${node.word}, ${node.count} сообщений`} className={'insights-graph-node' + (focus && !connected.has(node.word) && node.word !== focus ? ' is-dim' : '') + (node.word === selected ? ' is-selected' : '')} onPointerEnter={() => setHovered(node.word)} onPointerLeave={() => setHovered(null)} onFocus={() => setHovered(node.word)} onBlur={() => setHovered(null)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onChoose(node.word); } }}>
          <circle cx={node.px} cy={node.py} r={Math.max(3, Math.min(6, 3 + node.count / 500)) / camera.zoom} />
          {labels.has(node.word) && <text x={node.px + (labelSide(node, camera, size.width) === 'left' ? -7 : 7) / camera.zoom} y={node.py + 4 / camera.zoom} textAnchor={labelSide(node, camera, size.width) === 'left' ? 'end' : 'start'} fontSize={13 / camera.zoom}>{node.word}</text>}
          <circle className="insights-hit" cx={node.px} cy={node.py} r={15 / camera.zoom} />
        </g>)}
      </g>
    </svg>
    <div className="insights-zoom" role="group" aria-label="Масштаб карты"><button type="button" aria-label="Увеличить" onClick={() => zoomAt(1.3, { x: size.width / 2, y: size.height / 2 })}>+</button><button type="button" aria-label="Уменьшить" onClick={() => zoomAt(1 / 1.3, { x: size.width / 2, y: size.height / 2 })}>−</button><button type="button" aria-label="Показать всю карту" onClick={() => setCamera(initialCamera)}>⌂</button></div>
    {children}
  </div>;
}
