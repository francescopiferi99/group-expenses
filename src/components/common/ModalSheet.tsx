import React, { useEffect } from 'react';
import { CloseIcon } from '../../icons/Icons';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'sm:max-w-md',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-black/40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${maxWidthClass} max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-xl bg-surface border border-border shadow-floating overflow-hidden`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-8 h-1 rounded-full bg-border-strong" />
        </div>

        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-border">
          <div>
            <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
            {subtitle && (
              <p className="text-xs text-fg-muted mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 -mr-1 rounded-md flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-container transition-colors"
            aria-label="Close"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-5 py-4 pb-safe">{children}</div>
      </div>
    </div>
  );
};
