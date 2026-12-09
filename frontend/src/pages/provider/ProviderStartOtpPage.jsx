import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, OtpInput } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function ProviderStartOtpPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');

  const verifyMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/jobs/${jobId}/verify-otp`, { otp })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Start OTP verified! Service timer started.' });
      navigate(`/provider/jobs/${jobId}/task`, { replace: true });
    },
    onError: (err) => {
      setError(err.response?.data?.error?.message || 'Invalid OTP');
    },
  });

  return (
    <AppShell header={<AppBar title="Start service OTP" backTo="/provider" showHelp />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <h2 className="font-heading text-heading text-text">Enter customer&apos;s 4-digit code</h2>
            <p className="font-body text-body text-text-secondary">
              Ask the customer for their Start Service OTP before beginning the task.
            </p>
          </div>

          <OtpInput length={4} value={otp} onChange={setOtp} label="4-digit service start OTP" />

          {error && (
            <div role="alert" className="p-md rounded-md bg-error-container text-error font-caption text-caption">
              {error}
            </div>
          )}
        </div>

        <Button
          loading={verifyMutation.isPending}
          disabled={otp.length !== 4}
          onClick={() => verifyMutation.mutate()}
          className="w-full"
        >
          Verify &amp; start service
        </Button>
      </div>
    </AppShell>
  );
}

