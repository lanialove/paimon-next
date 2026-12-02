import { useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import './modal-dialog.css';

type ModalDialogProps = {
  size?: 'regular' | 'wide' | 'expanded';
  labelledBy?: string;
  descriptionId?: string;
  label?: string;
  above?: ReactNode;
  overlay?: ReactNode;
  className?: string;
  surfaceRef?: Ref<HTMLElement>;
  onClose: () => void;
  children: ReactNode;
};

const ease = [0.22, 1, 0.36, 1] as const;

export function ModalDialog({
  size = 'regular', labelledBy, descriptionId, label, above, overlay, className = '', surfaceRef, onClose, children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef(false);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
      queueMicrotask(() => {
        if (document.querySelector('dialog[open]')) return;
        if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      });
    };
  }, []);

  return <motion.dialog
    ref={dialogRef}
    className={`modal-dialog modal-dialog--${size}`}
    aria-labelledby={labelledBy}
    aria-describedby={descriptionId}
    aria-label={labelledBy ? undefined : label ?? 'Диалог'}
    initial={reduced ? false : { opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: 0.16, ease } }}
    transition={{ duration: reduced ? 0 : 0.24, ease }}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onPointerDown={event => { backdropPress.current = event.target === event.currentTarget; }}
    onClick={event => {
      if (backdropPress.current && event.target === event.currentTarget) onClose();
      backdropPress.current = false;
    }}
  >
    <div className="modal-dialog__frame">
      <div className="modal-dialog__chrome">
        {above && <div className="modal-dialog__above">{above}</div>}
      </div>
      <motion.section
        ref={surfaceRef}
        className={`modal-dialog__surface surface-panel ${className}`.trim()}
        initial={reduced ? false : { scale: 0.97, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={reduced ? { scale: 1, y: 0 } : { scale: 0.985, y: 6 }}
        transition={{ duration: reduced ? 0 : 0.24, ease }}
      >
        {children}
        {overlay}
      </motion.section>
    </div>
  </motion.dialog>;
}
