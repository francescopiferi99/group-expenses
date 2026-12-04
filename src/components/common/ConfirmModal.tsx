import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { AlertTriangleIcon } from '../../icons/Icons';
import { ModalSheet } from './ModalSheet';

export interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  requireTypedText?: string;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  requireTypedText,
}) => {
  const { t, formatText } = useI18n();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTyped('');
    setBusy(false);
    setError(null);
  }, [open, requireTypedText]);

  const requiresMatch = Boolean(requireTypedText && requireTypedText.trim().length > 0);
  const matchesRequired =
    !requiresMatch || typed.trim() === (requireTypedText ?? '').trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchesRequired || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={title}
      maxWidthClass="sm:max-w-sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="px-3 py-2 rounded-lg bg-negative-bg text-negative-fg text-xs font-medium">
            {error}
          </div>
        )}

        <div className="flex items-start gap-3">
          {tone === 'danger' && (
            <div className="w-9 h-9 rounded-lg bg-negative-bg text-negative flex items-center justify-center shrink-0">
              <AlertTriangleIcon size={17} />
            </div>
          )}
          <p className="text-xs text-fg-muted leading-relaxed pt-0.5">{description}</p>
        </div>

        {requiresMatch && (
          <div>
            <label className="field-label">
              {formatText(t.confirmModal.typeToConfirm, {
                text: requireTypedText ?? '',
              })}
            </label>
            <input
              type="text"
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireTypedText}
              className="input-field"
            />
          </div>
        )}

        <div className="pt-1 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="btn-secondary"
          >
            {cancelLabel ?? t.confirmModal.cancel}
          </button>
          <button
            type="submit"
            disabled={busy || !matchesRequired}
            className={
              tone === 'danger'
                ? 'inline-flex items-center justify-center gap-1.5 h-[2.375rem] px-3.5 rounded-lg bg-negative text-white text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed'
                : 'btn-primary'
            }
          >
            {busy ? t.confirmModal.processing : confirmLabel ?? t.confirmModal.confirm}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
