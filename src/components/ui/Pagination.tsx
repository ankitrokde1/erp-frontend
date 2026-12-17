import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageMeta } from '../../types/erp';
import { Button } from './Button';

interface PaginationProps {
  page?: PageMeta;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({ page, onPageChange }: PaginationProps) {
  if (!page || page.totalPages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <span>
        Page <strong className="text-slate-900 dark:text-white">{page.number + 1}</strong> of{' '}
        <strong className="text-slate-900 dark:text-white">{page.totalPages}</strong> (
        {page.totalElements} records)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page.number <= 0}
          onClick={() => onPageChange(page.number - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          Prev
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page.number + 1 >= page.totalPages}
          onClick={() => onPageChange(page.number + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
