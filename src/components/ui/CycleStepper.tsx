import { Check } from 'lucide-react';

export interface CycleStep {
  key: string;
  label: string;
  detail?: string;
  state: 'done' | 'active' | 'pending';
}

interface CycleStepperProps {
  steps: CycleStep[];
}

export function CycleStepper({ steps }: CycleStepperProps) {
  return (
    <ol className="space-y-3" aria-label="Cycle progress">
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        return (
          <li key={step.key} className="relative flex gap-3">
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute left-3.5 top-7 h-[calc(100%-0.75rem)] w-0.5 ${
                  step.state === 'done'
                    ? 'bg-brand-600 dark:bg-brand-500'
                    : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            )}

            <div
              className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                step.state === 'done'
                  ? 'bg-brand-600 text-[var(--brand-on-primary)]'
                  : step.state === 'active'
                    ? 'border-2 border-accent-600 bg-accent-50 text-accent-700 dark:border-accent-400 dark:bg-accent-950/60 dark:text-accent-300'
                    : 'border border-slate-300 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              {step.state === 'done' ? <Check className="h-3.5 w-3.5" /> : idx + 1}
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex items-center gap-2">
                <span
                  className={`text-sm font-semibold ${
                    step.state === 'pending'
                      ? 'text-slate-500 dark:text-slate-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {step.label}
                </span>
                {step.state === 'active' && (
                  <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-700 dark:bg-accent-900/50 dark:text-accent-300">
                    Current
                  </span>
                )}
              </div>
              {step.detail && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{step.detail}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
