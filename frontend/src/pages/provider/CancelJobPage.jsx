import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

const REASONS = ['Vehicle breakdown', 'Personal emergency', 'Location unreachable', 'Schedule conflict'];

export default function CancelJobPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [reason, setReason] = useState(REASONS[0]);

  const cancelMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/jobs/${jobId}/cancel`, { reason })),
    onSuccess: () => {
      addToast({ tone: 'info', message: 'Job cancelled. Full refund triggered for customer (demo default).' });
      navigate('/provider', { replace: true });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Cannot cancel job' });
    },
  });

  return (
    <AppShell header={<AppBar title="Cancel job" backTo={-1} />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-lg">
          <Card className="bg-warning-container border-warning/30">
            <p className="font-caption text-caption text-text">
              Under the current demo configuration, cancelling an assigned job initiates an automatic full refund to the customer. Final penalty and redispatch sequencing rules are pending business review.
            </p>
          </Card>

          <Card className="flex flex-col gap-sm">
            <h2 className="font-label text-label text-text">Select cancellation reason</h2>
            {REASONS.map((r) => (
              <label key={r} className="flex items-center gap-sm min-h-[44px]">
                <input type="radio" name="job-cancel" checked={reason === r} onChange={() => setReason(r)} className="w-5 h-5" />
                <span className="font-body text-body text-text">{r}</span>
              </label>
            ))}
          </Card>
        </div>

        <Button variant="destructive" loading={cancelMutation.isPending} onClick={() => cancelMutation.mutate()}>
          Confirm job cancellation
        </Button>
      </div>
    </AppShell>
  );
}

