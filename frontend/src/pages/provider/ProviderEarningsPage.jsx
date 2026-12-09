import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatDateTime, formatInrPaise } from '../../utils/format';

export default function ProviderEarningsPage() {
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['provider-earnings'],
    queryFn: () => unwrap(api.get('/providers/me/earnings')),
  });

  const payoutMutation = useMutation({
    mutationFn: () => unwrap(api.post('/providers/me/payouts/request')),
    onSuccess: (p) => {
      addToast({ tone: 'success', message: `Simulated payout ${p.payoutRef} settled!` });
      queryClient.invalidateQueries({ queryKey: ['provider-earnings'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Payout failed' });
    },
  });

  const totals = data?.totals || {};

  return (
    <AppShell bottomNavRole="PROVIDER" header={<AppBar title="Earnings" showNotifications />}>
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-sm">
              <Card className="p-md">
                <span className="font-caption text-caption text-text-secondary block">Available</span>
                <span className="font-section text-section text-success tabular-nums">{formatInrPaise(totals.availablePaise)}</span>
              </Card>
              <Card className="p-md">
                <span className="font-caption text-caption text-text-secondary block">Paid out</span>
                <span className="font-section text-section text-primary tabular-nums">{formatInrPaise(totals.paidPaise)}</span>
              </Card>
              <Card className="p-md">
                <span className="font-caption text-caption text-text-secondary block">Pending</span>
                <span className="font-label text-label text-warning tabular-nums">{formatInrPaise(totals.pendingPaise)}</span>
              </Card>
              <Card className="p-md">
                <span className="font-caption text-caption text-text-secondary block">Held</span>
                <span className="font-label text-label text-error tabular-nums">{formatInrPaise(totals.heldPaise)}</span>
              </Card>
            </div>

            {totals.availablePaise > 0 && (
              <Button loading={payoutMutation.isPending} onClick={() => payoutMutation.mutate()}>
                Run simulated payout ({formatInrPaise(totals.availablePaise)})
              </Button>
            )}

            <section className="flex flex-col gap-sm">
              <h2 className="font-section text-section text-text">Job ledger</h2>
              {(data?.entries || []).map((e) => (
                <Card key={e._id} className="flex items-center justify-between gap-sm">
                  <div>
                    <span className="font-label text-label text-text block">{e.description}</span>
                    <span className="font-caption text-caption text-text-secondary">{formatDateTime(e.createdAt)}</span>
                  </div>
                  <div className="flex flex-col items-end gap-xs">
                    <span className="font-label text-label text-text tabular-nums">{formatInrPaise(e.amountPaise)}</span>
                    <StatusChip
                      tone={e.earningStatus === 'PAID' ? 'success' : e.earningStatus === 'AVAILABLE' ? 'info' : 'warning'}
                      label={e.earningStatus}
                    />
                  </div>
                </Card>
              ))}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

