import { FlaskConical } from 'lucide-react';

interface DemoBadgeProps {
  label?: string;
  title?: string;
  className?: string;
}

export function DemoBadge({
  label = 'Demo data',
  title = 'Fallback demo data shown because the backend endpoint does not exist yet.',
  className = '',
}: DemoBadgeProps) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 ${className}`}
    >
      <FlaskConical className="h-3 w-3 shrink-0" />
      {label}
    </span>
  );
}
