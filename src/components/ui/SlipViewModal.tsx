import { CheckCircle2, Download, Printer, RefreshCw } from 'lucide-react';
import { MONTH_NAMES } from '../../constants/enums';
import type { PayrollResponse } from '../../types/erp';
import { formatCurrency, formatDate } from '../../utils/format';
import { Badge } from './Badge';
import { Button } from './Button';
import { Modal } from './Modal';

interface SlipViewModalProps {
  slip: PayrollResponse | null;
  onClose: () => void;
  onDownloadPdf: (slip: PayrollResponse) => void;
  canManage?: boolean;
  mutating?: boolean;
  onRecalculate?: (slip: PayrollResponse) => void;
  onMarkPaid?: (slip: PayrollResponse) => void;
}

export function SlipViewModal({
  slip,
  onClose,
  onDownloadPdf,
  canManage = false,
  mutating = false,
  onRecalculate,
  onMarkPaid,
}: SlipViewModalProps) {
  if (!slip) {
    return (
      <Modal open={false} onClose={onClose} title="Pay Slip">
        <div />
      </Modal>
    );
  }

  const totalDeductions = slip.pfDeduction + slip.professionalTax + slip.unpaidLeaveDeduction;
  const earningsRows = [
    { label: 'Basic Salary', amount: slip.basicSalary },
    { label: 'House Rent Allowance (HRA)', amount: slip.hraAmount },
    { label: 'Special Allowance', amount: slip.specialAllowance },
  ];
  const deductionRows = [
    { label: 'Provident Fund (PF 12%)', amount: slip.pfDeduction },
    { label: 'Professional Tax', amount: slip.professionalTax },
    {
      label:
        slip.unpaidLeaveDays > 0
          ? `Unpaid Leave / LOP Deduction (${slip.unpaidLeaveDays}d)`
          : 'Unpaid Leave / LOP Deduction',
      amount: slip.unpaidLeaveDeduction,
    },
  ];

  return (
    <Modal open={!!slip} onClose={onClose} title="Pay Slip" size="lg">
      <div className="payslip-print-area space-y-5 text-sm">
        {/* Header Metadata Grid */}
        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300">
              {slip.slipNumber}
            </div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {slip.employeeName}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {slip.designation || 'Employee'} •{' '}
              <span className="font-mono">{slip.employeeCode}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs sm:text-right">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Pay Period</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {MONTH_NAMES[slip.payMonth - 1]} {slip.payYear}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {slip.presentDays} / {slip.workingDays} payable days
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Payment Status</div>
              <div className="mt-0.5 flex sm:justify-end">
                <Badge value={slip.status} />
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {slip.paidAt ? `Paid: ${formatDate(slip.paidAt)}` : 'Not yet settled'}
              </div>
              {slip.paymentReference && (
                <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  Ref: {slip.paymentReference}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Wages & Earnings */}
        <div>
          <h4 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Wages &amp; Earnings
          </h4>
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-2.5">Component</th>
                  <th className="px-4 py-2.5 text-right">This Pay</th>
                </tr>
              </thead>
              <tbody className="table-divide">
                {earningsRows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{row.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 dark:text-white">
                      {formatCurrency(row.amount, slip.currency)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold dark:bg-slate-800/60">
                  <td className="px-4 py-2.5 text-slate-900 dark:text-white">Gross Earnings</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-900 dark:text-white">
                    {formatCurrency(slip.grossSalary, slip.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Deductions */}
        <div>
          <h4 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Deductions
          </h4>
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-2.5">Component</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="table-divide">
                {deductionRows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{row.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-rose-700 dark:text-rose-400">
                      -{formatCurrency(row.amount, slip.currency)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold dark:bg-slate-800/60">
                  <td className="px-4 py-2.5 text-slate-900 dark:text-white">Total Deductions</td>
                  <td className="px-4 py-2.5 text-right font-mono text-rose-700 dark:text-rose-400">
                    -{formatCurrency(totalDeductions, slip.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals Summary */}
        <div className="space-y-1.5 rounded-2xl border border-brand-200/80 bg-brand-50/50 p-4 dark:border-brand-800/50 dark:bg-brand-950/30">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>Gross Earnings</span>
            <span className="font-mono font-semibold">
              {formatCurrency(slip.grossSalary, slip.currency)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-rose-700 dark:text-rose-400">
            <span>Total Deductions</span>
            <span className="font-mono font-semibold">
              -{formatCurrency(totalDeductions, slip.currency)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-brand-200/80 pt-2.5 dark:border-brand-800/50">
            <span className="font-display text-base font-bold text-slate-900 dark:text-white">
              Net Payment
            </span>
            <span className="font-display text-xl font-bold text-brand-700 dark:text-brand-300">
              {formatCurrency(slip.netSalary, slip.currency)}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            {canManage && slip.status === 'GENERATED' && onRecalculate && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={mutating}
                onClick={() => onRecalculate(slip)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Recalculate
              </Button>
            )}
            {canManage && slip.status === 'GENERATED' && onMarkPaid && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={mutating}
                onClick={() => onMarkPaid(slip)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Paid
              </Button>
            )}
          </div>
          <Button type="button" size="sm" onClick={() => onDownloadPdf(slip)}>
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </Button>
        </div>
      </div>
    </Modal>
  );
}
