import React, { useEffect } from 'react';
import { CloseIcon } from '../../icons/Icons';

let activeModalLockCount = 0;

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'sm:max-w-md',
  footer,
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

  // Lock background page scroll while modal sheet is open (ref-counted for nested modals)
  useEffect(() => {
    if (!open) return;
    activeModalLockCount += 1;
    if (activeModalLockCount === 1) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    }
    return () => {
      activeModalLockCount = Math.max(0, activeModalLockCount - 1);
      if (activeModalLockCount === 0) {
        document.documentElement.style.overflow = '';
        document.body.style.overflow = '';
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-black/40 animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${maxWidthClass} max-h-[92dvh] sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-xl bg-surface border border-border shadow-floating overflow-hidden animate-sheet-in`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-8 h-1 rounded-full bg-border-strong" />
        </div>

        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-border shrink-0">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-fg truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs text-fg-muted mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 -mr-1 -mt-0.5 rounded-md flex items-center justify-center text-fg-muted hover:text-fg hover:bg-surface-container transition-colors shrink-0"
            aria-label="Close"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 ${
            footer ? '' : 'pb-safe'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-border bg-surface px-5 py-3 pb-safe">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
