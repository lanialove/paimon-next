import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight02Icon, Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { motion, useReducedMotion } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { Skeleton } from '../components/Skeleton';
import { tapMotion } from '../components/siteMotion';
import type { WordPair } from './homeDaily';
import { formatMessages } from './insightsAnalytics';
import { formatLoreDay } from './loreTimeline';

const storageKey = 'paimon:daily-quiz';

function readAnswers(day: string, pairs: WordPair[]): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (saved?.day === day && Array.isArray(saved.answers) &&
      saved.answers.every((word: unknown, i: number) => pairs[i]?.some(node => node.word === word))) {
      return saved.answers;
    }
  } catch { /* Storage is optional. */ }
  return [];
}

export function QuizSkeleton() {
  return <>
    <Skeleton className="quiz-progress" width="12rem" height={22} />
    <div className="quiz-pair" aria-hidden="true">
      <Skeleton shape="circle" /><span /><Skeleton shape="circle" />
    </div>
    <div className="quiz-action"><Skeleton shape="pill" width="12rem" height={46} /></div>
  </>;
}

function winner([left, right]: WordPair) {
  return left.count > right.count ? left.word : right.word;
}

export function HomeQuiz({ pairs, period, day }: { pairs: WordPair[]; period: string; day: string }) {
  const reduced = useReducedMotion();
  const [answers, setAnswers] = useState(() => readAnswers(day, pairs));
  const [round, setRound] = useState(() => Math.min(answers.length, pairs.length - 1));
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');
  const first = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  if (!pairs.length) return <InlineState kind="empty" title="На карте чата пока мало слов для игры" />;
  const pair = pairs[round];
  const answer = answers[round];
  const correct = winner(pair);
  const score = answers.filter((word, i) => word === winner(pairs[i])).length;
  const complete = answers.length === pairs.length;
  const result = 'Paimon, ' + formatLoreDay(day) + ' — ' + score + ' из ' + pairs.length +
    '\nЧто чаще писали в чате?\n' + new URL('/#quiz', window.location.origin).href;

  function choose(word: string) {
    if (answer) return;
    const updated = [...answers, word];
    setAnswers(updated);
    try { localStorage.setItem(storageKey, JSON.stringify({ day, answers: updated })); } catch { /* In memory only. */ }
    requestAnimationFrame(() => next.current?.focus({ preventScroll: true }));
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(result);
      setCopy('done');
    } catch { setCopy('failed'); }
  }

  return <>
    <p className="quiz-progress">
      {complete ? 'Верных ответов ' + score + ' из ' + pairs.length : 'Раунд ' + (round + 1) + ' из ' + pairs.length}
      <span className="quiz-outcomes" aria-hidden="true">
        {pairs.map((pair, i) => <span key={i} data-result={answers[i] ? (winner(pair) === answers[i] ? 'win' : 'miss') : undefined}
          data-current={i === round} />)}
      </span>
    </p>
    <div className="quiz-pair" role="group" aria-labelledby="quiz-title">
      {pair.map(({ word, count }, i) => <motion.button key={i} ref={i === 0 ? first : undefined}
        className="quiz-word" aria-disabled={!!answer} onClick={() => choose(word)}
        data-outcome={answer && (correct === word ? 'winner' : 'loser')}
        whileHover={answer || reduced ? undefined : { scale: 1.045 }} {...tapMotion(reduced, !!answer)}>
        <motion.span key={word} className="quiz-choice" data-long={word.length > 10} initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }} transition={{ duration: .24 }}>
          {word}
          {answer && <span className="quiz-count">{formatMessages(count)}</span>}
        </motion.span>
      </motion.button>)}
      <span className="quiz-or" aria-hidden="true">или</span>
    </div>
    <div className="quiz-action" aria-live="polite" aria-atomic="true">
      {answer ? <>
        <span>{answer === correct ? 'Верно!' : 'Чаще писали «' + correct + '».'}
          {complete && ' Завтра новые слова.'}</span>
        <span className="sr-only">{pair.map(item => item.word + ' — ' + formatMessages(item.count)).join(', ')}.
          Верных ответов {score} из {pairs.length}</span>
        {complete ? <button className="button button-light" onClick={copyResult} ref={next}>
          <HugeiconsIcon icon={copy === 'done' ? Tick02Icon : Copy01Icon} size={18} />
          {copy === 'done' ? 'Результат скопирован' : 'Скопировать результат'}
        </button> : <button className="button button-light" ref={next} onClick={() => {
          setRound(round + 1);
          requestAnimationFrame(() => first.current?.focus({ preventScroll: true }));
        }}>
          Следующая пара <HugeiconsIcon icon={ArrowRight02Icon} size={18} />
        </button>}
        {copy === 'failed' && <textarea aria-label="Скопируйте результат вручную" readOnly value={result} onFocus={e => e.currentTarget.select()} />}
      </> : <span>Выберите одно из двух слов</span>}
    </div>
    <div className="quiz-source">
      <Link to={answer ? '/insights?word=' + encodeURIComponent(correct) : '/insights'}>Карта чата</Link>
      <span>{period}</span>
    </div>
  </>;
}
