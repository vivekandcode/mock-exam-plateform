import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { loginSchema, type LoginInput } from '@mock-exam/validations';
import { useAuth } from '../../store/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const user = await login(values);
      navigate(user.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true });
    } catch (error) {
      if (error instanceof AxiosError) {
        const msg = (error.response?.data as { message?: string } | undefined)?.message;
        setServerError(msg || t('errors.generic'));
      } else {
        setServerError(t('errors.generic'));
      }
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">{t('authentication.loginTitle')}</h1>
      <p className="mt-1 text-sm text-slate-600">{t('authentication.loginSubtitle')}</p>

      {serverError ? (
        <Alert variant="error" className="mt-4">
          {serverError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          label={t('authentication.email')}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          label={t('authentication.password')}
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            {t('authentication.forgotPassword')}
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('authentication.signIn')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {t('authentication.noAccount')}{' '}
        <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t('authentication.createAccount')}
        </Link>
      </p>
    </>
  );
}
