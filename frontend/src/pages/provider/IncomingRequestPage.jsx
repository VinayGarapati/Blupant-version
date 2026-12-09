import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { EmptyState, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise, SERVICE_META } from '../../utils/format';

export default function IncomingRequestPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['provider-requests'],
    queryFn: () => unwrap(api.get('/providers/me/requests')),
    refetchInterval: 3000,
  });

  const acceptMutation = useMutation({
    mutationFn: (id) => unwrap(api.post(`/provider-requests/${id}/accept`)),
    onSuccess: (booking) => {
      addToast({ tone: 'success', message: `Accepted ${booking.bookingRef}!` });
      queryClient.invalidateQueries({ queryKey: ['provider-requests'] });
      navigate(`/provider/jobs/${booking._id}/navigate`, { replace: true });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Already taken or expired' });
      queryClient.invalidateQueries({ queryKey: ['provider-requests'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => unwrap(api.post(`/provider-requests/${id}/reject`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['provider-requests'] }),
  });

  return (
    <AppShell header={<AppBar title="Incoming requests" backTo="/provider" />}>
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : !requests.length ? (
          <EmptyState
            title="No pending requests"
            description="New matching requests from nearby customers will appear here in real time."
            actionLabel="Back to home"
            onAction={() => navigate('/provider')}
          />
        ) : (
          requests.map((r) => {
            const secsLeft = Math.max(0, Math.round((new Date(r.expiresAt).getTime() - Date.now()) / 1000));
            return (
              <Card key={r._id} className="border-2 border-primary flex flex-col gap-md">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-section text-section text-text block">
                      {SERVICE_META[r.bookingId?.serviceCode]?.title || r.bookingId?.serviceCode}
                    </span>
                    <span className="font-caption text-caption text-text-secondary">
                      {r.bookingId?.bookingRef}
                    </span>
                  </div>
                  <span className="px-sm py-xs rounded-pill bg-warning-container text-warning font-caption text-caption font-semibold inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" /> {secsLeft}s
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-body text-body text-text-secondary inline-flex items-center gap-xs">
                    <MapPin className="w-4 h-4 text-primary" />
                    {r.bookingId?.addressSnapshot?.area || 'Hyderabad'} ({r.distanceKm} km)
                  </span>
                  <span className="font-section text-section text-success tabular-nums">
                    {formatInrPaise(r.estimatedEarningPaise)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-sm">
                  <Button variant="outline" loading={rejectMutation.isPending} onClick={() => rejectMutation.mutate(r._id)}>
                    Decline
                  </Button>
                  <Button loading={acceptMutation.isPending} onClick={() => acceptMutation.mutate(r._id)}>
                    Accept job
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </AppShell>
  );
}

