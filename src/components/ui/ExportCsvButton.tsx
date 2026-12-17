import { Download } from 'lucide-react';
import { Button } from './Button';

type CsvCell = string | number | boolean | null | undefined;

interface ExportCsvButtonProps {
  filename: string;
  headers: string[];
  rows: CsvCell[][];
  label?: string;
  disabled?: boolean;
}

function escapeCsvCell(val: CsvCell): string {
  const str = val === null || val === undefined ? '' : String(val);
  // Neutralize spreadsheet formula prefixes and wrap values containing delimiters/newlines
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function ExportCsvButton({
  filename,
  headers,
  rows,
  label = 'Export CSV',
  disabled = false,
}: ExportCsvButtonProps) {
  const handleExport = () => {
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];
    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={disabled || rows.length === 0}
      onClick={handleExport}
    >
      <Download className="h-3.5 w-3.5" />
      {label}
    </Button>
  );
}
