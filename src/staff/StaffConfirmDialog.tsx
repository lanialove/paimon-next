import { ModalDialog } from '../components/ModalDialog';

export type StaffConfirmState = {
  title: string;
  description?: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
};

export function StaffConfirmDialog({
  state,
  busy = false,
  onClose,
}: {
  state: StaffConfirmState | null;
  busy?: boolean;
  onClose: () => void;
}) {
  if (!state) return null;
  return (
    <ModalDialog label={state.title} onClose={() => { if (!busy) onClose(); }}>
      <div className="staff-delete-dialog">
        <h2>{state.title}</h2>
        {state.description && <p>{state.description}</p>}
        <div className="staff-delete-actions">
          <button
            className="staff-secondary-button"
            disabled={busy}
            type="button"
            autoFocus
            onClick={onClose}
          >
            Отмена
          </button>
          <button
            className="staff-danger-button"
            disabled={busy}
            type="button"
            onClick={() => {
              const action = state.onConfirm;
              onClose();
              void action();
            }}
          >
            {state.confirmLabel ?? 'Подтвердить'}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
