import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Play, ShieldCheck } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function DemoControlPage() {
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');

  const { data: snapshot } = useQuery({
    queryKey: ['demo-snapshot'],
    queryFn: () => unwrap(api.post('/demo/actions', { action: 'GET_SNAPSHOT' })),
  });

  const actionMutation = useMutation({
    mutationFn: ({ action, payload }) => unwrap(api.post('/demo/actions', { action, payload })),
    onSuccess: (_data, vars) => {
      addToast({ tone: 'success', message: `Executed ${vars.action}` });
      queryClient.invalidateQueries({ queryKey: ['demo-snapshot'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Demo action failed' });
    },
  });

  const bookings = snapshot?.activeBookings || [];
  const orders = snapshot?.eqOrders || [];
  const targetBookingId = selectedBookingId || bookings[0]?._id || '';
  const targetOrderId = selectedOrderId || orders[0]?._id || '';

  return (
    <AppShell
      header={
        <AppBar
          title="Demo Control Panel"
          backTo="/demo-crm"
          rightAction={
            <Link to="/demo-crm" className="font-label text-label text-primary">
              CRM
            </Link>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <div className="p-md rounded-lg bg-primary-container border border-primary/20 flex items-start gap-sm">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="font-caption text-caption text-text">
            Protected operator simulation toolbar. All actions invoke real validated backend services and are disabled when DEMO_MODE=false.
          </p>
        </div>

        <Card className="flex flex-col gap-md">
          <h2 className="font-section text-section text-text">Booking &amp; Provider Simulations</h2>
          <select
            value={targetBookingId}
            onChange={(e) => setSelectedBookingId(e.target.value)}
            className="min-h-[48px] rounded-md border border-control-border px-md"
          >
            {bookings.map((b) => (
              <option key={b._id} value={b._id}>
                {b.bookingRef} • {b.serviceCode} • {b.status}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-sm">
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => actionMutation.mutate({ action: 'TRIGGER_PROVIDER_REQUESTS', payload: { bookingId: targetBookingId } })}
            >
              <Play className="w-4 h-4" /> Dispatch Providers
            </Button>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => actionMutation.mutate({ action: 'SIMULATE_PROVIDER_MOVEMENT', payload: { bookingId: targetBookingId } })}
            >
              Move GPS
            </Button>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => actionMutation.mutate({ action: 'SIMULATE_PROVIDER_ARRIVAL', payload: { bookingId: targetBookingId } })}
            >
              Simulate Arrival
            </Button>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => actionMutation.mutate({ action: 'SIMULATE_SERVICE_COMPLETION', payload: { bookingId: targetBookingId } })}
            >
              Complete Service
            </Button>
            <Button
              variant="outline"
              className="col-span-2 min-h-[44px] text-error border-error/40"
              onClick={() => actionMutation.mutate({ action: 'TRIGGER_NO_PROVIDER_FOUND', payload: { bookingId: targetBookingId } })}
            >
              Trigger No Provider Found (Full Refund)
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col gap-md">
          <h2 className="font-section text-section text-text">Vendor Equipment Simulations</h2>
          <select
            value={targetOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="min-h-[48px] rounded-md border border-control-border px-md"
          >
            {orders.map((o) => (
              <option key={o._id} value={o._id}>
                {o.orderRef} • {o.equipmentName} • {o.status}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-sm">
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => actionMutation.mutate({ action: 'SIMULATE_EQUIPMENT_DELIVERY', payload: { orderId: targetOrderId } })}
            >
              Simulate Delivery
            </Button>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => actionMutation.mutate({ action: 'SIMULATE_EQUIPMENT_COLLECTION', payload: { orderId: targetOrderId } })}
            >
              Simulate Collection
            </Button>
            <Button
              variant="outline"
              className="col-span-2 min-h-[44px] text-warning border-warning/40"
              onClick={() => actionMutation.mutate({ action: 'SIMULATE_EQUIPMENT_DAMAGE', payload: { orderId: targetOrderId } })}
            >
              Simulate Equipment Damage Report
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

