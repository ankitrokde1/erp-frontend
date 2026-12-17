import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
          <div
            className={`rounded-xl p-2 ${
              variant === 'danger'
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                : 'bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="pt-0.5 leading-relaxed">{message}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button type="button" variant="secondary" disabled={loading} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant={variant} disabled={loading} onClick={onConfirm}>
            {loading ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
