import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SITE_EASE } from '../components/siteMotion';

type BackdropTheme = 'genshin' | 'hsr' | 'zzz' | 'petit' | 'default';

function resolveTheme(game: string): BackdropTheme {
  switch (game) {
    case 'Genshin Impact':
      return 'genshin';
    case 'Honkai: Star Rail':
      return 'hsr';
    case 'Zenless Zone Zero':
      return 'zzz';
    case 'Petit Planet':
      return 'petit';
    default:
      return 'default';
  }
}

function FourPointStar({ cx, cy, size, accent = false }: { cx: number; cy: number; size: number; accent?: boolean }) {
  const inner = size * 0.24;
  const d = [
    `M ${cx} ${cy - size}`,
    `Q ${cx + inner * 0.4} ${cy - inner * 0.4} ${cx + size} ${cy}`,
    `Q ${cx + inner * 0.4} ${cy + inner * 0.4} ${cx} ${cy + size}`,
    `Q ${cx - inner * 0.4} ${cy + inner * 0.4} ${cx - size} ${cy}`,
    `Q ${cx - inner * 0.4} ${cy - inner * 0.4} ${cx} ${cy - size} Z`,
  ].join(' ');
  return (
    <g className={accent ? 'backdrop-accent-star' : 'backdrop-star'}>
      <path d={d} />
      <circle cx={cx} cy={cy} r={Math.max(1.4, size * 0.16)} className="backdrop-core" />
    </g>
  );
}

function GenshinScene() {
  return (
    <>
      <svg className="calendar-motif calendar-motif--primary" viewBox="0 0 640 640" fill="none">
        <g className="calendar-spin-slow" style={{ transformOrigin: '340px 300px' }}>
          <circle cx="340" cy="300" r="250" className="backdrop-ring" />
          <circle cx="340" cy="300" r="208" className="backdrop-ring backdrop-ring--dashed" />
          <circle cx="340" cy="300" r="144" className="backdrop-ring backdrop-ring--soft" />
          <path d="M 340 34 V 74 M 340 526 V 566 M 74 300 H 114 M 566 300 H 606" className="backdrop-stroke" />
          <path d="M 164 124 L 190 150 M 490 450 L 516 476 M 516 124 L 490 150 M 190 450 L 164 476" className="backdrop-stroke backdrop-stroke--soft" />
        </g>
        <g className="calendar-spin-reverse" style={{ transformOrigin: '340px 300px' }}>
          <circle cx="340" cy="300" r="176" className="backdrop-ring backdrop-ring--dotted" />
          <circle cx="340" cy="124" r="5" className="backdrop-node" />
          <circle cx="516" cy="300" r="4.5" className="backdrop-node" />
          <circle cx="215" cy="425" r="3.5" className="backdrop-node backdrop-node--accent" />
        </g>
        <g className="calendar-float-slow">
          <path d="M 142 206 L 236 148 L 340 176 L 452 136 L 520 228" className="backdrop-thread" />
          <path d="M 340 176 L 392 268 L 486 356" className="backdrop-thread backdrop-thread--soft" />
          <FourPointStar cx={236} cy={148} size={13} accent />
          <FourPointStar cx={452} cy={136} size={16} />
          <FourPointStar cx={392} cy={268} size={10} />
          <circle cx="142" cy="206" r="3.5" className="backdrop-node" />
          <circle cx="340" cy="176" r="4" className="backdrop-node backdrop-node--accent" />
          <circle cx="520" cy="228" r="3.5" className="backdrop-node" />
          <circle cx="486" cy="356" r="3" className="backdrop-node" />
        </g>
      </svg>
      <svg className="calendar-motif calendar-motif--secondary" viewBox="0 0 420 420" fill="none">
        <g className="calendar-float-alt">
          <path d="M 48 310 L 128 242 L 214 276 L 310 198 L 352 248" className="backdrop-thread" />
          <path d="M 128 242 L 164 166" className="backdrop-thread backdrop-thread--soft" />
          <FourPointStar cx={128} cy={242} size={12} accent />
          <FourPointStar cx={310} cy={198} size={14} />
          <circle cx="48" cy="310" r="3" className="backdrop-node" />
          <circle cx="214" cy="276" r="3.5" className="backdrop-node" />
          <circle cx="164" cy="166" r="2.8" className="backdrop-node backdrop-node--accent" />
          <circle cx="352" cy="248" r="3" className="backdrop-node" />
        </g>
      </svg>
    </>
  );
}

function StarRailScene() {
  return (
    <>
      <svg className="calendar-motif calendar-motif--primary" viewBox="0 0 640 640" fill="none">
        <g className="calendar-float-slow">
          <ellipse cx="330" cy="300" rx="260" ry="96" transform="rotate(-24 330 300)" className="backdrop-ring" />
          <ellipse cx="330" cy="300" rx="224" ry="74" transform="rotate(18 330 300)" className="backdrop-ring backdrop-ring--dashed" />
          <ellipse cx="330" cy="300" rx="164" ry="52" transform="rotate(-52 330 300)" className="backdrop-ring backdrop-ring--soft" />
        </g>
        <g className="calendar-spin-slow" style={{ transformOrigin: '330px 300px' }}>
          <circle cx="330" cy="300" r="196" className="backdrop-ring backdrop-ring--dotted" />
          <polygon points="330,96 338,104 330,112 322,104" className="backdrop-accent-star" />
          <polygon points="526,300 532,306 526,312 520,306" className="backdrop-star" />
        </g>
        <g className="calendar-pulse-soft">
          <path d="M 104 422 Q 290 250 554 148" className="backdrop-thread" />
          <polygon points="244,304 252,312 244,320 236,312" className="backdrop-star" />
          <FourPointStar cx={426} cy={202} size={15} accent />
          <FourPointStar cx={182} cy={176} size={10} />
          <circle cx="484" cy="404" r="3" className="backdrop-node" />
          <circle cx="132" cy="242" r="2.5" className="backdrop-node backdrop-node--accent" />
        </g>
      </svg>
      <svg className="calendar-motif calendar-motif--secondary" viewBox="0 0 420 420" fill="none">
        <g className="calendar-float-alt">
          <ellipse cx="180" cy="240" rx="150" ry="48" transform="rotate(-20 180 240)" className="backdrop-ring backdrop-ring--soft" />
          <FourPointStar cx={130} cy={210} size={13} accent />
          <polygon points="264,174 272,182 264,190 256,182" className="backdrop-star" />
          <circle cx="96" cy="288" r="2.5" className="backdrop-node" />
          <circle cx="294" cy="252" r="3" className="backdrop-node backdrop-node--accent" />
        </g>
      </svg>
    </>
  );
}

function ZenlessScene() {
  return (
    <>
      <svg className="calendar-motif calendar-motif--primary" viewBox="0 0 640 640" fill="none">
        <g className="calendar-spin-slow" style={{ transformOrigin: '340px 300px' }}>
          <circle cx="340" cy="300" r="238" strokeDasharray="48 16 14 16" className="backdrop-ring" />
          <circle cx="340" cy="300" r="184" strokeDasharray="90 28" className="backdrop-ring backdrop-ring--soft" />
          <circle cx="340" cy="300" r="126" className="backdrop-ring backdrop-ring--dotted" />
        </g>
        <g className="calendar-pulse-soft">
          <path d="M 140 120 H 180 M 140 120 V 160 M 540 120 H 500 M 540 120 V 160 M 540 480 H 500 M 540 480 V 440" className="backdrop-stroke" />
          <path d="M 326 300 H 354 M 340 286 V 314" className="backdrop-stroke backdrop-stroke--accent" />
          <path d="M 178 438 L 222 438 L 238 408 L 258 462 L 278 424 L 298 438 L 418 438" className="backdrop-thread backdrop-thread--accent" />
          <rect x="462" y="168" width="12" height="12" transform="rotate(45 468 174)" className="backdrop-stroke backdrop-stroke--accent" />
          <circle cx="196" cy="210" r="4" className="backdrop-node backdrop-node--accent" />
        </g>
      </svg>
      <svg className="calendar-motif calendar-motif--secondary" viewBox="0 0 420 420" fill="none">
        <g className="calendar-float-alt">
          <circle cx="170" cy="250" r="124" strokeDasharray="32 14" className="backdrop-ring backdrop-ring--soft" />
          <path d="M 62 346 H 104 M 62 346 V 304 M 278 154 H 236 M 278 154 V 196" className="backdrop-stroke" />
          <path d="M 156 250 H 184 M 170 236 V 264" className="backdrop-stroke backdrop-stroke--accent" />
          <rect x="108" y="196" width="9" height="9" transform="rotate(45 112.5 200.5)" className="backdrop-node backdrop-node--accent" />
        </g>
      </svg>
    </>
  );
}

function PetitScene() {
  return (
    <>
      <svg className="calendar-motif calendar-motif--primary" viewBox="0 0 640 640" fill="none">
        <g className="calendar-float-slow">
          <circle cx="400" cy="430" r="245" className="backdrop-ring" />
          <circle cx="400" cy="430" r="205" className="backdrop-ring backdrop-ring--soft" />
          <ellipse cx="350" cy="295" rx="228" ry="86" transform="rotate(-16 350 295)" className="backdrop-ring backdrop-ring--dotted" />
          <path d="M 244 128 A 34 34 0 1 0 282 178 A 28 28 0 1 1 244 128 Z" className="backdrop-accent-star" />
        </g>
        <g className="calendar-pulse-soft">
          <FourPointStar cx={188} cy={222} size={13} accent />
          <FourPointStar cx={492} cy={176} size={11} />
          <FourPointStar cx={292} cy={258} size={8} />
          <circle cx="152" cy="316" r="5" className="backdrop-node" />
          <circle cx="456" cy="238" r="6" className="backdrop-node backdrop-node--accent" />
          <circle cx="232" cy="382" r="3.5" className="backdrop-node" />
        </g>
      </svg>
      <svg className="calendar-motif calendar-motif--secondary" viewBox="0 0 420 420" fill="none">
        <g className="calendar-float-alt">
          <circle cx="170" cy="250" r="118" className="backdrop-ring backdrop-ring--dotted" />
          <FourPointStar cx={126} cy={196} size={12} accent />
          <circle cx="244" cy="222" r="5" className="backdrop-node" />
          <circle cx="154" cy="310" r="4" className="backdrop-node backdrop-node--accent" />
          <circle cx="272" cy="296" r="3" className="backdrop-node" />
        </g>
      </svg>
    </>
  );
}

function DefaultScene() {
  return (
    <svg className="calendar-motif calendar-motif--primary" viewBox="0 0 640 640" fill="none">
      <g className="calendar-spin-slow" style={{ transformOrigin: '340px 300px' }}>
        <circle cx="340" cy="300" r="220" className="backdrop-ring" />
        <circle cx="340" cy="300" r="160" className="backdrop-ring backdrop-ring--dotted" />
      </g>
      <g className="calendar-float-slow">
        <FourPointStar cx={230} cy={176} size={13} accent />
        <FourPointStar cx={458} cy={220} size={11} />
        <circle cx="312" cy="364" r="3.5" className="backdrop-node" />
      </g>
    </svg>
  );
}

function ThemeArtwork({ theme }: { theme: BackdropTheme }) {
  switch (theme) {
    case 'genshin':
      return <GenshinScene />;
    case 'hsr':
      return <StarRailScene />;
    case 'zzz':
      return <ZenlessScene />;
    case 'petit':
      return <PetitScene />;
    default:
      return <DefaultScene />;
  }
}

export function CalendarConstellation({ game }: { game: string }) {
  const reduced = useReducedMotion();
  const theme = resolveTheme(game);
  const [paused, setPaused] = useState(() => (typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false));

  useEffect(() => {
    const syncVisibility = () => {
      setPaused(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  return (
    <div
      className="calendar-constellation"
      data-game={game}
      data-theme={theme}
      data-paused={paused || undefined}
      aria-hidden="true"
    >
      <div className="calendar-backdrop-glow" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={theme}
          className="calendar-backdrop-stage"
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? undefined : { opacity: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.36, ease: SITE_EASE }}
        >
          <ThemeArtwork theme={theme} />
        </motion.div>
      </AnimatePresence>
      <div className="calendar-backdrop-veil" />
    </div>
  );
}
