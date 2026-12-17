import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Mail } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { parseApiError } from '../../utils/format';

const forgotSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotFormValues) => {
    setErrorMsg(null);
    setDoneMsg(null);
    try {
      const res = await authApi.forgotPassword({ email: values.email.trim() });
      setDoneMsg(res.data.message);
    } catch (err) {
      setErrorMsg(parseApiError(err).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#EFF1FF] p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-[#FFFEFF] p-6 shadow-xl sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Forgot Password</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your registered email to receive a 15-minute password reset link.
        </p>

        {doneMsg && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {doneMsg}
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

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          <FormField label="Email Address" required error={errors.email?.message}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                placeholder="you@company.com"
                {...register('email')}
                className="input-field h-10 pl-10"
              />
            </div>
          </FormField>

          <Button type="submit" disabled={isSubmitting} className="w-full py-2.5">
            {isSubmitting ? 'Sending...' : 'Send Reset Instructions'}
          </Button>
        </form>

        <Link
          to="/login"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
