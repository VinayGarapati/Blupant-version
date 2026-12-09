import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function ConfirmCompletionPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
  });

  const confirmMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/bookings/${bookingId}/confirm-completion`)),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Booking completed! Thank you.' });
      queryClient.invalidateQueries({ queryKey: ['booking-detail', bookingId] });
      navigate(`/customer/bookings/${bookingId}/review`, { replace: true });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Could not confirm completion' });
    },
  });

  const booking = data?.booking;

  return (
    <AppShell header={<AppBar title="Confirm completion" backTo="/customer/bookings" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col gap-lg">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-heading text-text">Service summary</h2>
            <StatusChip status={booking?.status || 'COMPLETION_REQUESTED'} />
          </div>

          <Card className="flex flex-col gap-sm">
            <span className="font-label text-label text-text">Provider: {booking?.assignedProviderId?.name}</span>
            <span className="font-caption text-caption text-text-secondary">Booking {booking?.bookingRef}</span>
            {booking?.completionNotes && (
              <p className="font-body text-body text-text bg-background p-md rounded-md border border-border">
                Provider note: {booking.completionNotes}
              </p>
            )}
          </Card>

          <p className="font-caption text-caption text-text-secondary">
            Partner earnings are released only after your confirmation. If anything is unresolved, report an issue instead.
          </p>
        </div>

        <div className="flex flex-col gap-sm">
          <Button loading={confirmMutation.isPending} onClick={() => confirmMutation.mutate()} className="w-full">
            <CheckCircle2 className="w-5 h-5" />
            Confirm service completion
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              navigate('/support', { state: { bookingId, bookingRef: booking?.bookingRef } })
            }
          >
            Report an issue
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

