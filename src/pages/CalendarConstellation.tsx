import { useEffect, useRef } from 'react';
import { safeMatchMedia } from '../utils/safe';

type BackdropTheme = 'genshin' | 'hsr' | 'zzz' | 'petit';

type RGB = readonly [number, number, number];

const MONO_INK: RGB = [241, 242, 246];
const MONO_COOL: RGB = [216, 226, 244];
const MONO_WARM: RGB = [248, 243, 232];

const MAX_PARALLAX_PX = 10;
const HOVER_RADIUS_PX = 140;

interface AmbientPoint {
  nx: number;
  ny: number;
  radius: number;
  baseAlpha: number;
  peakAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  depth: number;
  rgb: RGB;
}

interface ConstellationNode {
  nx: number;
  ny: number;
  hero?: boolean;
  radius: number;
  phase: number;
  flareRotation: number;
  depth: number;
}

interface ConstellationFigure {
  nodes: readonly ConstellationNode[];
  edges: readonly (readonly [number, number])[];
}

interface ShootingStar {
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  tailLength: number;
  duration: number;
  elapsed: number;
}

function resolveTheme(game: string): BackdropTheme {
  switch (game) {
    case 'Honkai: Star Rail':
      return 'hsr';
    case 'Zenless Zone Zero':
      return 'zzz';
    case 'Petit Planet':
      return 'petit';
    case 'Genshin Impact':
    default:
      return 'genshin';
  }
}

function rgba(rgb: RGB, alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/**
 * Smoothly dims backdrop geometry behind the central card column so event cards stay crisp.
 */
function centerAttenuation(px: number, py: number, width: number, height: number): number {
  if (width <= 0 || height <= 0) return 1;
  const nx = (px / width - 0.5) * 1.18;
  const ny = py / height - 0.5;
  const dist = Math.hypot(nx, ny);
  const t = Math.max(0, Math.min(1, (dist - 0.16) / 0.28));
  return 0.24 + 0.76 * t * t * (3 - 2 * t);
}

function drawFourPointFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  waist: number,
  rotation: number,
  alpha: number,
  rgb: RGB = MONO_INK,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.fillStyle = rgba(rgb, alpha);

  ctx.beginPath();
  ctx.moveTo(-length, 0);
  ctx.lineTo(0, -waist);
  ctx.lineTo(length, 0);
  ctx.lineTo(0, waist);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -length);
  ctx.lineTo(waist, 0);
  ctx.lineTo(0, length);
  ctx.lineTo(-waist, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha: number,
  rgb: RGB = MONO_INK,
  hollow = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.78, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.78, 0);
  ctx.closePath();
  if (hollow) {
    ctx.strokeStyle = rgba(rgb, alpha);
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.fillStyle = rgba(rgb, alpha);
    ctx.fill();
  }
  ctx.restore();
}

// Curated Genshin Impact constellations framing upper-right, lower-left, and upper-left
const GENSHIN_CONSTELLATIONS: readonly ConstellationFigure[] = [
  {
    // Upper-right celestial wing & astrolabe cluster
    nodes: [
      { nx: 0.74, ny: 0.16, radius: 1.5, phase: 0.3, flareRotation: 0.08, depth: 0.72 },
      { nx: 0.81, ny: 0.12, hero: true, radius: 2.1, phase: 1.1, flareRotation: -0.06, depth: 0.92 },
      { nx: 0.88, ny: 0.19, radius: 1.65, phase: 2.0, flareRotation: 0.04, depth: 0.82 },
      { nx: 0.94, ny: 0.13, hero: true, radius: 1.9, phase: 2.9, flareRotation: 0.12, depth: 1.0 },
      { nx: 0.85, ny: 0.29, radius: 1.55, phase: 3.7, flareRotation: -0.08, depth: 0.78 },
      { nx: 0.92, ny: 0.36, hero: true, radius: 2.0, phase: 4.5, flareRotation: 0.02, depth: 0.95 },
      { nx: 0.82, ny: 0.42, radius: 1.45, phase: 5.2, flareRotation: 0.05, depth: 0.68 },
      { nx: 0.95, ny: 0.49, radius: 1.4, phase: 0.9, flareRotation: -0.04, depth: 0.86 },
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [1, 4], [2, 4], [4, 5], [4, 6], [5, 7],
    ],
  },
  {
    // Lower-left compass sail
    nodes: [
      { nx: 0.05, ny: 0.78, radius: 1.45, phase: 0.7, flareRotation: 0.05, depth: 0.68 },
      { nx: 0.11, ny: 0.66, hero: true, radius: 1.95, phase: 1.8, flareRotation: -0.07, depth: 0.88 },
      { nx: 0.18, ny: 0.72, radius: 1.55, phase: 2.7, flareRotation: 0.03, depth: 0.74 },
      { nx: 0.14, ny: 0.85, radius: 1.65, phase: 3.9, flareRotation: -0.04, depth: 0.8 },
      { nx: 0.22, ny: 0.82, hero: true, radius: 1.85, phase: 4.9, flareRotation: 0.09, depth: 0.9 },
      { nx: 0.08, ny: 0.56, radius: 1.35, phase: 5.6, flareRotation: 0, depth: 0.55 },
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [1, 5],
    ],
  },
  {
    // Subtle upper-left crown arc
    nodes: [
      { nx: 0.05, ny: 0.24, radius: 1.4, phase: 0.4, flareRotation: 0.06, depth: 0.52 },
      { nx: 0.11, ny: 0.16, hero: true, radius: 1.75, phase: 1.6, flareRotation: -0.05, depth: 0.75 },
      { nx: 0.17, ny: 0.22, radius: 1.4, phase: 2.8, flareRotation: 0.04, depth: 0.6 },
      { nx: 0.09, ny: 0.31, radius: 1.3, phase: 4.1, flareRotation: 0, depth: 0.48 },
    ],
    edges: [
      [0, 1], [1, 2], [0, 3],
    ],
  },
];

// Very sparse monochrome cosmic anchors — kept minimal so figures dominate
const SPARSE_ANCHORS: readonly AmbientPoint[] = [
  { nx: 0.04, ny: 0.11, radius: 0.85, baseAlpha: 0.14, peakAlpha: 0.42, twinkleSpeed: 0.65, twinklePhase: 0.4, depth: 0.3, rgb: MONO_INK },
  { nx: 0.26, ny: 0.13, radius: 0.7, baseAlpha: 0.1, peakAlpha: 0.28, twinkleSpeed: 0.8, twinklePhase: 1.7, depth: 0.25, rgb: MONO_COOL },
  { nx: 0.69, ny: 0.09, radius: 0.75, baseAlpha: 0.12, peakAlpha: 0.32, twinkleSpeed: 0.7, twinklePhase: 2.5, depth: 0.35, rgb: MONO_INK },
  { nx: 0.96, ny: 0.26, radius: 0.9, baseAlpha: 0.15, peakAlpha: 0.45, twinkleSpeed: 0.9, twinklePhase: 3.1, depth: 0.45, rgb: MONO_WARM },
  { nx: 0.03, ny: 0.44, radius: 0.8, baseAlpha: 0.12, peakAlpha: 0.36, twinkleSpeed: 0.55, twinklePhase: 4.0, depth: 0.28, rgb: MONO_COOL },
  { nx: 0.95, ny: 0.64, radius: 0.85, baseAlpha: 0.14, peakAlpha: 0.4, twinkleSpeed: 0.75, twinklePhase: 0.8, depth: 0.38, rgb: MONO_INK },
  { nx: 0.86, ny: 0.77, radius: 0.95, baseAlpha: 0.16, peakAlpha: 0.46, twinkleSpeed: 0.6, twinklePhase: 2.2, depth: 0.48, rgb: MONO_WARM },
  { nx: 0.93, ny: 0.89, radius: 0.75, baseAlpha: 0.11, peakAlpha: 0.32, twinkleSpeed: 0.85, twinklePhase: 5.1, depth: 0.32, rgb: MONO_INK },
  { nx: 0.29, ny: 0.91, radius: 0.7, baseAlpha: 0.1, peakAlpha: 0.26, twinkleSpeed: 0.62, twinklePhase: 1.3, depth: 0.22, rgb: MONO_COOL },
  { nx: 0.66, ny: 0.88, radius: 0.75, baseAlpha: 0.1, peakAlpha: 0.28, twinkleSpeed: 0.72, twinklePhase: 3.6, depth: 0.25, rgb: MONO_INK },
  { nx: 0.16, ny: 0.49, radius: 0.65, baseAlpha: 0.08, peakAlpha: 0.24, twinkleSpeed: 0.5, twinklePhase: 4.7, depth: 0.2, rgb: MONO_INK },
  { nx: 0.78, ny: 0.61, radius: 0.7, baseAlpha: 0.1, peakAlpha: 0.3, twinkleSpeed: 0.68, twinklePhase: 2.0, depth: 0.26, rgb: MONO_COOL },
];

function spawnShootingStar(width: number, height: number): ShootingStar {
  const fromLeft = Math.random() < 0.45;
  const startX = fromLeft ? width * (0.06 + Math.random() * 0.22) : width * (0.64 + Math.random() * 0.26);
  const startY = height * (0.06 + Math.random() * 0.28);
  const angle = (fromLeft ? 0.38 : 2.68) + (Math.random() - 0.5) * 0.18;
  const distance = 120 + Math.random() * 80;
  return {
    startX,
    startY,
    dx: Math.cos(angle) * distance,
    dy: Math.abs(Math.sin(angle)) * distance * 0.68,
    tailLength: 52 + Math.random() * 28,
    duration: 0.9 + Math.random() * 0.25,
    elapsed: 0,
  };
}

function drawShootingStar(ctx: CanvasRenderingContext2D, meteor: ShootingStar): void {
  const progress = Math.min(1, meteor.elapsed / meteor.duration);
  const fade = Math.sin(progress * Math.PI);
  if (fade <= 0.01) return;

  const headX = meteor.startX + meteor.dx * progress;
  const headY = meteor.startY + meteor.dy * progress;
  const dist = Math.hypot(meteor.dx, meteor.dy) || 1;
  const ux = meteor.dx / dist;
  const uy = meteor.dy / dist;
  const tailLen = meteor.tailLength * (0.55 + 0.45 * fade);
  const tailX = headX - ux * tailLen;
  const tailY = headY - uy * tailLen;

  const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
  grad.addColorStop(0, rgba(MONO_INK, 0));
  grad.addColorStop(0.65, rgba(MONO_INK, 0.22 * fade));
  grad.addColorStop(1, rgba(MONO_INK, 0.78 * fade));

  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(headX, headY);
  ctx.stroke();

  ctx.fillStyle = rgba(MONO_INK, 0.88 * fade);
  ctx.beginPath();
  ctx.arc(headX, headY, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawSparseAnchors(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  animate: boolean,
  parallaxX: number,
  parallaxY: number,
): void {
  for (let i = 0; i < SPARSE_ANCHORS.length; i++) {
    const p = SPARSE_ANCHORS[i];
    const px = p.nx * width + parallaxX * p.depth;
    const py = p.ny * height + parallaxY * p.depth;
    const twinkle = animate
      ? Math.pow(0.5 + 0.5 * Math.sin(timeSec * p.twinkleSpeed + p.twinklePhase), 2)
      : 0.55;
    const alpha = (p.baseAlpha + (p.peakAlpha - p.baseAlpha) * twinkle) * centerAttenuation(px, py, width, height);
    if (alpha <= 0.01) continue;
    ctx.fillStyle = rgba(p.rgb, alpha);
    ctx.beginPath();
    ctx.arc(px, py, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGenshinScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  animate: boolean,
  parallaxX: number,
  parallaxY: number,
  pointerActive: boolean,
  pointerX: number,
  pointerY: number,
): void {
  drawSparseAnchors(ctx, width, height, timeSec, animate, parallaxX, parallaxY);

  for (let f = 0; f < GENSHIN_CONSTELLATIONS.length; f++) {
    const fig = GENSHIN_CONSTELLATIONS[f];
    const resolved: { x: number; y: number; alpha: number; twinkle: number; hover: number }[] = [];

    for (let n = 0; n < fig.nodes.length; n++) {
      const node = fig.nodes[n];
      const swayX = animate ? Math.sin(timeSec * 0.32 + node.phase) * 1.8 : 0;
      const swayY = animate ? Math.cos(timeSec * 0.27 + node.phase * 1.2) * 1.8 : 0;
      const px = node.nx * width + parallaxX * node.depth + swayX;
      const py = node.ny * height + parallaxY * node.depth + swayY;

      const s1 = animate ? 0.5 + 0.5 * Math.sin(timeSec * 0.72 + node.phase) : 0.72;
      const s2 = animate ? 0.5 + 0.5 * Math.sin(timeSec * 0.31 + node.phase * 1.7) : 0.72;
      const twinkle = Math.pow(s1, 1.8) * (0.65 + 0.35 * s2);

      let hover = 0;
      if (animate && pointerActive) {
        const d = Math.hypot(px - pointerX, py - pointerY);
        if (d < HOVER_RADIUS_PX) {
          const prox = 1 - d / HOVER_RADIUS_PX;
          hover = prox * prox * 0.32;
        }
      }

      const base = node.hero ? 0.38 : 0.24;
      const peak = node.hero ? 0.88 : 0.62;
      const rawAlpha = base + (peak - base) * twinkle + hover;
      const alpha = Math.min(0.95, rawAlpha * centerAttenuation(px, py, width, height));
      resolved.push({ x: px, y: py, alpha, twinkle, hover });
    }

    // Draw connecting threads cleanly first
    ctx.lineCap = 'round';
    for (let e = 0; e < fig.edges.length; e++) {
      const [aIdx, bIdx] = fig.edges[e];
      const a = resolved[aIdx];
      const b = resolved[bIdx];
      const edgeAlpha = Math.min(a.alpha, b.alpha) * 0.34 + Math.max(a.hover, b.hover) * 0.25;
      if (edgeAlpha <= 0.015) continue;

      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, rgba(MONO_COOL, edgeAlpha));
      grad.addColorStop(0.5, rgba(MONO_INK, edgeAlpha * 1.15));
      grad.addColorStop(1, rgba(MONO_COOL, edgeAlpha));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Draw star vertices + halos + crisp 4-point flares on hero nodes
    for (let n = 0; n < fig.nodes.length; n++) {
      const node = fig.nodes[n];
      const pt = resolved[n];
      if (pt.alpha <= 0.01) continue;

      // Soft monochrome halo
      ctx.fillStyle = rgba(MONO_INK, pt.alpha * 0.14);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, node.radius * 3.1, 0, Math.PI * 2);
      ctx.fill();

      // Core point
      ctx.fillStyle = rgba(MONO_INK, pt.alpha);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, node.radius, 0, Math.PI * 2);
      ctx.fill();

      const flareStrength = Math.min(1, pt.twinkle + pt.hover * 1.3);
      if (node.hero && flareStrength > 0.25) {
        const norm = (flareStrength - 0.25) / 0.75;
        const flareLen = node.radius * (3.2 + 4.4 * norm);
        const waist = Math.max(0.5, node.radius * 0.36);
        drawFourPointFlare(
          ctx,
          pt.x,
          pt.y,
          flareLen,
          waist,
          node.flareRotation,
          pt.alpha * (0.5 + 0.45 * norm),
          MONO_WARM,
        );
      }
    }
  }
}

function drawStarRailScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  animate: boolean,
  parallaxX: number,
  parallaxY: number,
): void {
  drawSparseAnchors(ctx, width, height, timeSec, animate, parallaxX, parallaxY);

  const unit = Math.min(width, height);
  // Primary upper-right tilted orbital rings
  const cx1 = width * 0.86 + parallaxX * 0.7;
  const cy1 = height * 0.26 + parallaxY * 0.7;
  const atten1 = centerAttenuation(cx1, cy1, width, height);

  const orbits: readonly { rx: number; ry: number; rot: number; speed: number; dashed?: number[]; alpha: number }[] = [
    { rx: unit * 0.29, ry: unit * 0.10, rot: -0.44, speed: 0.18, alpha: 0.22 },
    { rx: unit * 0.23, ry: unit * 0.08, rot: 0.32, speed: -0.24, dashed: [5, 7], alpha: 0.18 },
    { rx: unit * 0.16, ry: unit * 0.055, rot: -0.88, speed: 0.28, alpha: 0.14 },
  ];

  for (let i = 0; i < orbits.length; i++) {
    const o = orbits[i];
    ctx.save();
    ctx.translate(cx1, cy1);
    ctx.rotate(o.rot);
    if (o.dashed) ctx.setLineDash(o.dashed);
    ctx.strokeStyle = rgba(MONO_INK, o.alpha * atten1);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Travelling monochrome orbital node
    const angle = (animate ? timeSec * o.speed : 0.65) + i * 2.1;
    const ox = Math.cos(angle) * o.rx;
    const oy = Math.sin(angle) * o.ry;
    ctx.fillStyle = rgba(MONO_INK, 0.2 * atten1);
    ctx.beginPath();
    ctx.arc(ox, oy, 6, 0, Math.PI * 2);
    ctx.fill();
    drawDiamond(ctx, ox, oy, 3.8, 0.72 * atten1, MONO_INK);
    ctx.restore();
  }

  // Sweeping lower-left companion warp arc & diamond star markers
  const cx2 = width * 0.12 + parallaxX * 0.55;
  const cy2 = height * 0.78 + parallaxY * 0.55;
  const atten2 = centerAttenuation(cx2, cy2, width, height);

  ctx.save();
  ctx.translate(cx2, cy2);
  ctx.rotate(-0.34);
  ctx.strokeStyle = rgba(MONO_COOL, 0.18 * atten2);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, unit * 0.19, unit * 0.06, 0, 0, Math.PI * 2);
  ctx.stroke();
  const a2 = animate ? timeSec * 0.22 + 1.2 : 1.2;
  drawDiamond(ctx, Math.cos(a2) * unit * 0.19, Math.sin(a2) * unit * 0.06, 3.4, 0.65 * atten2, MONO_INK);
  ctx.restore();

  // Sharp hero diamond flares framing outer margins
  const diamonds: readonly [number, number, number, number][] = [
    [0.84, 0.17, 4.4, 0.85],
    [0.93, 0.36, 3.4, 0.68],
    [0.09, 0.71, 4.2, 0.8],
    [0.19, 0.85, 3.2, 0.6],
  ];
  for (let i = 0; i < diamonds.length; i++) {
    const [nx, ny, sz, baseA] = diamonds[i];
    const px = nx * width + parallaxX * 0.8;
    const py = ny * height + parallaxY * 0.8;
    const pulse = animate ? 0.65 + 0.35 * Math.sin(timeSec * 0.85 + i * 1.4) : 0.82;
    const a = baseA * pulse * centerAttenuation(px, py, width, height);
    drawDiamond(ctx, px, py, sz, a * 0.85, MONO_INK, i % 2 === 1);
    drawFourPointFlare(ctx, px, py, sz * 2.2, 0.65, 0, a * 0.45, MONO_INK);
  }
}

function drawZenlessScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  animate: boolean,
  parallaxX: number,
  parallaxY: number,
): void {
  const unit = Math.min(width, height);
  const cx = width * 0.86 + parallaxX * 0.65;
  const cy = height * 0.29 + parallaxY * 0.65;
  const atten = centerAttenuation(cx, cy, width, height);
  const sweep = animate ? timeSec * 0.08 : 0.35;

  // Segmented monochrome radar arcs (zero color wash)
  ctx.save();
  ctx.translate(cx, cy);

  const rings: readonly { r: number; dash: number[]; alpha: number; dir: number }[] = [
    { r: unit * 0.25, dash: [42, 18, 10, 18], alpha: 0.22, dir: 1 },
    { r: unit * 0.19, dash: [70, 26], alpha: 0.16, dir: -1 },
    { r: unit * 0.125, dash: [2, 8], alpha: 0.22, dir: 0.6 },
  ];

  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    ctx.save();
    ctx.rotate(sweep * ring.dir);
    ctx.setLineDash(ring.dash);
    ctx.strokeStyle = rgba(MONO_INK, ring.alpha * atten);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Center reticle crosshair
  ctx.strokeStyle = rgba(MONO_INK, 0.38 * atten);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.moveTo(0, -12);
  ctx.lineTo(0, 12);
  ctx.stroke();

  // Corner viewfinder brackets
  const b = unit * 0.28;
  const arm = 18;
  ctx.strokeStyle = rgba(MONO_COOL, 0.24 * atten);
  ctx.beginPath();
  ctx.moveTo(-b, -b + arm); ctx.lineTo(-b, -b); ctx.lineTo(-b + arm, -b);
  ctx.moveTo(b - arm, -b); ctx.lineTo(b, -b); ctx.lineTo(b, -b + arm);
  ctx.moveTo(b - arm, b); ctx.lineTo(b, b); ctx.lineTo(b, b - arm);
  ctx.stroke();
  ctx.restore();

  // Lower-left technical coordinate trace + quiet travelling monochrome signal dot
  const lx = width * 0.04 + parallaxX * 0.5;
  const ly = height * 0.78 + parallaxY * 0.5;
  const segW = Math.max(96, width * 0.15);
  const attenL = centerAttenuation(lx + segW * 0.5, ly, width, height);

  const trace: readonly [number, number][] = [
    [lx, ly],
    [lx + segW * 0.35, ly],
    [lx + segW * 0.45, ly - 18],
    [lx + segW * 0.58, ly + 14],
    [lx + segW * 0.68, ly],
    [lx + segW, ly],
  ];

  ctx.strokeStyle = rgba(MONO_INK, 0.2 * attenL);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(trace[0][0], trace[0][1]);
  for (let i = 1; i < trace.length; i++) ctx.lineTo(trace[i][0], trace[i][1]);
  ctx.stroke();

  // Micro crosshairs at technical anchors
  const crosshairs: readonly [number, number][] = [
    [width * 0.08 + parallaxX * 0.4, height * 0.2 + parallaxY * 0.4],
    [width * 0.16 + parallaxX * 0.5, height * 0.7 + parallaxY * 0.5],
    [width * 0.92 + parallaxX * 0.6, height * 0.74 + parallaxY * 0.6],
  ];
  ctx.strokeStyle = rgba(MONO_INK, 0.28);
  for (let i = 0; i < crosshairs.length; i++) {
    const [hx, hy] = crosshairs[i];
    const ca = centerAttenuation(hx, hy, width, height);
    ctx.strokeStyle = rgba(MONO_INK, 0.32 * ca);
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy); ctx.lineTo(hx + 6, hy);
    ctx.moveTo(hx, hy - 6); ctx.lineTo(hx, hy + 6);
    ctx.stroke();
  }

  // Quiet signal pulse along trace
  const tPhase = animate ? (timeSec * 0.28) % 1 : 0.42;
  const segIndex = Math.min(trace.length - 2, Math.floor(tPhase * (trace.length - 1)));
  const localT = tPhase * (trace.length - 1) - segIndex;
  const sx = trace[segIndex][0] + (trace[segIndex + 1][0] - trace[segIndex][0]) * localT;
  const sy = trace[segIndex][1] + (trace[segIndex + 1][1] - trace[segIndex][1]) * localT;
  ctx.fillStyle = rgba(MONO_INK, 0.24 * attenL);
  ctx.beginPath();
  ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba(MONO_INK, 0.76 * attenL);
  ctx.beginPath();
  ctx.arc(sx, sy, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPetitScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  animate: boolean,
  parallaxX: number,
  parallaxY: number,
): void {
  const unit = Math.min(width, height);
  // Calm planetary horizon arc in lower-right
  const hx = width * 0.9 + parallaxX * 0.55;
  const hy = height * 0.86 + parallaxY * 0.55;
  const attenR = centerAttenuation(hx, hy, width, height);

  ctx.save();
  ctx.strokeStyle = rgba(MONO_INK, 0.22 * attenR);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.arc(hx, hy, unit * 0.34, Math.PI * 0.92, Math.PI * 1.62);
  ctx.stroke();

  ctx.strokeStyle = rgba(MONO_COOL, 0.13 * attenR);
  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  ctx.arc(hx, hy, unit * 0.4, Math.PI * 0.95, Math.PI * 1.58);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Tilted orbital loop + crescent in upper-right
  const ox = width * 0.85 + parallaxX * 0.72;
  const oy = height * 0.24 + parallaxY * 0.72;
  const attenO = centerAttenuation(ox, oy, width, height);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(-0.26);
  ctx.setLineDash([2, 7]);
  ctx.strokeStyle = rgba(MONO_INK, 0.2 * attenO);
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.ellipse(0, 0, unit * 0.18, unit * 0.068, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting tiny moonlet
  const moonAngle = animate ? timeSec * 0.24 : 0.8;
  const mx = Math.cos(moonAngle) * unit * 0.18;
  const my = Math.sin(moonAngle) * unit * 0.068;
  ctx.fillStyle = rgba(MONO_INK, 0.65 * attenO);
  ctx.beginPath();
  ctx.arc(mx, my, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Delicate monochrome crescent moon silhouette in upper-right sky
  const cx = width * 0.78 + parallaxX * 0.65;
  const cy = height * 0.17 + parallaxY * 0.65;
  const r = Math.max(12, unit * 0.022);
  ctx.save();
  ctx.strokeStyle = rgba(MONO_WARM, 0.44 * centerAttenuation(cx, cy, width, height));
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.28, Math.PI * 1.62);
  ctx.stroke();
  ctx.restore();

  // Softly drifting monochrome star-seed motes in left & right sky
  const motes: readonly { nx: number; ny: number; r: number; speed: number; phase: number; flare?: boolean }[] = [
    { nx: 0.08, ny: 0.74, r: 2.2, speed: 0.45, phase: 0.5, flare: true },
    { nx: 0.14, ny: 0.64, r: 1.6, speed: 0.6, phase: 1.6 },
    { nx: 0.19, ny: 0.81, r: 1.8, speed: 0.5, phase: 2.8 },
    { nx: 0.06, ny: 0.26, r: 1.5, speed: 0.55, phase: 3.7, flare: true },
    { nx: 0.15, ny: 0.19, r: 1.4, speed: 0.7, phase: 4.5 },
    { nx: 0.88, ny: 0.37, r: 2.0, speed: 0.52, phase: 1.1, flare: true },
    { nx: 0.77, ny: 0.44, r: 1.5, speed: 0.64, phase: 2.3 },
    { nx: 0.93, ny: 0.56, r: 1.6, speed: 0.48, phase: 5.0 },
  ];

  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const floatY = animate ? Math.sin(timeSec * m.speed + m.phase) * 7 : 0;
    const floatX = animate ? Math.cos(timeSec * m.speed * 0.7 + m.phase) * 4 : 0;
    const px = m.nx * width + parallaxX * 0.6 + floatX;
    const py = m.ny * height + parallaxY * 0.6 + floatY;
    const a = (animate ? 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(timeSec * 0.9 + m.phase)) : 0.62)
      * centerAttenuation(px, py, width, height);
    ctx.fillStyle = rgba(MONO_INK, a);
    ctx.beginPath();
    ctx.arc(px, py, m.r, 0, Math.PI * 2);
    ctx.fill();
    if (m.flare) {
      drawFourPointFlare(ctx, px, py, m.r * 4.2, 0.55, 0.1, a * 0.68, MONO_WARM);
    }
  }
}

export function CalendarConstellation({ game }: { game: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const theme = resolveTheme(game);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const maybeCtx = canvas.getContext('2d');
    if (!maybeCtx) return;
    const ctx: CanvasRenderingContext2D = maybeCtx;

    const reducedMotionQuery = safeMatchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTimestamp = 0;
    let elapsed = 0;

    let pointerActive = false;
    let pointerX = 0;
    let pointerY = 0;
    let targetParallaxX = 0;
    let targetParallaxY = 0;
    let parallaxX = 0;
    let parallaxY = 0;

    let activeMeteor: ShootingStar | null = null;
    let nextMeteorIn = 3.5 + Math.random() * 3.5;

    function resize(): void {
      const rect = container!.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function renderFrame(timeSec: number, dt: number, animate: boolean): void {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      if (animate) {
        const damping = 1 - Math.exp(-5 * dt);
        parallaxX += (targetParallaxX - parallaxX) * damping;
        parallaxY += (targetParallaxY - parallaxY) * damping;
      }

      if (theme === 'hsr') {
        drawStarRailScene(ctx, width, height, timeSec, animate, parallaxX, parallaxY);
      } else if (theme === 'zzz') {
        drawZenlessScene(ctx, width, height, timeSec, animate, parallaxX, parallaxY);
      } else if (theme === 'petit') {
        drawPetitScene(ctx, width, height, timeSec, animate, parallaxX, parallaxY);
      } else {
        drawGenshinScene(ctx, width, height, timeSec, animate, parallaxX, parallaxY, pointerActive, pointerX, pointerY);
      }

      if (animate && (theme === 'genshin' || theme === 'hsr')) {
        if (!activeMeteor) {
          nextMeteorIn -= dt;
          if (nextMeteorIn <= 0) activeMeteor = spawnShootingStar(width, height);
        }
        if (activeMeteor) {
          activeMeteor.elapsed += dt;
          if (activeMeteor.elapsed >= activeMeteor.duration) {
            activeMeteor = null;
            nextMeteorIn = 8 + Math.random() * 8;
          } else {
            drawShootingStar(ctx, activeMeteor);
          }
        }
      }
    }

    function stopLoop(): void {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTimestamp = 0;
    }

    function tick(timestamp: number): void {
      if (reducedMotionQuery?.matches || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = lastTimestamp === 0 ? 0.016 : Math.min(0.05, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;
      elapsed += dt;
      renderFrame(elapsed, dt, true);
      rafId = requestAnimationFrame(tick);
    }

    function syncPlayback(): void {
      if (reducedMotionQuery?.matches) {
        stopLoop();
        activeMeteor = null;
        parallaxX = 0;
        parallaxY = 0;
        renderFrame(12, 0, false);
        return;
      }
      if (document.hidden) {
        stopLoop();
        return;
      }
      if (rafId === 0) {
        lastTimestamp = 0;
        rafId = requestAnimationFrame(tick);
      }
    }

    const onPointerMove = (e: PointerEvent): void => {
      if (reducedMotionQuery?.matches || width <= 0 || height <= 0) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActive = true;
      targetParallaxX = ((pointerX / width) * 2 - 1) * -MAX_PARALLAX_PX;
      targetParallaxY = ((pointerY / height) * 2 - 1) * -MAX_PARALLAX_PX;
    };

    const onPointerLeave = (): void => {
      pointerActive = false;
      targetParallaxX = 0;
      targetParallaxY = 0;
    };

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize();
          if (reducedMotionQuery?.matches) renderFrame(12, 0, false);
        })
      : null;

    resizeObserver?.observe(container);
    resize();
    syncPlayback();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', syncPlayback);
    reducedMotionQuery?.addEventListener('change', syncPlayback);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', syncPlayback);
      reducedMotionQuery?.removeEventListener('change', syncPlayback);
    };
  }, [theme]);

  return (
    <div
      ref={containerRef}
      className="calendar-constellation"
      data-game={game}
      data-theme={theme}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="calendar-constellation-canvas" />
    </div>
  );
}
