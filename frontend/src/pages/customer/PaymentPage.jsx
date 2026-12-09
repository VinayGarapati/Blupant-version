import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { CreditCard, Lock, Smartphone, Building2, Wallet } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise } from '../../utils/format';

const METHODS = [
  { id: 'UPI', label: 'UPI (Demo token)', icon: Smartphone, hint: 'Tokenized demo UPI handle — no PIN requested' },
  { id: 'CARD', label: 'Card (Demo token)', icon: CreditCard, hint: 'Opaque demo card token — no card number stored' },
  { id: 'NETBANKING', label: 'Net Banking (Demo)', icon: Building2, hint: 'Simulated bank confirmation' },
  { id: 'WALLET', label: 'Wallet (Demo)', icon: Wallet, hint: 'Simulated wallet payment' },
];

export default function PaymentPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const [method, setMethod] = useState('UPI');
  const [processing, setProcessing] = useState(false);
  const [paymentState, setPaymentState] = useState(null);

  const { data } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
  });

  const booking = data?.booking;

  const executeDemoPayment = async (outcome = 'SUCCESS') => {
    setProcessing(true);
    setPaymentState(null);
    try {
      const orderRes = await unwrap(
        api.post(
          '/payments/create-order',
          {
            bookingId,
            paymentMethod: method,
            maskedInstrument: method === 'CARD' ? 'Demo Card •••• 4242' : 'demo@blupantupi',
          },
          { headers: { 'Idempotency-Key': `po_${bookingId}_${method}_${Date.now()}` } }
        )
      );

      const verifyRes = await unwrap(
        api.post(
          '/payments/verify',
          {
            paymentOrderId: orderRes.paymentOrder._id,
            outcome,
          },
          { headers: { 'Idempotency-Key': `pv_${orderRes.paymentOrder._id}_${outcome}` } }
        )
      );

      queryClient.invalidateQueries({ queryKey: ['booking-detail', bookingId] });

      if (verifyRes.paymentOrder.status === 'PAID') {
        addToast({ tone: 'success', message: 'Payment verified via signed mock webhook!' });
        navigate(
          verifyRes.booking?.status === 'SCHEDULED'
            ? '/customer/bookings'
            : `/customer/bookings/${bookingId}/finding`,
          { replace: true }
        );
      } else {
        setPaymentState(verifyRes.paymentOrder.status);
      }
    } catch (err) {
      setPaymentState('FAILED');
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Payment verification failed' });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <AppShell header={<AppBar title="Prepaid checkout" backTo={-1} />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <span className="font-caption text-caption text-primary font-semibold">Step 6 of 6 • Prepaid payment</span>
            <div className="h-1.5 w-full rounded-pill bg-disabled overflow-hidden">
              <div className="h-full w-full bg-primary rounded-pill" />
            </div>
          </div>

          <Card className="bg-primary-container border-primary/20 flex items-center justify-between">
            <div>
              <span className="font-caption text-caption text-text-secondary block">Amount payable</span>
              <span className="font-amount text-amount text-primary tabular-nums">
                {formatInrPaise(booking?.pricing?.totalPaise || 0)}
              </span>
            </div>
            <Lock className="w-6 h-6 text-primary" />
          </Card>

          <div className="flex flex-col gap-sm">
            <h2 className="font-section text-section text-text">Select simulated payment method</h2>
            {METHODS.map((m) => {
              const Icon = m.icon;
              return (
                <Card
                  key={m.id}
                  selected={method === m.id}
                  onClick={() => setMethod(m.id)}
                  className="flex items-center gap-md"
                >
                  <Icon className="w-6 h-6 text-primary shrink-0" />
                  <div className="flex flex-col">
                    <span className="font-label text-label text-text">{m.label}</span>
                    <span className="font-caption text-caption text-text-secondary">{m.hint}</span>
                  </div>
                </Card>
              );
            })}
          </div>

          {paymentState && (
            <div role="alert" className="p-md rounded-md bg-error-container border border-error text-error font-caption text-caption">
              Payment state: <strong>{paymentState}</strong>. No provider has been dispatched. You can safely retry.
            </div>
          )}
        </div>

        <div className="flex flex-col gap-sm">
          <Button loading={processing} onClick={() => executeDemoPayment('SUCCESS')} className="w-full">
            Pay {formatInrPaise(booking?.pricing?.totalPaise || 0)} (Demo Success)
          </Button>
          <div className="grid grid-cols-2 gap-sm">
            <Button variant="outline" disabled={processing} onClick={() => executeDemoPayment('FAILED')}>
              Simulate Failure
            </Button>
            <Button variant="outline" disabled={processing} onClick={() => executeDemoPayment('CANCELLED')}>
              Cancel Payment
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

