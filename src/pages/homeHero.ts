import hero1280 from '../assets/hero-1280.webp';
import hero1920 from '../assets/hero-1920.webp';
import hero2560 from '../assets/hero-2560.webp';
import hero3840 from '../assets/hero-3840.webp';
import portrait864 from '../assets/hero-portrait-864.webp';
import portrait1152 from '../assets/hero-portrait-1152.webp';
import portrait1728 from '../assets/hero-portrait-1728.webp';

/**
 * Tall screens see only the middle of the wide frame, so they load a crop of it:
 * 45% of the width, centred at 55%. home.css places it under the same condition.
 */
export const HERO_PORTRAIT = '(max-aspect-ratio: 4/5)';

const landscape = {
  src: hero1920,
  srcSet: `${hero1280} 1280w, ${hero1920} 1920w, ${hero2560} 2560w, ${hero3840} 3840w`,
  sizes: 'max(112vw, 177.78dvh)',
  width: 3840,
  height: 2160,
};

const portrait = {
  src: portrait1152,
  srcSet: `${portrait864} 864w, ${portrait1152} 1152w, ${portrait1728} 1728w`,
  sizes: 'max(100vw, 80dvh)',
  width: 1728,
  height: 2160,
};

export const heroFor = (tall: boolean) => tall ? portrait : landscape;

/** Requests the picture before the page that shows it has rendered. */
export function preloadHero() {
  const hero = heroFor(window.matchMedia(HERO_PORTRAIT).matches);
  const image = new Image();
  image.fetchPriority = 'high';
  image.sizes = hero.sizes;
  image.srcset = hero.srcSet;
}
