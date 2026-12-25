import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Phone, ShieldCheck } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatCurrency, formatDate, formatDateTime, parseApiError } from '../../utils/format';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(64, 'New password must not exceed 64 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from current password',
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'New passwords do not match',
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function ProfilePage() {
  const { user, clearSession, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState(user?.phone ?? '');

  const phoneMutation = useMutation({
    mutationFn: (phone: string) => authApi.updateMe({ phone: phone.trim() || undefined }),
    onSuccess: async () => {
      try {
        await refreshProfile();
      } catch (err) {
        showToast(
          `Contact phone was saved, but the profile could not be refreshed: ${parseApiError(err).message}`,
          'error',
        );
        return;
      }
      setEditingPhone(false);
      showToast('Contact phone updated.', 'success');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setErrorMsg(null);
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      showToast('Password changed. Please sign in again.', 'success');
      clearSession();
      navigate('/login', { replace: true });
    } catch (err) {
      setErrorMsg(parseApiError(err).message);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="My Profile & Security"
        subtitle="View your employee identity, assigned roles & permissions, and manage your password."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card p-6">
          <h2 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-white">
            Employee Profile
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Employee Code</dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                {user.employeeCode}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Full Name</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">{user.fullName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Email</dt>
              <dd className="truncate text-slate-800 dark:text-slate-200">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Phone</dt>
              <dd className="text-right">
                {editingPhone ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      phoneMutation.mutate(phoneInput);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="tel"
                      maxLength={20}
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="+91-9876543210"
                      className="input-field h-8 w-36 py-1 text-xs"
                    />
                    <Button size="sm" type="submit" disabled={phoneMutation.isPending}>
                      {phoneMutation.isPending ? 'Saving...' : 'Save'}
                    </Button>
                    <Button
                      size="sm"
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setEditingPhone(false);
                        setPhoneInput(user.phone ?? '');
                      }}
                    >
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <span className="inline-flex items-center gap-2 text-slate-800">
                    {user.phone || '—'}
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneInput(user.phone ?? '');
                        setEditingPhone(true);
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                    >
                      <Phone className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                  </span>
                )}
              </dd>
            </div>
            {user.branch ? (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Branch</dt>
                <dd className="text-slate-800">{user.branch}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Designation</dt>
              <dd className="text-slate-800 dark:text-slate-200">{user.designation || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Department</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {user.departmentName ? `${user.departmentName} (${user.departmentCode})` : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Employment Type</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {(user.employmentType || 'FULL_TIME').replace(/_/g, ' ')}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Reporting Manager</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {user.reportingManagerName || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Joining Date</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {formatDate(user.joiningDate)}
              </dd>
            </div>
            {user.exitDate && (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Exit Date</dt>
                <dd className="text-slate-800 dark:text-slate-200">{formatDate(user.exitDate)}</dd>
              </div>
            )}
            {user.monthlySalary != null && (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Monthly Gross Salary</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(user.monthlySalary)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Last Login</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {formatDateTime(user.lastLoginAt)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Account Created</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {formatDateTime(user.createdAt)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Status</dt>
              <dd className="flex gap-1.5">
                <Badge value={user.active ? 'ACTIVE' : 'INACTIVE'} />
                {user.locked && <Badge value="LOCKED" />}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Assigned Roles ({user.roles.length})
            </div>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {user.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                >
                  {role}
                </span>
              ))}
            </div>

            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Assigned Permissions ({user.permissions.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {user.permissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Change Password
            </h2>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField label="Current Password" required error={errors.currentPassword?.message}>
              <input
                type="password"
                autoComplete="current-password"
                {...register('currentPassword')}
                className="input-field"
              />
            </FormField>

            <FormField
              label="New Password (8–64 chars)"
              required
              error={errors.newPassword?.message}
            >
              <input
                type="password"
                autoComplete="new-password"
                {...register('newPassword')}
                className="input-field"
              />
            </FormField>

            <FormField
              label="Confirm New Password"
              required
              error={errors.confirmPassword?.message}
            >
              <input
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
                className="input-field"
              />
            </FormField>

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
