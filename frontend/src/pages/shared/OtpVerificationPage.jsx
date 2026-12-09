import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, OtpInput } from '../../components/ui/Primitives';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { routeForUser } from './SplashPage';

export default function OtpVerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const addToast = useAuthStore((s) => s.addToast);

  const phone = location.state?.phone || '';
  const phoneMasked = location.state?.phoneMasked || `+91 ******${phone.slice(-4)}`;

  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(location.state?.cooldown ?? 30);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState(null);

  useEffect(() => {
    if (!phone) {
      navigate('/login', { replace: true });
      return;
    }
    api
      .get('/demo/otp-preview', { params: { phone, purpose: 'LOGIN' } })
      .then((res) => {
        if (res.data?.data?.otp) setDemoOtpHint(res.data.data.otp);
      })
      .catch(() => {});
  }, [phone, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/verify-otp', { phone, otp, purpose: 'LOGIN' });
      const data = res.data.data;
      if (data.isNewUser) {
        navigate('/create-account', {
          state: { phone, registrationToken: data.registrationToken },
          replace: true,
        });
        return;
      }
      setSession({ accessToken: data.accessToken, user: data.user });
      addToast({ tone: 'success', message: `Signed in as ${data.user.name}` });
      navigate(routeForUser(data.user), { replace: true });
    } catch (err) {
      setError(err.response?.data?.error?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    try {
      const res = await api.post('/auth/request-otp', { phone, purpose: 'LOGIN' });
      setCooldown(res.data.data.resendCooldownSeconds || 30);
      addToast({ tone: 'info', message: 'New OTP sent (simulated).' });
      const preview = await api.get('/demo/otp-preview', { params: { phone, purpose: 'LOGIN' } });
      if (preview.data?.data?.otp) setDemoOtpHint(preview.data.data.otp);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Could not resend OTP yet.');
    }
  };

  return (
    <AppShell header={<AppBar title="Verify OTP" backTo="/login" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <form onSubmit={handleVerify} className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <h2 className="font-heading text-heading text-text">Enter verification code</h2>
            <p className="font-body text-body text-text-secondary">
              Sent to <span className="font-semibold text-text tabular-nums">{phoneMasked}</span>{' '}
              <Link to="/login" className="text-primary font-label hover:underline ml-1">
                Edit number
              </Link>
            </p>
          </div>

          {demoOtpHint && (
            <div className="p-md rounded-md bg-primary-container border border-primary/30 flex items-center justify-between">
              <span className="font-caption text-caption text-text">
                Demo Mode Sandbox OTP: <strong className="font-label text-primary tabular-nums">{demoOtpHint}</strong>
              </span>
              <button
                type="button"
                onClick={() => setOtp(demoOtpHint)}
                className="font-caption text-caption font-semibold text-primary underline"
              >
                Autofill
              </button>
            </div>
          )}

          <OtpInput length={6} value={otp} onChange={setOtp} label="6-digit login OTP" />

          {error && (
            <div role="alert" className="p-md rounded-md bg-error-container text-error font-caption text-caption">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="font-caption text-caption text-text-secondary tabular-nums">
              {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Did not receive the code?'}
            </span>
            <button
              type="button"
              disabled={cooldown > 0}
              onClick={handleResend}
              className={`font-label text-label min-h-[48px] px-sm ${
                cooldown > 0 ? 'text-disabled-text cursor-not-allowed' : 'text-primary hover:underline'
              }`}
            >
              Resend OTP
            </button>
          </div>

          <Button type="submit" loading={loading} disabled={otp.length !== 6} className="w-full">
            Verify
          </Button>
        </form>
      </div>
    </AppShell>
  );
}

