import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { timesheetsApi } from '../../api/timesheets.api';
import { useToast } from '../../context/toastContextValue';
import type { TaskResponse } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { parseApiError } from '../../utils/format';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface QuickLogHoursModalProps {
  open: boolean;
  task: TaskResponse | null;
  onClose: () => void;
}

export function QuickLogHoursModal({ open, task, onClose }: QuickLogHoursModalProps) {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [workDate, setWorkDate] = useState(getLocalTodayIso());
  const [hoursLogged, setHoursLogged] = useState(1);
  const [billable, setBillable] = useState(true);
  const [workSummary, setWorkSummary] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const logMutation = useMutation({
    mutationFn: () =>
      timesheetsApi.log({
        taskId: task!.id,
        workDate,
        hoursLogged,
        billable,
        workSummary: workSummary.trim(),
      }),
    onSuccess: () => {
      showToast(`Logged ${hoursLogged}h on ${task?.taskKey || 'task'}`, 'success');
      qc.invalidateQueries({ queryKey: ['timesheets'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setFieldErrors({});
      setWorkSummary('');
      onClose();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  if (!task) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!workSummary.trim()) errs.workSummary = 'Work summary is required';
    if (hoursLogged < 0.25 || hoursLogged > 16) {
      errs.hoursLogged = 'Hours must be between 0.25 and 16.00';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      showToast(Object.values(errs)[0], 'error');
      return;
    }
    setFieldErrors({});
    logMutation.mutate();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Log Hours — ${task.taskKey}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <div className="font-semibold text-slate-900">{task.title}</div>
          <div className="mt-0.5 text-slate-500">
            {task.projectCode} • Currently logged: {task.loggedHours}h
            {task.estimatedHours != null ? ` / Est. ${task.estimatedHours}h` : ''}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Work Date" required error={fieldErrors.workDate}>
            <input
              type="date"
              required
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              className="input-field"
            />
          </FormField>
          <FormField label="Hours (0.25 – 16.00)" required error={fieldErrors.hoursLogged}>
            <input
              type="number"
              required
              min="0.25"
              max="16"
              step="0.25"
              value={hoursLogged}
              onChange={(e) => setHoursLogged(Number(e.target.value))}
              className="input-field"
            />
          </FormField>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={billable}
            onChange={(e) => setBillable(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Billable hours
        </label>

        <FormField label="Work Summary" required error={fieldErrors.workSummary}>
          <textarea
            rows={3}
            required
            maxLength={1000}
            placeholder="What did you work on?"
            value={workSummary}
            onChange={(e) => setWorkSummary(e.target.value)}
            className="input-field"
          />
        </FormField>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={logMutation.isPending}>
            {logMutation.isPending ? 'Logging...' : 'Log Work Hours'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
