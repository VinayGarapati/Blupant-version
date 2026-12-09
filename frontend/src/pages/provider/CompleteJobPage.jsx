import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function CompleteJobPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [notes, setNotes] = useState('Completed all requested assistance steps.');

  const { data } = useQuery({
    queryKey: ['booking-detail', jobId],
    queryFn: () => unwrap(api.get(`/bookings/${jobId}`)),
    refetchInterval: 4000,
  });

  const completeMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/jobs/${jobId}/complete`, { completionNotes: notes })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Completion submitted! Awaiting customer confirmation.' });
      queryClient.invalidateQueries({ queryKey: ['booking-detail', jobId] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Could not submit completion' });
    },
  });

  const booking = data?.booking;

  return (
    <AppShell header={<AppBar title="Complete job" backTo="/provider" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col gap-lg">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-heading text-text">Job wrap-up</h2>
            <StatusChip status={booking?.status || 'IN_PROGRESS'} />
          </div>

          {booking?.status === 'COMPLETION_REQUESTED' ? (
            <Card className="bg-warning-container border-warning/30 flex flex-col gap-sm">
              <span className="font-label text-label text-warning">Awaiting customer confirmation</span>
              <p className="font-body text-body text-text">
                Earnings are released into your available ledger balance once the customer confirms completion.
              </p>
            </Card>
          ) : booking?.status === 'COMPLETED' ? (
            <Card className="bg-success-container border-success/30 flex items-center gap-sm">
              <CheckCircle2 className="w-6 h-6 text-success" />
              <span className="font-label text-label text-success">Customer confirmed! Earnings credited to ledger.</span>
            </Card>
          ) : (
            <Card className="flex flex-col gap-sm">
              <label htmlFor="comp-notes" className="font-label text-label text-text">
                Final completion summary
              </label>
              <textarea
                id="comp-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded-md border border-control-border p-md"
              />
            </Card>
          )}
        </div>

        {booking?.status === 'IN_PROGRESS' ? (
          <Button loading={completeMutation.isPending} onClick={() => completeMutation.mutate()} className="w-full">
            Mark job complete
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => navigate('/provider')} className="w-full">
            Return to provider home
          </Button>
        )}
      </div>
    </AppShell>
  );
}

