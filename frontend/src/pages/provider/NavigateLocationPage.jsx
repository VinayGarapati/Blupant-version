import React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { PhoneCall } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SimulatedMap } from '../../components/maps/SimulatedMap';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function NavigateLocationPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['booking-detail', jobId],
    queryFn: () => unwrap(api.get(`/bookings/${jobId}`)),
  });

  const arriveMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/jobs/${jobId}/arrive`)),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Arrival confirmed. Ask customer for 4-digit start OTP.' });
      navigate(`/provider/jobs/${jobId}/start-otp`, { replace: true });
    },
  });

  const booking = data?.booking;

  return (
    <AppShell header={<AppBar title="Navigate to location" backTo="/provider" showHelp />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-md">
          <SimulatedMap
            destinationCoords={booking?.addressSnapshot?.coordinates || [78.4071, 17.4326]}
            destinationLabel={`${booking?.addressSnapshot?.line1 || 'Customer address'}, ${booking?.addressSnapshot?.area || 'Hyderabad'}`}
          />
          <Card className="flex items-center justify-between">
            <div>
              <span className="font-label text-label text-text block">{booking?.customerId?.name || 'Customer'}</span>
              <span className="font-caption text-caption text-text-secondary">
                {booking?.addressSnapshot?.line1}
              </span>
            </div>
            <Button
              variant="outline"
              className="min-h-[44px]"
              onClick={() => addToast({ tone: 'info', message: 'Masked call bridge active (demo).' })}
            >
              <PhoneCall className="w-4 h-4" /> Call
            </Button>
          </Card>
        </div>

        <div className="flex flex-col gap-sm">
          <Button loading={arriveMutation.isPending} onClick={() => arriveMutation.mutate()} className="w-full">
            I&apos;ve arrived
          </Button>
          <Button variant="outline" className="text-error border-error/40" onClick={() => navigate(`/provider/jobs/${jobId}/cancel`)}>
            Cancel job
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

