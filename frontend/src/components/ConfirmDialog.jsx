// A glassmorphic confirmation popup for consequential actions.
import { useEffect, useRef, useState } from 'react';
import { Spinner } from './Feedback';

export default function ConfirmDialog({
  open, title, message, confirmLabel = 'Confirm', danger = false,
  askReason = false, busy = false, error, onConfirm, onClose,
}) {
  const [reason, setReason] = useState('');
  const dialogRef = useRef(null);

  useEffect(() => {
    if (open) {
      setReason('');
      dialogRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#002247]/45 p-4 backdrop-blur-sm"
      onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="glass-panel w-full max-w-md bg-white/95 p-6 outline-none"
      >
        <h2 id="confirm-title" className="font-display text-2xl font-semibold text-[#00366f]">{title}</h2>
        {message && <p className="mt-2 text-sm leading-relaxed text-[#475a6b]">{message}</p>}
        {askReason && (
          <div className="mt-4">
            <label htmlFor="confirm-reason" className="label">Reason (optional)</label>
            <textarea
              id="confirm-reason"
              className="input"
              rows={3}
              maxLength={255}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        )}
        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>Go back</button>
          <button
            type="button"
            className={danger ? 'btn-danger' : 'btn-primary'}
            disabled={busy}
            onClick={() => onConfirm(reason.trim() || null)}
          >
            {busy && <Spinner className="h-4 w-4" />} {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
