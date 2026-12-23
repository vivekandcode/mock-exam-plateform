import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { forgotPasswordSchema, resetPasswordSchema } from '@mock-exam/validations';
import { authService } from '../../services/auth.service';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { OtpInput } from '../../components/ui/OtpInput';

type Step = 'email' | 'otp' | 'password' | 'success';

const RESEND_COOLDOWN_SECONDS = 30;

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    const msg = (error.response?.data as { message?: string } | undefined)?.message;
    if (msg) return msg;
  }
  return fallback;
}

export function ForgotPasswordPage() {
  const { t } = useTranslation();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setFieldErrors({});

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors({ email: parsed.error.issues[0]?.message ?? t('errors.generic') });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authService.forgotPassword(parsed.data);
      setEmail(parsed.data.email);
      setOtp('');
      setInfoMessage(result.message || t('authentication.otpSent'));
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setStep('otp');
    } catch (err) {
      setError(getErrorMessage(err, t('errors.generic')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return;
    setError(null);
    setInfoMessage(null);
    setIsResending(true);
    try {
      const result = await authService.forgotPassword({ email });
      setOtp('');
      setInfoMessage(result.message || t('authentication.otpSent'));
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(getErrorMessage(err, t('errors.generic')));
    } finally {
      setIsResending(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setFieldErrors({});

    if (!/^\d{6}$/.test(otp)) {
      setFieldErrors({ otp: t('authentication.otpInvalidLength') });
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.verifyResetOtp({ email, otp });
      setInfoMessage(t('authentication.otpVerified'));
      setStep('password');
    } catch (err) {
      setError(getErrorMessage(err, t('errors.generic')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setFieldErrors({});

    const parsed = resetPasswordSchema.safeParse({
      email,
      otp,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      if (nextErrors.otp) {
        setError(nextErrors.otp);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.resetPassword(parsed.data);
      setStep('success');
    } catch (err) {
      setError(getErrorMessage(err, t('errors.generic')));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">
        {step === 'email' && t('authentication.forgotPasswordTitle')}
        {step === 'otp' && t('authentication.verifyOtpTitle')}
        {step === 'password' && t('authentication.resetPasswordTitle')}
        {step === 'success' && t('authentication.passwordResetSuccessTitle')}
      </h1>

      <p className="mt-1 text-sm text-slate-600">
        {step === 'email' && t('authentication.forgotPasswordSubtitle')}
        {step === 'otp' && t('authentication.verifyOtpSubtitle', { email })}
        {step === 'password' && t('authentication.resetPasswordSubtitle')}
        {step === 'success' && t('authentication.passwordResetSuccessSubtitle')}
      </p>

      {error ? (
        <Alert variant="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {infoMessage && step !== 'success' ? (
        <Alert variant="success" className="mt-4">
          {infoMessage}
        </Alert>
      ) : null}

      {step === 'email' ? (
        <form onSubmit={handleRequestOtp} className="mt-6 space-y-4" noValidate>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            label={t('authentication.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            required
          />

          <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
            {isSubmitting ? t('common.loading') : t('authentication.sendOtp')}
          </Button>
        </form>
      ) : null}

      {step === 'otp' ? (
        <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              {t('authentication.enterOtpLabel')}
            </label>
            <OtpInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                if (fieldErrors.otp) {
                  setFieldErrors((prev) => ({ ...prev, otp: '' }));
                }
              }}
              disabled={isSubmitting}
              error={fieldErrors.otp}
            />
          </div>

          <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
            {isSubmitting ? t('common.loading') : t('authentication.verifyOtp')}
          </Button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setInfoMessage(null);
                setFieldErrors({});
                setStep('email');
              }}
              className="font-medium text-slate-600 hover:text-slate-900"
            >
              {t('authentication.changeEmail')}
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || isResending}
              className="font-medium text-indigo-600 hover:text-indigo-700 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              {isResending
                ? t('common.loading')
                : resendCooldown > 0
                  ? t('authentication.resendOtpIn', { seconds: resendCooldown })
                  : t('authentication.resendOtp')}
            </button>
          </div>
        </form>
      ) : null}

      {step === 'password' ? (
        <form onSubmit={handleResetPassword} className="mt-6 space-y-4" noValidate>
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            label={t('authentication.newPassword')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            required
          />

          <Input
            id="reset-confirm-password"
            type="password"
            autoComplete="new-password"
            label={t('authentication.confirmPassword')}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
            required
          />

          <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
            {isSubmitting ? t('common.loading') : t('authentication.resetPasswordAction')}
          </Button>
        </form>
      ) : null}

      {step === 'success' ? (
        <div className="mt-6">
          <Link to="/login">
            <Button type="button" size="lg" fullWidth>
              {t('authentication.backToLogin')}
            </Button>
          </Link>
        </div>
      ) : (
        <p className="mt-6 text-center text-sm text-slate-600">
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
            {t('authentication.backToLogin')}
          </Link>
        </p>
      )}
    </>
  );
}

