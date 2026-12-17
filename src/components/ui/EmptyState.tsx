import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  message: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ message, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <Inbox className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
      <div className="text-sm font-medium text-slate-600 dark:text-slate-300">{message}</div>
      {description && (
        <p className="mt-1 max-w-md text-xs text-slate-400 dark:text-slate-500">{description}</p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
