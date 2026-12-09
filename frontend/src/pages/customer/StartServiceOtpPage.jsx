import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { getSocket } from '../../services/socket';

export default function StartServiceOtpPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const { data, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
    refetchInterval: 3000,
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('join:booking', bookingId);
    const onStarted = () => refetch();
    socket.on('service.started', onStarted);
    return () => socket.off('service.started', onStarted);
  }, [bookingId, refetch]);

  const booking = data?.booking;
  const otp = data?.serviceStartOtp;

  useEffect(() => {
    if (booking?.status === 'IN_PROGRESS') {
      navigate(`/customer/bookings/${bookingId}/in-progress`, { replace: true });
    }
  }, [booking?.status, bookingId, navigate]);

  return (
    <AppShell header={<AppBar title="Start service OTP" backTo={-1} showHelp />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col items-center text-center gap-lg">
          <StatusChip status={booking?.status || 'AWAITING_START_OTP'} />
          <div className="flex flex-col gap-xs">
            <h2 className="font-heading text-heading text-text">Share code upon arrival</h2>
            <p className="font-body text-body text-text-secondary">
              Share this 4-digit code only with your assigned provider when they arrive in person.
            </p>
          </div>

          <Card className="w-full bg-primary-container border-2 border-primary py-xl flex flex-col items-center gap-sm">
            <span className="font-caption text-caption text-text-secondary">Booking {booking?.bookingRef}</span>
            <span className="font-display text-display text-primary tracking-[0.3em] tabular-nums">
              {otp || '••••'}
            </span>
          </Card>

          <div className="p-md rounded-md bg-warning-container border border-warning/30 flex items-start gap-sm text-left">
            <ShieldAlert className="w-5 h-5 text-warning shrink-0 mt-0.5" />
            <span className="font-caption text-caption text-text">
              Never share this code over phone or notifications before the provider physically arrives.
            </span>
          </div>
        </div>

        <Button variant="secondary" onClick={() => refetch()} className="w-full">
          Check if service started
        </Button>
      </div>
    </AppShell>
  );
}

