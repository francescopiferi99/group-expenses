import React, { useEffect, useRef, useState } from 'react';
import { CheckIcon } from '../../icons/Icons';
import { SUPPORTED_CURRENCIES } from '../../utils/currency';

interface CurrencyPickerProps {
  value: string;
  baseCurrency?: string;
  onChange: (nextCode: string) => void;
  compact?: boolean;
}

export const CurrencyPicker: React.FC<CurrencyPickerProps> = ({
  value,
  baseCurrency,
  onChange,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [open]);

  const current =
    SUPPORTED_CURRENCIES.find((c) => c.code === value) ?? SUPPORTED_CURRENCIES[0];

  const orderedCurrencies = baseCurrency
    ? [
        ...SUPPORTED_CURRENCIES.filter((c) => c.code === baseCurrency),
        ...SUPPORTED_CURRENCIES.filter((c) => c.code !== baseCurrency),
      ]
    : SUPPORTED_CURRENCIES;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full inline-flex items-center justify-between gap-2 rounded-lg border font-medium transition-colors select-none ${
          compact ? 'h-9 px-2.5 text-xs' : 'h-[2.6rem] sm:h-10 px-3 text-base sm:text-sm'
        } ${
          open
            ? 'border-primary bg-surface text-fg'
            : 'border-border bg-surface hover:border-border-strong text-fg'
        }`}
      >
        <span className="truncate">{current.code}</span>
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-fg-muted shrink-0"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-full mt-1 z-30 w-56 rounded-xl bg-surface border border-border shadow-floating p-1 max-h-60 overflow-y-auto overscroll-contain"
        >
          {orderedCurrencies.map((c) => {
            const selected = c.code === value;
            return (
              <button
                key={c.code}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(c.code);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors ${
                  selected
                    ? 'bg-surface-container text-fg font-semibold'
                    : 'hover:bg-surface-container text-fg'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium w-8 shrink-0">{c.code}</span>
                  <span className="text-xs text-fg-muted truncate">{c.name}</span>
                </div>
                {selected && <CheckIcon size={13} className="text-fg shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
