import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { useToast } from '../../context/toastContextValue';
import { parseApiError } from '../../utils/format';

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(64, 'Password must not exceed 64 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const token = searchParams.get('token')?.trim() ?? '';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setErrorMsg(null);
    try {
      await authApi.resetPassword({
        token,
        newPassword: values.newPassword,
      });
      showToast('Password reset successful. Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setErrorMsg(parseApiError(err).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#EFF1FF] p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-[#FFFEFF] p-6 shadow-xl sm:p-8">
        <div className="mb-4 flex items-center gap-2.5">
          <KeyRound className="h-6 w-6 text-brand-700" />
          <h1 className="text-xl font-bold text-slate-900">Reset Password</h1>
        </div>
        <p className="text-sm text-slate-500">
          Set a new password (8 to 64 characters) to complete your password reset.
        </p>

        {!token && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            This reset link is invalid or missing its token. Request a new reset link to continue.
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        {token && (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
            <FormField label="New Password" required error={errors.newPassword?.message}>
              <input
                type="password"
                autoComplete="new-password"
                {...register('newPassword')}
                className="input-field"
              />
            </FormField>

            <FormField label="Confirm New Password" required error={errors.confirmPassword?.message}>
              <input
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
                className="input-field"
              />
            </FormField>

            <Button type="submit" disabled={isSubmitting} className="w-full py-2.5">
              {isSubmitting ? 'Resetting...' : 'Reset Password'}
            </Button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link
            to={token ? '/login' : '/forgot-password'}
            className="text-xs font-semibold text-brand-700 hover:underline"
          >
            {token ? 'Return to Sign In' : 'Request a new reset link'}
          </Link>
        </div>
      </div>
    </div>
  );
}