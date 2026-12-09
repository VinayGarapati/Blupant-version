import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Settings, ShieldCheck, Star } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function ProviderProfilePage() {
  const navigate = useNavigate();
  const clearSession = useAuthStore((s) => s.clearSession);

  const { data } = useQuery({
    queryKey: ['provider-me'],
    queryFn: () => unwrap(api.get('/providers/me')),
  });

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    clearSession();
    navigate('/login', { replace: true });
  };

  return (
    <AppShell
      bottomNavRole="PROVIDER"
      header={
        <AppBar
          title="Provider profile"
          rightAction={
            <Link to="/settings" aria-label="Settings" className="w-12 h-12 inline-flex items-center justify-center rounded-md">
              <Settings className="w-5 h-5" />
            </Link>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="flex flex-col gap-sm">
          <h2 className="font-section text-section text-text">{data?.user?.name || 'Provider'}</h2>
          <div className="flex items-center gap-md text-caption text-text-secondary">
            <span className="inline-flex items-center gap-1 text-secondary font-semibold">
              <ShieldCheck className="w-4 h-4" /> {data?.profile?.subtype || data?.user?.providerSubtype}
            </span>
            <span className="inline-flex items-center gap-1">
              <Star className="w-4 h-4 fill-warning text-warning" /> {data?.profile?.ratingAvg || 4.8}
            </span>
          </div>
        </Card>

        <Card className="flex flex-col gap-sm">
          <h3 className="font-label text-label text-text">Verified credentials &amp; payout account</h3>
          <span className="font-caption text-caption text-text-secondary">Aadhaar (masked): {data?.profile?.maskedAadhaar || 'XXXX-XXXX-1234'}</span>
          <span className="font-caption text-caption text-text-secondary">Bank (masked): {data?.profile?.maskedBankAccount || 'XXXX-5678'}</span>
          <span className="font-caption text-caption text-text-secondary">UPI: {data?.profile?.upiHandle || 'partner@demoupi'}</span>
          <Button
            variant="outline"
            className="mt-xs"
            onClick={() => navigate('/support', { state: { bookingRef: 'Bank change request' } })}
          >
            Request bank detail change (via Support)
          </Button>
        </Card>

        <Button variant="outline" onClick={handleLogout} className="text-error border-error/40">
          <LogOut className="w-4 h-4" /> Sign out
        </Button>
      </div>
    </AppShell>
  );
}

