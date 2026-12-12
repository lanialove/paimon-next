import { useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft02Icon, ArrowRight02Icon, ShuffleIcon } from '@hugeicons/core-free-icons';
import { motion, useReducedMotion } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { Skeleton } from '../components/Skeleton';
import { tapMotion } from '../components/siteMotion';
import type { LoreEntry } from '../data/types';
import { storyOfDay } from './homeDaily';
import { formatLoreDay } from './loreTimeline';

export function StoriesSkeleton() {
  return <div className="story-loading">
    <Skeleton width="9rem" height={20} />
    <Skeleton width="90%" height={44} shape="pill" />
    <Skeleton width="60%" height={36} />
    <Skeleton width="85%" height={76} />
    <Skeleton width="16rem" height={46} shape="pill" />
  </div>;
}

export function HomeStories({ entries, day, previous }: { entries: LoreEntry[]; day: string; previous?: string }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(() => {
    const saved = entries.findIndex(entry => String(entry.source) === previous);
    if (saved >= 0) return saved;
    const today = storyOfDay(entries, day);
    return today ? entries.indexOf(today) : 0;
  });
  if (!entries.length) return <InlineState kind="empty" title="В летописи пока нет историй" />;
  const entry = entries[index];
  const count = entries.length;
  const move = (offset: number) => setIndex(current => (current + offset + count) % count);
  const date = formatLoreDay(entry.date) + ' ' + entry.date.slice(0, 4);

  return <div className="story-book" data-item={entry.source}>
    <time className="story-date" dateTime={entry.date}>{date}</time>
    {count > 1 && <div className="story-timeline">
      <motion.button className="home-arrow" onClick={() => move(-1)} aria-label="Предыдущая история" {...tapMotion(reduced)}>
        <HugeiconsIcon icon={ArrowLeft02Icon} size={22} />
      </motion.button>
      <label className="story-track">
        <input type="range" min={0} max={count - 1} value={index} aria-label="История по дате"
          aria-valuetext={date + ', ' + entry.title} onChange={event => setIndex(event.currentTarget.valueAsNumber)} />
        <span aria-hidden="true">{entries[0].date.slice(0, 4)}</span>
        <span aria-hidden="true">{entries[count - 1].date.slice(0, 4)}</span>
      </label>
      <motion.button className="home-arrow" onClick={() => move(1)} aria-label="Следующая история" {...tapMotion(reduced)}>
        <HugeiconsIcon icon={ArrowRight02Icon} size={22} />
      </motion.button>
    </div>}
    <div className="story-entry" aria-live="polite" aria-atomic="true">
      <motion.div key={entry.source} initial={reduced ? false : { opacity: .6, y: 5 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .18, type: 'tween' }}>
        <h3>{entry.title}</h3>
        <p>{entry.text}</p>
      </motion.div>
    </div>
    <div className="story-actions">
      {count > 1 && <motion.button className="button button-light"
        onClick={() => move(1 + Math.floor(Math.random() * (count - 1)))} {...tapMotion(reduced)}>
        <HugeiconsIcon icon={ShuffleIcon} size={18} />
        Другая история
      </motion.button>}
      <Link to={'/lore#' + entry.source}>Открыть в лоре <HugeiconsIcon icon={ArrowRight02Icon} size={18} /></Link>
    </div>
  </div>;
}
