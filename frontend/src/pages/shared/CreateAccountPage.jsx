import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, InputField } from '../../components/ui/Primitives';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  gender: z.enum(['MEN', 'WOMEN', 'OTHERS', 'PREFER_NOT_TO_SAY']),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'Please accept Terms and Privacy Policy to continue' }),
  }),
});

export default function CreateAccountPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const setSession = useAuthStore((s) => s.setSession);
  const [serverError, setServerError] = useState('');

  const phone = location.state?.phone || '';
  const registrationToken = location.state?.registrationToken || '';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      gender: 'PREFER_NOT_TO_SAY',
      acceptedTerms: false,
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await api.post('/auth/register', {
        phone,
        registrationToken,
        name: values.name,
        gender: values.gender,
        preferredLanguage: i18n.language || 'en',
        acceptedTerms: values.acceptedTerms,
      });
      const { accessToken, user } = res.data.data;
      setSession({ accessToken, user });
      navigate('/customer', { replace: true });
    } catch (err) {
      setServerError(err.response?.data?.error?.message || 'Registration failed.');
    }
  };

  return (
    <AppShell header={<AppBar title="Create account" backTo="/login" />}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl" noValidate>
        <div className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <h2 className="font-heading text-heading text-text">Complete your profile</h2>
            <p className="font-body text-body text-text-secondary">
              This creates your Customer account for booking healthcare assistance.
            </p>
          </div>

          <InputField
            label="Full name"
            required
            placeholder="e.g. Priya Sharma"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="flex flex-col gap-xs">
            <label htmlFor="gender-select" className="font-label text-label text-text">
              Gender
            </label>
            <select
              id="gender-select"
              {...register('gender')}
              className="w-full min-h-[52px] px-md rounded-md border border-control-border bg-surface font-body text-body text-text"
            >
              <option value="WOMEN">Women</option>
              <option value="MEN">Men</option>
              <option value="OTHERS">Others</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
          </div>

          <div className="flex flex-col gap-xs pt-sm">
            <label className="flex items-start gap-md cursor-pointer min-h-[48px]">
              <input
                type="checkbox"
                {...register('acceptedTerms')}
                className="mt-1 w-5 h-5 rounded border-control-border text-primary focus:ring-focus"
              />
              <span className="font-body text-body text-text">
                I agree to the Blupant Demo Terms of Use and Privacy Policy for healthcare coordination.
              </span>
            </label>
            {errors.acceptedTerms && (
              <span role="alert" className="font-caption text-caption text-error">
                {errors.acceptedTerms.message}
              </span>
            )}
          </div>

          {serverError && (
            <div role="alert" className="p-md rounded-md bg-error-container text-error font-caption text-caption">
              {serverError}
            </div>
          )}
        </div>

        <Button type="submit" loading={isSubmitting} className="w-full">
          Continue
        </Button>
      </form>
    </AppShell>
  );
}

