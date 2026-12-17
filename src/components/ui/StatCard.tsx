import React from 'react';
import { CountUpNumber } from './Motion';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  numericValue?: number;
  formatter?: (val: number) => string;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  numericValue,
  formatter,
  sub,
  icon: Icon,
  color = 'text-brand-600 bg-brand-50 dark:text-brand-300 dark:bg-brand-900/40',
  onClick,
}: StatCardProps) {
  const cardCls = `surface-card p-5 transition ${
    onClick
      ? 'cursor-pointer hover:border-brand-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:border-brand-500'
      : ''
  }`;

  const renderedValue =
    typeof numericValue === 'number' ? (
      <CountUpNumber value={numericValue} formatter={formatter} />
    ) : (
      value
    );

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <div className={`rounded-xl p-2 ${color}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-white">
        {renderedValue}
      </div>
      {sub && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sub}</div>}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cardCls} w-full text-left`}>
        {content}
      </button>
    );
  }

  return <div className={cardCls}>{content}</div>;
}
