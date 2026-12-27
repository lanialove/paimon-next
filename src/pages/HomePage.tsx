import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDownDoubleIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { SmoothImage } from '../components/SmoothImage';
import { CARD_SPRING, CONTROL_SPRING, SITE_EASE } from '../components/siteMotion';
import { HomeSections } from './HomeSections';
import { HERO_PORTRAIT, heroFor } from './homeHero';
import avatar from '../assets/paimon-avatar.webp';
import { prefetchRoute, prefetchSearch } from '../app/prefetch';
import './home.css';

const MotionLink = motion.create(Link);
const heroButtonVariants = {
  rest: { y: 0, scale: 1 },
  hover: { y: -4, scale: 1 },
  tap: { y: 1, scale: 0.955 },
};

const isTallScreen = () => window.matchMedia(HERO_PORTRAIT).matches;
function watchScreenShape(onChange: () => void) {
  const query = window.matchMedia(HERO_PORTRAIT);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const titleReveal = { opacity: 1, y: 0, filter: 'blur(0px)' };
const contentViewport = { once: true, amount: .14, margin: '0px 0px -24px 0px' } as const;

function revealOnScroll(reduced: boolean | null, delay = 0, blur = false) {
  return {
    initial: reduced ? false as const : { opacity: 0, y: 18, ...(blur && { filter: 'blur(5px)' }) },
    whileInView: reduced ? undefined : { opacity: 1, y: 0, ...(blur && { filter: 'blur(0px)' }) },
    transition: reduced ? { duration: 0 } : { type: 'tween' as const, duration: .62, delay, ease: SITE_EASE },
    viewport: contentViewport,
  };
}

function ShootingStar({ side, delay }: { side: 'left' | 'right'; delay: number }) {
  return <div className={`hero-comet hero-comet--${side}`} aria-hidden="true">
    <motion.span initial={{ x: '-55%', opacity: 0 }} animate={{ x: '135%', opacity: [0, 1, .9, 0] }}
      transition={{ type: 'tween', duration: 1, delay, repeat: Infinity, repeatDelay: 11, ease: 'linear' }} />
  </div>;
}

function HomeHero({ openSearch }: { openSearch: () => void }) {
  const reduced = useReducedMotion();
  const [searchHovered, setSearchHovered] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const visible = useInView(heroRef, { amount: .2 });
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const artY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);
  const artScale = useTransform(scrollYProgress, [0, 1], [1, 1.22]);
  const hero = heroFor(useSyncExternalStore(watchScreenShape, isTallScreen));

  return <section ref={heroRef} className="hero" aria-labelledby="hero-title">
    <motion.div className="hero-art" aria-hidden="true" style={reduced ? undefined : { y: artY, scale: artScale }}>
      <SmoothImage {...hero} alt="" priority />
    </motion.div>
    {visible && !reduced && <><ShootingStar side="right" delay={1.9} /><ShootingStar side="left" delay={7.9} /></>}
    <div className="hero-copy">
      <h1 id="hero-title">
        <motion.span className="hero-title-line" initial={reduced ? false : { opacity: .72, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'tween', duration: .6, ease: SITE_EASE }}>Летопись нашего</motion.span>{' '}
        <motion.em initial={reduced ? false : { opacity: 0, y: 14, filter: 'blur(10px)' }} animate={titleReveal}
          transition={{ type: 'tween', duration: .94, delay: .49, ease: SITE_EASE }}>
          Тейвата
          <motion.span className="hero-underline" aria-hidden="true"
            initial={reduced ? false : { clipPath: 'inset(-6px 100% -6px -6px)', filter: 'blur(5px)' }}
            animate={{ clipPath: 'inset(-6px -6px -6px -6px)', filter: 'blur(0px)' }}
            transition={{ type: 'tween', duration: .95, delay: .84, ease: 'easeInOut' }} />
        </motion.em>
      </h1>
      <motion.div className="hero-actions" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'tween', duration: .58, delay: .64, ease: SITE_EASE }}>
        <span className="hero-action">
          <MotionLink to="/media" className="button button-light" data-motion-control=""
            initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
            variants={heroButtonVariants} transition={CARD_SPRING}
            onPointerEnter={() => prefetchRoute('/media')} onFocus={() => prefetchRoute('/media')}>Галерея</MotionLink>
        </span>
        <span className="hero-action">
          <MotionLink to="/users" className="button button-light" data-motion-control=""
            initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
            variants={heroButtonVariants} transition={CARD_SPRING}
            onPointerEnter={() => prefetchRoute('/users')} onFocus={() => prefetchRoute('/users')}>Игроки</MotionLink>
        </span>
        <span className="hero-action">
          <motion.button type="button" className="button button-glass icon-button" aria-label="Поиск" data-motion-control=""
            initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
            variants={heroButtonVariants} transition={CARD_SPRING}
            onHoverStart={() => !reduced && setSearchHovered(true)} onHoverEnd={() => setSearchHovered(false)}
            onPointerEnter={prefetchSearch} onFocus={prefetchSearch} onClick={openSearch}>
            <motion.span style={{ display: 'inline-flex' }}
              animate={{ rotate: searchHovered && !reduced ? -12 : 0, scale: searchHovered && !reduced ? 1.12 : 1 }}
              transition={CONTROL_SPRING} aria-hidden="true">
              <HugeiconsIcon icon={Search01Icon} size={20} />
            </motion.span>
          </motion.button>
        </span>
      </motion.div>
    </div>
    <a className="hero-scroll" href="#hello">
      <span>Внизу ещё есть</span>
      <motion.span className="hero-scroll-glyph" aria-hidden="true"
        animate={visible && !reduced ? { y: [0, 7, 0, 4, 0], opacity: [.7, 1, .7, 1, .7] } : { y: 0, opacity: 1 }}
        transition={visible && !reduced ? { type: 'tween', duration: .9, delay: 2.1, repeat: Infinity, repeatDelay: 3.8, ease: 'easeInOut' } : { duration: 0 }}>
        <HugeiconsIcon icon={ArrowDownDoubleIcon} size={24} />
      </motion.span>
    </a>
  </section>;
}

export function HomePage({ openSearch }: { openSearch: () => void }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    document.title = 'Paimon — летопись сообщества';
  }, []);
  return <main id="main">
    <HomeHero openSearch={openSearch} />
    <section className="intro section" id="hello">
      <div className="intro-content">
        <motion.img className="intro-avatar" src={avatar} alt="" width="72" height="72" loading="lazy" {...revealOnScroll(reduced, 0, true)} />
        <div><motion.h2 {...revealOnScroll(reduced, .05, true)}>Паймон на связи!</motion.h2>
          <motion.p {...revealOnScroll(reduced, .1, true)}>Для меня сделали самый настоящий сайт!</motion.p>
          <motion.p {...revealOnScroll(reduced, .15, true)}>Тут есть всё-всё! Рисунки, видео, лор и мемы. Даже помолиться можно! А ещё мы записали персонажей и участников. Вы тут все вместе прямо как в одном домике!</motion.p>
          <motion.p {...revealOnScroll(reduced, .2, true)}>В общем это очень удобное место, чтобы следить за событиями и смотреть разные забавные картинки. Вот так вот!</motion.p>
        </div>
      </div>
      <motion.div className="sparkles" aria-hidden="true" initial={reduced ? false : 'idle'} whileInView={reduced ? undefined : 'shine'} viewport={contentViewport}>
        {[0, 1, 2].map(index => <motion.span key={index} variants={{
          idle: { opacity: .35 },
          shine: { opacity: [.35, 1, .8], scale: [1, 1.45, 1], y: [0, -4, 0], transition: { type: 'tween', duration: .55, delay: index * .09, ease: 'easeOut' } },
        }}>✧</motion.span>)}
      </motion.div>
    </section>
    <HomeSections />
  </main>;
}
