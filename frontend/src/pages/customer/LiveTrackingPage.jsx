import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SimulatedMap } from '../../components/maps/SimulatedMap';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { getSocket } from '../../services/socket';

export default function LiveTrackingPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const { data, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
    refetchInterval: 4000,
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('join:booking', bookingId);
    const refresh = () => refetch();
    socket.on('provider.location.updated', refresh);
    socket.on('provider.arrived', refresh);
    return () => {
      socket.off('provider.location.updated', refresh);
      socket.off('provider.arrived', refresh);
    };
  }, [bookingId, refetch]);

  const booking = data?.booking;
  const loc = data?.latestLocation;

  useEffect(() => {
    if (booking?.status === 'AWAITING_START_OTP' || booking?.status === 'PROVIDER_ARRIVED') {
      navigate(`/customer/bookings/${bookingId}/start-otp`, { replace: true });
    }
  }, [booking?.status, bookingId, navigate]);

  return (
    <AppShell header={<AppBar title="Live tracking" backTo={-1} showHelp />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-md">
          <SimulatedMap
            providerCoords={loc?.coordinates || [78.415, 17.428]}
            destinationCoords={booking?.addressSnapshot?.coordinates || [78.4071, 17.4326]}
            etaMinutes={loc?.etaMinutes || 9}
            distanceRemainingKm={loc?.distanceRemainingKm || 2.1}
            lastUpdatedAt={loc?.recordedAt}
            destinationLabel={`${booking?.addressSnapshot?.line1 || 'Jubilee Hills'}, ${booking?.addressSnapshot?.area || 'Hyderabad'}`}
          />

          <Card className="flex flex-col gap-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label text-text">
                {booking?.assignedProviderId?.name || 'Assigned Provider'}
              </span>
              <StatusChip status={booking?.status || 'PROVIDER_EN_ROUTE'} />
            </div>
            <p className="font-caption text-caption text-text-secondary">
              Text fallback: Partner is en route to {booking?.addressSnapshot?.area || 'your location'} (Booking {booking?.bookingRef}).
            </p>
          </Card>
        </div>

        <Button onClick={() => navigate(`/customer/bookings/${bookingId}/start-otp`)} className="w-full">
          <KeyRound className="w-4 h-4" />
          View Start Service OTP
        </Button>
      </div>
    </AppShell>
  );
}

