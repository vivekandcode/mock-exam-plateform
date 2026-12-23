import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { registerSchema, type RegisterInput } from '@mock-exam/validations';
import { useAuth } from '../../store/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export function RegisterPage() {
  const { t } = useTranslation();
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      preferredLanguage: 'en',
    },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      await registerUser(values);
      navigate('/dashboard', { replace: true });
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
    <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">{t('authentication.registerTitle')}</h1>
      <p className="mt-1 text-sm text-slate-600">{t('authentication.registerSubtitle')}</p>

      {serverError ? (
        <Alert variant="error" className="mt-4">
          {serverError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="register-first-name"
            type="text"
            autoComplete="given-name"
            label={t('profile.firstName')}
            error={errors.firstName?.message}
            {...register('firstName')}
          />

          <Input
            id="register-last-name"
            type="text"
            autoComplete="family-name"
            label={t('profile.lastName')}
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          label={t('authentication.email')}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          id="register-password"
          type="password"
          autoComplete="new-password"
          label={t('authentication.password')}
          error={errors.password?.message}
          {...register('password')}
        />

        <Input
          id="register-confirm-password"
          type="password"
          autoComplete="new-password"
          label={t('authentication.confirmPassword')}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('authentication.createAccount')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {t('authentication.haveAccount')}{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t('authentication.signIn')}
        </Link>
      </p>
    </div>
  );
}
