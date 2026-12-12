import { motion, useReducedMotion } from 'motion/react';
import { tapMotion, toolbarReveal } from '../components/siteMotion';
import { GameMark } from './CalendarGameMark';
import './game-picker.css';

export function CalendarGamePicker({ games, selectedGame, onSelect }: {
  games: string[];
  selectedGame: string;
  onSelect: (game: string) => void;
}) {
  const reduced = useReducedMotion();
  if (!games.length) return null;
  return (
    <motion.div className="calendar-game-picker" role="group" aria-label="Выбор игры" {...toolbarReveal(reduced, 0)}>
      {games.map(game => (
        <motion.button
          key={game}
          type="button"
          className={'calendar-game-choice' + (selectedGame === game ? ' is-selected' : '')}
          aria-pressed={selectedGame === game}
          onClick={() => onSelect(game)}
          {...tapMotion(reduced)}
        >
          <GameMark name={game} />
          <span>{game}</span>
        </motion.button>
      ))}
    </motion.div>
  );
}
