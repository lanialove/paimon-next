import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';

type Star = readonly [x: number, y: number, driftX: number, driftY: number, radius: number, phase: number];
type Strand = { stars: number[]; phase: number };
type Figure = {
  name: string;
  period: number;
  stars: Star[];
  strands: Strand[];
};

const wing: Figure = {
  name: 'wing', period: 13,
  stars: [
    [14, 102, 9, -18, 1.65, .68], [59, 76, -7, 17, 2.2, .47],
    [115, 80, 14, -13, 3.25, .28], [165, 52, -12, 13, 1.8, .19],
    [220, 46, -16, -18, 2.45, .08], [298, 20, -9, 18, 3.1, .53],
    [194, 99, -13, 10, 2.1, .61], [253, 80, 16, -8, 1.85, .72],
    [81, 43, -15, 11, 1.5, .82], [128, 24, 17, 3, 2.25, .91],
  ],
  strands: [
    { stars: [0, 1, 2], phase: .62 }, { stars: [2, 3, 4, 5], phase: .21 },
    { stars: [2, 6, 7, 5], phase: .67 }, { stars: [1, 8, 9, 3], phase: .9 },
    { stars: [9, 4], phase: .39 },
  ],
};

const sail: Figure = {
  name: 'sail', period: 17,
  stars: [
    [15, 108, 6, -13, 1.8, .4], [69, 92, 12, 14, 2.5, .22],
    [132, 71, -9, -15, 3.05, .13], [191, 23, 16, -8, 2.15, .55],
    [247, 14, -10, 17, 2.7, .77], [210, 69, -11, 16, 1.7, .45],
    [250, 89, 15, -12, 2.25, .7], [301, 79, -8, 20, 1.8, .35],
    [151, 110, 13, -5, 2.1, .86], [98, 36, -15, 12, 1.65, .04],
  ],
  strands: [
    { stars: [0, 1, 2, 3, 4], phase: .37 }, { stars: [4, 5, 2], phase: .72 },
    { stars: [2, 8, 6, 7], phase: .16 }, { stars: [1, 9, 2], phase: .84 },
    { stars: [5, 6], phase: .54 },
  ],
};

// Paths and stars share the same poses so a growing thread follows its moving endpoints.
function poses([x, y, dx, dy]: Star) {
  return [[x, y], [x + dx, y + dy], [x - dy * .58, y + dx * .58], [x, y]];
}

function SkyFigure({ figure, moving }: { figure: Figure; moving: boolean }) {
  const glowId = useId();
  const positions = figure.stars.map(poses);
  const drift = { duration: figure.period + 5, repeat: Infinity, times: [0, .35, .7, 1], ease: 'easeInOut' as const };
  return (
    <svg className={'sky-figure sky-figure--' + figure.name} viewBox="0 0 320 132" focusable="false">
      <defs>
        <radialGradient id={glowId}>
          <stop stopColor="currentColor" stopOpacity=".4" />
          <stop offset=".35" stopColor="currentColor" stopOpacity=".12" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="sky-threads">
        {figure.strands.map(({ stars, phase }) => {
          const paths = positions[0].map((_, pose) => 'M' + stars.map(index => positions[index][pose].join(',')).join(' L'));
          return (
            <motion.path key={stars.join('-')} d={paths[0]} opacity={.5}
              animate={moving ? {
                d: paths, pathLength: [0, 1, 1, 0, 0], pathOffset: [0, 0, 0, 1, 1],
                opacity: [0, .78, .64, 0, 0],
              } : undefined}
              transition={{
                default: { duration: figure.period, delay: -phase * figure.period, repeat: Infinity,
                  times: [0, .23, .66, .90, 1], ease: 'easeInOut' },
                d: drift,
              }}
            />
          );
        })}
      </g>
      {figure.stars.map(([x, y, , , radius, phase], index) => (
        <motion.g className="sky-node" key={x} initial={{ x, y, opacity: .8 }}
          animate={moving ? {
            x: positions[index].map(point => point[0]), y: positions[index].map(point => point[1]),
            opacity: [0, 1, .72, .98, 0, 0],
          } : undefined}
          transition={{
            default: drift,
            opacity: { duration: figure.period * .73, delay: -phase * figure.period, repeat: Infinity,
              times: [0, .13, .45, .67, .88, 1], ease: 'easeInOut' },
          }}
        >
          {radius >= 2.2 && (
            <g transform={`scale(${radius / 2.4})`}>
              <circle r="8" fill={`url(#${glowId})`} />
              <path d="M0 -6.4 Q.35 -.7 4.5 0 Q.35 .7 0 6.4 Q-.35 .7 -4.5 0 Q-.35 -.7 0 -6.4Z" />
            </g>
          )}
          <circle className="sky-core" r={radius * .72} />
        </motion.g>
      ))}
    </svg>
  );
}

export function CalendarConstellation({ game }: { game: string }) {
  const query = '(prefers-reduced-motion: no-preference)';
  const [moving, setMoving] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const preference = window.matchMedia(query);
    const sync = () => setMoving(preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  return (
    <div className="calendar-constellation" data-game={game} aria-hidden="true">
      <SkyFigure key={'wing-' + moving} figure={wing} moving={moving} />
      <SkyFigure key={'sail-' + moving} figure={sail} moving={moving} />
    </div>
  );
}
