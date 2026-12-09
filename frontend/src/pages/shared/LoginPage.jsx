import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { Phone, ShieldCheck } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Primitives';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
});

const DEMO_ACCOUNTS = [
  { label: 'Priya (Customer)', phone: '9000000001' },
  { label: 'Arjun (Assistant)', phone: '9000000002' },
  { label: 'Ananya (Nurse)', phone: '9000000003' },
  { label: 'Kiran (Physio)', phone: '9000000004' },
  { label: 'CarePoint (Vendor)', phone: '9000000005' },
  { label: 'Pending Provider', phone: '9000000006' },
  { label: 'Pending Vendor', phone: '9000000007' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '' },
  });

  const onSubmit = async ({ phone }) => {
    setServerError('');
    try {
      const res = await api.post('/auth/request-otp', { phone, purpose: 'LOGIN' });
      addToast({ tone: 'success', message: '6-digit verification code dispatched (simulated).' });
      navigate('/verify-otp', {
        state: {
          phone,
          phoneMasked: res.data.data.phoneMasked,
          cooldown: res.data.data.resendCooldownSeconds || 30,
          demoAllowlisted: res.data.data.demoAllowlisted,
        },
      });
    } catch (err) {
      setServerError(err.response?.data?.error?.message || 'Unable to send OTP. Please try again.');
    }
  };

  return (
    <AppShell header={<AppBar title="Sign in" backTo="/language" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <span className="font-section text-section text-primary font-bold">Blupant</span>
            <h2 className="font-heading text-heading text-text">Enter your mobile number</h2>
            <p className="font-body text-body text-text-secondary">
              We will send a one-time verification code to sign in or create your customer account.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-md" noValidate>
            <div className="flex flex-col gap-xs">
              <label htmlFor="mobile-number" className="font-label text-label text-text">
                Mobile number <span className="text-error">*</span>
              </label>
              <div className="flex items-stretch rounded-md border border-control-border bg-surface overflow-hidden focus-within:ring-2 focus-within:ring-focus focus-within:border-primary">
                <span className="inline-flex items-center gap-xs px-md bg-background border-r border-border font-label text-label text-text">
                  <Phone className="w-4 h-4 text-primary" aria-hidden="true" />
                  +91
                </span>
                <input
                  id="mobile-number"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9000000001"
                  {...register('phone')}
                  className="flex-1 min-h-[52px] px-md border-0 bg-surface text-text font-body text-body tabular-nums focus:ring-0"
                />
              </div>
              {errors.phone && (
                <span role="alert" className="font-caption text-caption text-error">
                  {errors.phone.message}
                </span>
              )}
            </div>

            {serverError && (
              <div role="alert" className="p-md rounded-md bg-error-container text-error font-caption text-caption">
                {serverError}
              </div>
            )}

            <Button type="submit" loading={isSubmitting} className="w-full">
              Send OTP
            </Button>
          </form>

          {/* Discreet Partner & Staff entry points (no public role switcher) */}
          <div className="pt-md border-t border-border flex flex-col gap-sm">
            <div className="flex items-center justify-between text-caption font-caption text-text-secondary">
              <span>Join as a partner:</span>
              <div className="flex items-center gap-md">
                <Link to="/provider/onboarding" className="text-primary font-semibold hover:underline">
                  Provider application
                </Link>
                <Link to="/vendor/onboarding" className="text-secondary font-semibold hover:underline">
                  Vendor application
                </Link>
              </div>
            </div>
            <Link
              to="/staff-login"
              className="inline-flex items-center gap-xs font-caption text-caption text-text-secondary hover:text-primary"
            >
              <ShieldCheck className="w-4 h-4" />
              Internal Demo CRM &amp; Control Panel Login
            </Link>
          </div>
        </div>

        {/* Clearly labeled demo-only helper for testing different seeded roles via real OTP flow */}
        <details className="bg-surface border border-border rounded-lg p-md">
          <summary className="font-label text-label text-primary cursor-pointer">
            Demo seeded phone numbers (OTP: 123456)
          </summary>
          <p className="font-caption text-caption text-text-secondary mt-xs mb-sm">
            Tap any fictional demo account below to prefill its number, then verify via real OTP authentication.
          </p>
          <div className="flex flex-wrap gap-xs">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.phone}
                type="button"
                onClick={() => setValue('phone', acc.phone, { shouldValidate: true })}
                className="px-sm py-xs rounded-pill bg-background border border-border font-caption text-caption text-text hover:border-primary"
              >
                {acc.label}: {acc.phone}
              </button>
            ))}
          </div>
        </details>
      </div>
    </AppShell>
  );
}

