import { useState } from 'react';

export const SITE_EASE = [0.22, 1, 0.36, 1] as const;

export const SITE_DURATION = {
  micro: 0.22,
  popover: 0.26,
  filter: 0.36,
  reveal: 0.54,
  section: 0.6,
  portrait: 0.64,
  divider: 0.62,
} as const;

export const CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 210,
  damping: 28,
  mass: 1.05,
};

export const MEDIA_SPRING = {
  type: 'spring' as const,
  stiffness: 170,
  damping: 26,
  mass: 1.1,
};

export const CONTROL_SPRING = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 30,
  mass: 0.9,
};

export const NAV_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 34,
  mass: 0.9,
};

export const CARD_VIEWPORT = {
  once: true,
  amount: 0.06,
} as const;

export const SECTION_VIEWPORT = {
  once: true,
  amount: 0.08,
} as const;

export function pageHeroReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.section, delay, ease: SITE_EASE },
  };
}

export function toolbarReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.52, delay, ease: SITE_EASE },
  };
}

export function dividerReveal(reduced: boolean | null, delay = 0.08) {
  return {
    initial: reduced ? (false as const) : { scaleX: 0, opacity: 0 },
    animate: { scaleX: 1, opacity: 1 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.divider, delay, ease: SITE_EASE },
    style: { transformOrigin: 'left center' } as const,
  };
}

export function cardReveal(reduced: boolean | null, index: number, columns = 4) {
  const safeColumns = Math.max(1, columns);
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 18, scale: 0.985 },
    whileInView: reduced ? undefined : { opacity: 1, y: 0, scale: 1 },
    viewport: CARD_VIEWPORT,
    transition: reduced
      ? { duration: 0 }
      : {
          type: 'tween' as const,
          duration: SITE_DURATION.reveal,
          delay: (index % safeColumns) * 0.055,
          ease: SITE_EASE,
        },
  };
}

export function listRowReveal(
  reduced: boolean | null,
  index: number,
  maxStagger = 6,
  skip = false,
) {
  const safeStagger = Math.max(1, maxStagger);
  return {
    initial: reduced || skip ? (false as const) : { opacity: 0, y: 14 },
    whileInView: reduced || skip ? undefined : { opacity: 1, y: 0 },
    viewport: CARD_VIEWPORT,
    transition: reduced || skip
      ? { duration: 0 }
      : {
          type: 'tween' as const,
          duration: 0.52,
          delay: (index % safeStagger) * 0.045,
          ease: SITE_EASE,
        },
  };
}

export function sectionHeadingReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 14 },
    whileInView: reduced ? undefined : { opacity: 1, y: 0 },
    viewport: SECTION_VIEWPORT,
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.58, delay, ease: SITE_EASE },
  };
}

export function sectionReveal(
  reduced: boolean | null,
  delay = 0,
  options: {
    blur?: boolean;
    skip?: boolean;
    viewport?: typeof SECTION_VIEWPORT | typeof CARD_VIEWPORT;
  } = {},
) {
  const { blur = false, skip = false, viewport = SECTION_VIEWPORT } = options;
  return {
    initial: reduced || skip
      ? (false as const)
      : { opacity: 0, y: 18, ...(blur && { filter: 'blur(5px)' }) },
    whileInView: reduced || skip
      ? undefined
      : { opacity: 1, y: 0, ...(blur && { filter: 'blur(0px)' }) },
    viewport,
    transition: reduced || skip
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.section, delay, ease: SITE_EASE },
  };
}

export function detailHeroReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.section, delay, ease: SITE_EASE },
  };
}

export function detailPortraitReveal(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, scale: 0.96, y: 12 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.portrait, ease: SITE_EASE },
  };
}

export function detailFactReveal(reduced: boolean | null, index: number) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : {
          type: 'tween' as const,
          duration: 0.48,
          delay: 0.16 + Math.min(index, 8) * 0.045,
          ease: SITE_EASE,
        },
  };
}

export function detailSectionReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 18 },
    whileInView: reduced ? undefined : { opacity: 1, y: 0 },
    viewport: SECTION_VIEWPORT,
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.58, delay, ease: SITE_EASE },
  };
}

export function filterGridReveal(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.filter, ease: SITE_EASE },
  };
}

export function emptyStateReveal(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 14, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.48, ease: SITE_EASE },
  };
}

export function popoverMotion(reduced: boolean | null, yOffset = -6) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: yOffset, scale: 0.98 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, y: yOffset * 0.7, scale: 0.98 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.popover, ease: SITE_EASE },
  };
}

export function clearButtonMotion(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, scale: 0.76 },
    animate: { opacity: 1, scale: 1 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.76 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.micro, ease: SITE_EASE },
  };
}

export const backButtonVariants = {
  hidden: { opacity: 0, x: -10 },
  rest: { opacity: 1, x: 0, scale: 1 },
  tap: { opacity: 1, x: 0, scale: 0.965 },
};

export function backButtonTransition(reduced: boolean | null) {
  return reduced
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.44, ease: SITE_EASE };
}

export function cardHoverVariants(lift = -4) {
  return {
    rest: { y: 0, scale: 1 },
    hover: { y: lift, scale: 1 },
    tap: { y: lift / 2, scale: 0.98 },
  };
}

export function mediaZoomVariants(scale = 1.045) {
  return {
    rest: { scale: 1 },
    hover: { scale },
  };
}

export function useHoverNudge(reduced: boolean | null, delta = 3) {
  const [hovered, setHovered] = useState(false);
  return {
    hoverProps: reduced
      ? {}
      : {
          onHoverStart: () => setHovered(true),
          onHoverEnd: () => setHovered(false),
        },
    nudgeAnimate: { x: hovered && !reduced ? delta : 0 },
  };
}

export function tapMotion(reduced: boolean | null, disabled = false) {
  return {
    whileTap: reduced || disabled ? undefined : { scale: 0.965 },
    transition: CONTROL_SPRING,
  };
}
