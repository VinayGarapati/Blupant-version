import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Radar, RefreshCw } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { getSocket } from '../../services/socket';

export default function FindingProviderPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const { data, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
    refetchInterval: 4000,
  });

  const booking = data?.booking;

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('join:booking', bookingId);
    const onAssigned = () => refetch();
    socket.on('provider.assigned', onAssigned);
    socket.on('booking.status.updated', onAssigned);
    return () => {
      socket.off('provider.assigned', onAssigned);
      socket.off('booking.status.updated', onAssigned);
    };
  }, [bookingId, refetch]);

  useEffect(() => {
    if (!booking) return;
    if (booking.status === 'PROVIDER_ASSIGNED') {
      navigate(`/customer/bookings/${bookingId}/assigned`, { replace: true });
    }
  }, [booking, bookingId, navigate]);

  return (
    <AppShell header={<AppBar title="Finding provider" backTo="/customer/bookings" showHelp />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col items-center text-center gap-lg pt-lg">
          <div className="w-24 h-24 rounded-pill bg-primary-container border border-primary/20 flex items-center justify-center animate-pulse">
            <Radar className="w-12 h-12 text-primary" />
          </div>
          <div className="flex flex-col gap-xs">
            <StatusChip status={booking?.status || 'SEARCHING_PROVIDER'} />
            <h2 className="font-heading text-heading text-text mt-sm">
              {booking?.status === 'NO_PROVIDER_FOUND'
                ? 'No provider found nearby'
                : 'Finding an available provider'}
            </h2>
            <p className="font-body text-body text-text-secondary">
              {booking?.status === 'NO_PROVIDER_FOUND'
                ? 'A simulated full refund has been initiated to your original demo payment method.'
                : `Sharing your request with verified nearby partners for ${booking?.bookingRef || ''}.`}
            </p>
          </div>

          {booking?.status === 'NO_PROVIDER_FOUND' && (
            <Card className="w-full bg-success-container border-success/30 text-left">
              <span className="font-label text-label text-success block">Refund status: {booking.refundStatus}</span>
              <span className="font-caption text-caption text-text">
                {data?.refund?.refundRef || 'Full refund processed automatically'}
              </span>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-sm">
          <Button variant="secondary" onClick={() => refetch()} className="w-full">
            <RefreshCw className="w-4 h-4" />
            Refresh status
          </Button>
          {booking?.status !== 'NO_PROVIDER_FOUND' && (
            <Button
              variant="outline"
              className="text-error border-error/40"
              onClick={() => navigate(`/customer/bookings/${bookingId}/cancel`)}
            >
              Cancel booking
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

