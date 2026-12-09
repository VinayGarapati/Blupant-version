import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Settings, Store } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function VendorAccountPage() {
  const navigate = useNavigate();
  const clearSession = useAuthStore((s) => s.clearSession);

  const { data } = useQuery({
    queryKey: ['vendor-me'],
    queryFn: () => unwrap(api.get('/vendors/me')),
  });

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    clearSession();
    navigate('/login', { replace: true });
  };

  return (
    <AppShell
      bottomNavRole="VENDOR"
      header={
        <AppBar
          title="Vendor account"
          backTo="/vendor"
          rightAction={
            <Link to="/settings" aria-label="Settings" className="w-12 h-12 inline-flex items-center justify-center rounded-md">
              <Settings className="w-5 h-5" />
            </Link>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="flex items-center gap-md">
          <div className="w-14 h-14 rounded-md bg-primary-container text-primary flex items-center justify-center">
            <Store className="w-7 h-7" />
          </div>
          <div>
            <h2 className="font-section text-section text-text">{data?.profile?.businessName || data?.user?.name}</h2>
            <span className="font-caption text-caption text-secondary">Verified equipment vendor</span>
          </div>
        </Card>

        <Card className="flex flex-col gap-xs">
          <span className="font-label text-label text-text">Business &amp; Payout Details</span>
          <span className="font-caption text-caption text-text-secondary">Address: {data?.profile?.addressLine}</span>
          <span className="font-caption text-caption text-text-secondary">Bank (masked): {data?.profile?.maskedBankAccount}</span>
          <span className="font-caption text-caption text-text-secondary">UPI: {data?.profile?.upiHandle}</span>
          <Button variant="outline" className="mt-sm" onClick={() => navigate('/support', { state: { bookingRef: 'Vendor bank update' } })}>
            Request bank detail change (Support)
          </Button>
        </Card>

        <Button variant="outline" onClick={handleLogout} className="text-error border-error/40">
          <LogOut className="w-4 h-4" /> Sign out
        </Button>
      </div>
    </AppShell>
  );
}

