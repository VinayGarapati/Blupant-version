import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, WifiOff } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Primitives';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export function routeForUser(user) {
  if (!user) return '/language';
  if (user.isInternalStaff && user.staffPermissions?.length) return '/demo-crm';
  if (user.role === 'PROVIDER') {
    return user.approvalStatus === 'APPROVED' ? '/provider' : '/partner-status';
  }
  if (user.role === 'VENDOR') {
    return user.approvalStatus === 'APPROVED' ? '/vendor' : '/partner-status';
  }
  return '/customer';
}

export default function SplashPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);
  const [status, setStatus] = useState('loading');

  const checkSession = async () => {
    setStatus('loading');
    try {
      const res = await api.post('/auth/refresh');
      const { accessToken, user } = res.data.data;
      setSession({ accessToken, user });
      navigate(routeForUser(user), { replace: true });
    } catch (err) {
      if (!err.response && err.code === 'ERR_NETWORK') {
        setStatus('offline');
        return;
      }
      clearSession();
      const langSet = window.localStorage.getItem('blupant_lang_chosen');
      navigate(langSet ? '/login' : '/language', { replace: true });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      checkSession();
    }, 350);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppShell bgClass="bg-surface">
      <div className="flex-1 flex flex-col justify-between px-lg py-xl min-h-[780px]">
        <div className="flex justify-end">
          <span className="px-md py-xs rounded-pill bg-background border border-border font-caption text-caption text-text-secondary">
            Blupant Demo Prototype
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center gap-xl text-center">
          <div className="w-20 h-20 rounded-xl bg-primary-container flex items-center justify-center border border-border" aria-hidden="true">
            <svg className="w-10 h-10 text-primary" viewBox="0 0 40 40" fill="none">
              <path
                d="M20 34.5C20 34.5 7 26.2 7 15.8C7 11.4 10.4 8 14.7 8C17.2 8 19.4 9.2 20 11C20.6 9.2 22.8 8 25.3 8C29.6 8 33 11.4 33 15.8C33 26.2 20 34.5 20 34.5Z"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M20 15.5V23.5M16 19.5H24" stroke="#08766D" strokeWidth="2.25" strokeLinecap="round" />
            </svg>
          </div>
          <div className="flex flex-col items-center gap-sm">
            <h1 className="font-display text-display text-primary tracking-tight">Blupant</h1>
            <p className="font-body text-body text-text-secondary max-w-[260px]">
              Healthcare assistance &amp; care coordination
            </p>
          </div>
        </div>

        <footer className="pb-lg">
          {status === 'loading' ? (
            <div className="flex flex-col items-center gap-md" role="status" aria-live="polite">
              <span className="font-label text-label text-text-secondary">Checking your session...</span>
              <div className="w-40 h-1.5 rounded-pill bg-background overflow-hidden border border-border">
                <div className="w-1/2 h-full bg-primary rounded-pill animate-pulse" />
              </div>
              <Button variant="secondary" className="w-full mt-sm" onClick={() => navigate('/language')}>
                Continue to language setup
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-md">
              <div role="alert" className="flex items-start gap-md p-lg rounded-lg bg-warning-container text-warning border border-border">
                <WifiOff className="w-6 h-6 shrink-0" />
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label text-warning">Unable to connect</span>
                  <span className="font-caption text-caption text-text">
                    Check your connection and retry.
                  </span>
                </div>
              </div>
              <Button onClick={checkSession} className="w-full">
                <RefreshCw className="w-5 h-5" />
                Retry connection
              </Button>
            </div>
          )}
        </footer>
      </div>
    </AppShell>
  );
}

