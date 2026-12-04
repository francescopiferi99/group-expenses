import React from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: SegmentedControlProps<T>): React.ReactElement {
  const heightClass = size === 'sm' ? 'h-7 text-xs' : 'h-8 text-[13px]';

  return (
    <div
      role="group"
      className="w-full inline-flex p-0.5 rounded-lg bg-surface-container border border-border"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 ${heightClass} px-2.5 rounded-[6px] inline-flex items-center justify-center gap-1.5 font-medium transition-all ${
              selected
                ? 'bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            {opt.icon}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
