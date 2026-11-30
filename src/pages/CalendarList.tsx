import { useEffect, useState, type CSSProperties } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlertCircleIcon,
  ArrowUpRight01Icon,
  BirthdayCakeIcon,
  LiveStreamingIcon,
  SparklesIcon,
  Sword02Icon,
  Target02Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { CalendarEvent, CalendarVersionNote } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { formatCalendarDate } from './calendarLayout';
import { calendarListSections, calendarTiming, type CalendarSection, type CalendarVersionSummary } from './calendarListLayout';
import './calendar-list.css';

const sectionIcons = {
  character: UserGroupIcon,
  weapon: Sword02Icon,
  other: SparklesIcon,
  event: SparklesIcon,
  challenge: Target02Icon,
  stream: LiveStreamingIcon,
  birthday: BirthdayCakeIcon,
};

export function CalendarVersions({ versions }: { versions: CalendarVersionSummary[] }) {
  if (!versions.length) return null;
  return (
    <section className="calendar-versions" aria-label="Текущие версии игр">
      {versions.map(version => <VersionTile key={version.game + version.version} version={version} />)}
    </section>
  );
}

function VersionTile({ version }: { version: CalendarVersionSummary }) {
  const [note, setNote] = useState<CalendarVersionNote | null>(null);
  const [brokenCover, setBrokenCover] = useState<string>();
  useEffect(() => {
    let active = true;
    repository.getCalendarVersionNote(version.game, version.version).then(result => {
      if (active) setNote(result);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [version.game, version.version]);

  const cover = version.image && version.image !== brokenCover ? version.image : undefined;
  const percent = Math.ceil(version.remaining * 100);
  const content = (
    <>
      <span className="calendar-version-art" aria-hidden="true">
        {cover ? <img src={cover} alt="" decoding="async" onError={() => setBrokenCover(cover)} /> : null}
      </span>
      <span className="calendar-version-scrim" aria-hidden="true" />
      <span className="calendar-version-content">
        <span className="calendar-version-topline">
          <span className="calendar-version-game">{version.game}</span>
          <span className="calendar-version-label">Текущая версия</span>
        </span>
        <span className="calendar-version-main">
          <span className="calendar-version-number">
            <GameMark name={version.game} />
            <strong><span className="sr-only">Версия </span>{version.version}</strong>
            {note ? <HugeiconsIcon className="calendar-version-arrow" icon={ArrowUpRight01Icon} size={19} aria-hidden="true" /> : null}
          </span>
          {note ? <span className="calendar-version-title">{note.title}</span> : null}
        </span>
        <span className="calendar-version-progress">
          <span className="calendar-version-progress-meta">
            <span>До {formatCalendarDate(version.endDate)}</span>
            <strong>{percent}%</strong>
          </span>
          <span
            className="calendar-version-track"
            role="progressbar"
            aria-label={`Осталось ${percent}% времени версии ${version.version}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`До ${formatCalendarDate(version.endDate)}, осталось ${percent}%`}
            style={{ '--remaining': `${version.remaining * 100}%` } as CSSProperties}
          />
        </span>
      </span>
    </>
  );
  return note
    ? <a className="calendar-version" href={note.href} target="_blank" rel="noreferrer">{content}</a>
    : <div className="calendar-version">{content}</div>;
}

export function CalendarGamePicker({ games, selectedGame, onSelect }: {
  games: string[];
  selectedGame: string;
  onSelect: (game: string) => void;
}) {
  if (!games.length) return null;
  return (
    <div className="calendar-game-picker" role="group" aria-label="Выбор игры">
      {games.map(game => (
        <button
          key={game}
          type="button"
          className={'calendar-game-choice' + (selectedGame === game ? ' is-selected' : '')}
          aria-pressed={selectedGame === game}
          onClick={() => onSelect(game)}
        >
          <GameMark name={game} />
          <span>{game}</span>
        </button>
      ))}
    </div>
  );
}

export function CalendarListSections({ sections, openedId, onOpen, portrait }: {
  sections: ReturnType<typeof calendarListSections>;
  openedId?: string;
  onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void;
  portrait: (event: CalendarEvent) => string | undefined;
}) {
  return sections.map(({ id, title, items }) => (
    <section className="calendar-card-section" data-section={id} key={id}>
      <h2><HugeiconsIcon icon={sectionIcons[id]} size={20} aria-hidden="true" />{title}</h2>
      <ul className="calendar-card-grid">
        {items.map(({ event, timing }) => (
          <li key={event.id}>
            <CalendarCard
              event={event}
              section={id}
              timing={timing}
              portrait={id === 'birthday' ? portrait(event) : undefined}
              open={openedId === event.id}
              onOpen={onOpen}
            />
          </li>
        ))}
      </ul>
    </section>
  ));
}

function CalendarCard({ event, section, timing, portrait, open, onOpen }: {
  event: CalendarEvent;
  section: CalendarSection;
  timing: ReturnType<typeof calendarTiming>;
  portrait?: string;
  open: boolean;
  onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void;
}) {
  const [brokenCover, setBrokenCover] = useState<string>();
  const banner = event.banner;
  const cover = event.kind === 'banner' ? banner?.artwork : section === 'event' ? event.image : undefined;
  const showCover = !!cover && cover !== brokenCover;
  const showcase = showCover || section === 'character';
  const featured = banner?.featured ?? [];
  const pictures = featured.flatMap(person => person.image ? [person.image] : []);
  const images = pictures.length ? pictures : [portrait ?? event.image].filter((src): src is string => !!src);
  const title = section === 'other' ? event.title : featured.map(person => person.name).join(', ') || event.title;
  const meta = section === 'birthday' ? (event.kind === 'player_birthday' ? 'Участник' : event.game) : event.game;

  return (
    <button
      className="calendar-card"
      type="button"
      data-layout={showcase ? 'showcase' : 'compact'}
      data-game={event.game}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={e => onOpen(event, e.currentTarget)}
    >
      <span className="calendar-card-art" data-cover={showCover || undefined} aria-hidden="true">
        <HugeiconsIcon className="calendar-card-placeholder" icon={sectionIcons[section]} size={32} />
        {showCover
          ? <img className="calendar-card-cover" src={cover} alt="" loading="lazy" decoding="async" onError={() => setBrokenCover(cover)} />
          : images.map((image, index) => <img className="calendar-card-portrait" key={image + index} src={image} alt="" loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true; }} />)}
      </span>
      <span className="calendar-card-copy">
        {meta ? <span className="calendar-card-game">{meta}</span> : null}
        <span className="calendar-card-bottom">
          <strong>{title}</strong>
          <CardTiming timing={timing} date={event.start} end={event.end} birthday={section === 'birthday'} />
        </span>
      </span>
    </button>
  );
}

function CardTiming({ timing, date, end, birthday }: {
  timing: ReturnType<typeof calendarTiming>;
  date: string;
  end: string;
  birthday: boolean;
}) {
  if (birthday || timing.state === 'upcoming') {
    return <span className="calendar-card-date">{birthday ? '' : 'Старт '}<time dateTime={date}>{formatCalendarDate(date)}</time></span>;
  }
  if (timing.state === 'ended') return <span className="calendar-card-date">Завершилось</span>;
  const percent = Math.ceil(timing.remaining * 100);
  return (
    <span className="calendar-card-progress" data-urgent={timing.urgent || undefined}>
      <span className="calendar-card-timing-label">До <time dateTime={end}>{formatCalendarDate(end)}</time></span>
      <span className="sr-only">Осталось {percent}% времени{timing.urgent ? ', меньше трёх дней' : ''}</span>
      <span className="calendar-card-track" aria-hidden="true" style={{ '--remaining': `${timing.remaining * 100}%` } as CSSProperties} />
      {timing.urgent ? <HugeiconsIcon icon={AlertCircleIcon} size={13} aria-hidden="true" /> : null}
    </span>
  );
}
