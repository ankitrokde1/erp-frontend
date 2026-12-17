import React from 'react';

interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  required,
  error,
  hint,
  className = '',
  children,
}: FormFieldProps) {
  return (
    <div className={className}>
      <label className="label-text">
        {label}
        {required ? ' *' : ''}
      </label>
      {children}
      {error && (
        <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
      )}
      {!error && hint && <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{hint}</p>}
    </div>
  );
}
