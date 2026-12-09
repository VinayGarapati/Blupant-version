import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SuccessConfirmation } from '../../components/feedback/Feedback';
import { SimulatedMap } from '../../components/maps/SimulatedMap';
import { Button, Card, OtpInput, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function DeliverEquipmentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [otp, setOtp] = useState('');

  const { data: orders = [] } = useQuery({
    queryKey: ['vendor-orders'],
    queryFn: () => unwrap(api.get('/vendors/me/orders')),
  });
  const order = orders.find((o) => o._id === orderId);

  const dispatchMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/equipment-orders/${orderId}/dispatch`)),
    onSuccess: () => {
      addToast({ tone: 'info', message: 'Order marked out for delivery' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  const arriveMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/equipment-orders/${orderId}/arrive`)),
    onSuccess: () => {
      addToast({ tone: 'info', message: 'Arrived! Verify customer handover OTP.' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/equipment-orders/${orderId}/verify-handover`, { otp })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Handover verified and delivered!' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Invalid handover OTP' });
    },
  });

  return (
    <AppShell header={<AppBar title="Deliver equipment" backTo="/vendor/orders" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-md">
          <Card className="flex items-center justify-between">
            <div>
              <span className="font-label text-label text-text block">{order?.equipmentName}</span>
              <span className="font-caption text-caption text-text-secondary">{order?.orderRef}</span>
            </div>
            <StatusChip status={order?.status || 'ACCEPTED'} />
          </Card>

          <SimulatedMap
            destinationCoords={order?.deliveryAddress?.coordinates || [78.4071, 17.4326]}
            destinationLabel={order?.deliveryAddress?.line1 || 'Customer location'}
          />

          {order?.status === 'DELIVERED' ? (
            <SuccessConfirmation title="Delivery successful" subtitle="Handover OTP verified. Collection will be queued when service completes." />
          ) : order?.status === 'AWAITING_HANDOVER' ? (
            <Card className="flex flex-col gap-md">
              <h2 className="font-section text-section text-text">V4-A Handover verification</h2>
              <p className="font-caption text-caption text-text-secondary">
                Enter the 4-digit handover OTP from the customer/booking record.
              </p>
              <OtpInput length={4} value={otp} onChange={setOtp} label="4-digit handover OTP" />
              <Button loading={verifyMutation.isPending} disabled={otp.length !== 4} onClick={() => verifyMutation.mutate()}>
                Verify handover &amp; deliver
              </Button>
            </Card>
          ) : null}
        </div>

        <div className="flex flex-col gap-sm">
          {order?.status === 'ACCEPTED' && (
            <Button loading={dispatchMutation.isPending} onClick={() => dispatchMutation.mutate()}>
              Start dispatch
            </Button>
          )}
          {order?.status === 'OUT_FOR_DELIVERY' && (
            <Button loading={arriveMutation.isPending} onClick={() => arriveMutation.mutate()}>
              Mark arrived at location
            </Button>
          )}
          {order?.status === 'DELIVERED' && (
            <Button variant="secondary" onClick={() => navigate('/vendor/orders')}>
              Back to orders
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

