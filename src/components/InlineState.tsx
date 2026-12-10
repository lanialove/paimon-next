import { HugeiconsIcon } from '@hugeicons/react';
import { AlertCircleIcon, InboxIcon } from '@hugeicons/core-free-icons';
import { motion, useReducedMotion } from 'motion/react';
import { measureCard } from './measureCard';
import { emptyStateReveal, tapMotion } from './siteMotion';
import './inline-state.css';

export type InlineStateProps = {
  kind: 'error' | 'empty';
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  className?: string;
};

export function InlineState({
  kind,
  title,
  description,
  onRetry,
  retryLabel = 'Попробовать снова',
  compact = false,
  className,
}: InlineStateProps) {
  const reduced = useReducedMotion();
  const icon = kind === 'error' ? AlertCircleIcon : InboxIcon;
  const classes = ['inline-state', 'card-surface', className].filter(Boolean).join(' ');

  return (
    <motion.div
      ref={measureCard}
      className={classes}
      data-kind={kind}
      data-compact={compact || undefined}
      role={kind === 'error' ? 'alert' : 'status'}
      {...emptyStateReveal(reduced)}
    >
      <span className="inline-state-icon" aria-hidden="true">
        <HugeiconsIcon icon={icon} size={22} />
      </span>
      <div className="inline-state-copy">
        <p className="inline-state-title">{title}</p>
        {description && <p className="inline-state-text">{description}</p>}
      </div>
      {onRetry && (
        <motion.button
          type="button"
          className="button button-light inline-state-action"
          data-motion-control=""
          {...tapMotion(reduced)}
          onClick={onRetry}
        >
          {retryLabel}
        </motion.button>
      )}
    </motion.div>
  );
}
