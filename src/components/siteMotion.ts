import { useState } from 'react';

export const SITE_EASE = [0.22, 1, 0.36, 1] as const;
export const POPOVER_EASE = [0.16, 1, 0.3, 1] as const;
export const EXIT_EASE = [0.4, 0, 1, 1] as const;

export const SITE_DURATION = {
  micro: 0.16,
  popover: 0.2,
  popoverExit: 0.13,
  filter: 0.22,
  reveal: 0.38,
  section: 0.46,
  portrait: 0.5,
  divider: 0.46,
} as const;

export const TACTILE_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.72,
};

export const CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 28,
  mass: 0.9,
};

export const MEDIA_SPRING = {
  type: 'spring' as const,
  stiffness: 230,
  damping: 28,
  mass: 0.95,
};

export const CONTROL_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 32,
  mass: 0.78,
};

export const NAV_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 34,
  mass: 0.85,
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
    initial: reduced ? (false as const) : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.section, delay, ease: SITE_EASE },
  };
}

export function toolbarReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.36, delay, ease: POPOVER_EASE },
  };
}

export function dividerReveal(reduced: boolean | null, delay = 0.06) {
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
    initial: reduced ? (false as const) : { opacity: 0, y: 12, scale: 0.988 },
    whileInView: reduced ? undefined : { opacity: 1, y: 0, scale: 1 },
    viewport: CARD_VIEWPORT,
    transition: reduced
      ? { duration: 0 }
      : {
          type: 'tween' as const,
          duration: SITE_DURATION.reveal,
          delay: (index % safeColumns) * 0.038,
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
    initial: reduced || skip ? (false as const) : { opacity: 0, y: 10 },
    whileInView: reduced || skip ? undefined : { opacity: 1, y: 0 },
    viewport: CARD_VIEWPORT,
    transition: reduced || skip
      ? { duration: 0 }
      : {
          type: 'tween' as const,
          duration: 0.34,
          delay: (index % safeStagger) * 0.032,
          ease: SITE_EASE,
        },
  };
}

export function sectionHeadingReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 10 },
    whileInView: reduced ? undefined : { opacity: 1, y: 0 },
    viewport: SECTION_VIEWPORT,
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.42, delay, ease: SITE_EASE },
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
      : { opacity: 0, y: 14, ...(blur && { filter: 'blur(5px)' }) },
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
    initial: reduced ? (false as const) : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.42, delay, ease: SITE_EASE },
  };
}

export function detailPortraitReveal(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, scale: 0.965, y: 10 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.portrait, ease: POPOVER_EASE },
  };
}

export function detailFactReveal(reduced: boolean | null, index: number) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : {
          type: 'tween' as const,
          duration: 0.34,
          delay: 0.1 + Math.min(index, 8) * 0.035,
          ease: SITE_EASE,
        },
  };
}

export function detailSectionReveal(reduced: boolean | null, delay = 0) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 14 },
    whileInView: reduced ? undefined : { opacity: 1, y: 0 },
    viewport: SECTION_VIEWPORT,
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.44, delay, ease: SITE_EASE },
  };
}

export function filterGridReveal(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.filter, ease: POPOVER_EASE },
  };
}

export function emptyStateReveal(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 10, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: 0.36, ease: POPOVER_EASE },
  };
}

export function popoverMotion(reduced: boolean | null, yOffset = -6) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: yOffset, scale: 0.965 },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: reduced
        ? { duration: 0 }
        : { type: 'tween' as const, duration: SITE_DURATION.popover, ease: POPOVER_EASE },
    },
    exit: reduced
      ? { opacity: 0, transition: { duration: 0 } }
      : {
          opacity: 0,
          y: yOffset * 0.65,
          scale: 0.975,
          transition: { type: 'tween' as const, duration: SITE_DURATION.popoverExit, ease: EXIT_EASE },
        },
  };
}

export function disclosureMotion(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, height: 0 },
    animate: {
      opacity: 1,
      height: 'auto',
      transition: reduced
        ? { duration: 0 }
        : {
            height: { duration: 0.28, ease: POPOVER_EASE },
            opacity: { duration: 0.22, delay: 0.04, ease: POPOVER_EASE },
          },
    },
    exit: reduced
      ? { opacity: 0, transition: { duration: 0 } }
      : {
          opacity: 0,
          height: 0,
          transition: {
            opacity: { duration: 0.14, ease: EXIT_EASE },
            height: { duration: 0.22, ease: POPOVER_EASE },
          },
        },
    style: { overflow: 'hidden' } as const,
  };
}

export function clearButtonMotion(reduced: boolean | null) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, scale: 0.72 },
    animate: { opacity: 1, scale: 1 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.72 },
    transition: reduced
      ? { duration: 0 }
      : { type: 'tween' as const, duration: SITE_DURATION.micro, ease: POPOVER_EASE },
  };
}

export const backButtonVariants = {
  hidden: { opacity: 0, x: -8 },
  rest: { opacity: 1, x: 0, scale: 1 },
  tap: { opacity: 1, x: 0, scale: 0.97 },
};

export function backButtonTransition(reduced: boolean | null) {
  return reduced
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.32, ease: POPOVER_EASE };
}

export function cardHoverVariants(lift = -3.5) {
  return {
    rest: { y: 0, scale: 1 },
    hover: { y: lift, scale: 1 },
    tap: { y: lift * 0.35, scale: 0.985 },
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
    whileTap: reduced || disabled ? undefined : { scale: 0.97 },
    transition: TACTILE_SPRING,
  };
}
