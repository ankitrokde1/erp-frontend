import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, useReducedMotion } from 'framer-motion';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { parseApiError } from '../../utils/format';

const REMEMBERED_EMAIL_KEY = 'veridoxa_remembered_email';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
  const [rememberMe, setRememberMe] = useState(Boolean(savedEmail));
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: savedEmail, password: '' },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    const trimmedEmail = values.email.trim();
    if (rememberMe) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }

    try {
      await login({ email: trimmedEmail, password: values.password });
      showToast('Welcome back!', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(parseApiError(err).message);
    }
  };

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="grid min-h-screen w-full bg-[#FFFEFF] md:grid-cols-2"
    >
      {/* Left Artistic Gradient Panel */}
      <div className="relative flex min-h-[240px] flex-col justify-between overflow-hidden bg-[#925FE2] p-8 sm:p-12 lg:p-16 md:min-h-screen">
          {/* Flowing organic gradient waves */}
          <svg
            aria-hidden="true"
            viewBox="0 0 500 600"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="login-bg-base" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F5C79D" />
                <stop offset="48%" stopColor="#A974E8" />
                <stop offset="100%" stopColor="#7C47D8" />
              </linearGradient>
              <linearGradient id="login-wave-1" x1="15%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#7C47D8" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#B88DF2" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id="login-wave-2" x1="0%" y1="20%" x2="100%" y2="90%">
                <stop offset="0%" stopColor="#F7CE9E" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#D6A4E6" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#925FE2" stopOpacity="0.88" />
              </linearGradient>
            </defs>
            <rect width="500" height="600" fill="url(#login-bg-base)" />
            <path
              d="M-30,190 C90,145 140,260 270,220 C395,180 410,60 530,90 L530,630 L-30,630 Z"
              fill="url(#login-wave-1)"
            />
            <path
              d="M120,-30 C165,95 295,140 245,265 C195,390 45,390 -30,520 L-30,-30 Z"
              fill="url(#login-wave-2)"
              opacity="0.72"
            />
            <path
              d="M-30,420 C110,485 260,445 365,335 C445,250 475,260 530,275 L530,630 L-30,630 Z"
              fill="#F3C39B"
              opacity="0.48"
            />
          </svg>

          {/* Brand mark */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/95 font-display text-sm font-extrabold text-[#23153D] shadow-sm">
              V
            </div>
            <span className="font-display text-sm font-bold tracking-wide text-white/95 drop-shadow-sm">
              Veridoxa ERP
            </span>
          </div>

          {/* Welcome Headline */}
          <div className="relative z-10 my-auto py-6 md:py-0">
            <h2 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-white drop-shadow-sm sm:text-[42px]">
              Welcome
              <br />
              Back!
            </h2>
            <p className="mt-3 max-w-[260px] text-xs font-medium leading-relaxed text-white/90 sm:text-sm">
              Sign in to manage projects, people operations, timesheets, and billing.
            </p>
          </div>

          <div className="relative z-10 hidden text-[11px] font-medium text-white/80 md:block">
            Enterprise Resource &amp; Delivery Suite
          </div>
        </div>

        {/* Right Clean Form Panel */}
        <div className="flex flex-col justify-center bg-[#FFFEFF] p-8 sm:p-12 lg:p-16">
          <div className="mx-auto w-full max-w-md">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Login
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Welcome back! Please login to your account.
            </p>

            {serverError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
              <FormField label="Work Email" required error={errors.email?.message}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="admin@company.com"
                    {...register('email')}
                    className="input-field h-10 pl-10"
                  />
                </div>
              </FormField>

              <FormField label="Password" required error={errors.password?.message}>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    {...register('password')}
                    className="input-field h-10 pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </FormField>

              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#925FE2] focus:ring-[#925FE2]"
                  />
                  Remember Me
                </label>

                <Link
                  to="/forgot-password"
                  className="font-semibold text-slate-500 transition hover:text-[#925FE2] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 h-11 w-full rounded-md bg-[#925FE2] text-sm font-semibold text-white shadow-sm hover:bg-[#7A44D1]"
              >
                {isSubmitting ? 'Signing in...' : 'Login'}
              </Button>
            </form>

            <p className="mt-6 text-xs text-slate-500">
              New to Veridoxa?{' '}
              <span className="font-semibold text-slate-700">
                Contact your HR or System Admin for onboarding.
              </span>
            </p>
          </div>
        </div>
      </motion.div>
  );
}
