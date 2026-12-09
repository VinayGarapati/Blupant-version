import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SuccessConfirmation } from '../../components/feedback/Feedback';
import { SimulatedMap } from '../../components/maps/SimulatedMap';
import { Button, Card, InputField, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function CollectEquipmentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const [condition, setCondition] = useState('OK');
  const [notes, setNotes] = useState('');
  const [damageDesc, setDamageDesc] = useState('');

  const { data: orders = [] } = useQuery({
    queryKey: ['vendor-orders'],
    queryFn: () => unwrap(api.get('/vendors/me/orders')),
  });
  const order = orders.find((o) => o._id === orderId);

  const startCollectMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/equipment-orders/${orderId}/collect`)),
    onSuccess: () => {
      addToast({ tone: 'info', message: 'En route for equipment collection' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  const submitConditionMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post(`/equipment-orders/${orderId}/condition`, {
          stage: 'RETURN',
          condition,
          notes,
        })
      ),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Condition check recorded!' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  const damageMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post(`/equipment-orders/${orderId}/damage-report`, {
          severity: 'MEDIUM',
          description: damageDesc || 'Observed damage during return inspection',
          proposedChargePaise: 35000,
        })
      ),
    onSuccess: () => {
      addToast({ tone: 'warning', message: 'Damage report submitted for review. Unit held from inventory.' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  return (
    <AppShell header={<AppBar title="Collect equipment" backTo="/vendor/orders" />}>
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="flex items-center justify-between">
          <div>
            <span className="font-label text-label text-text block">{order?.equipmentName}</span>
            <span className="font-caption text-caption text-text-secondary">{order?.orderRef}</span>
          </div>
          <StatusChip status={order?.status || 'COLLECTION_PENDING'} />
        </Card>

        {['DELIVERED', 'COLLECTION_PENDING'].includes(order?.status) && (
          <>
            <SimulatedMap
              destinationCoords={order?.deliveryAddress?.coordinates || [78.4071, 17.4326]}
              destinationLabel={order?.deliveryAddress?.line1 || 'Collection point'}
            />
            <Button loading={startCollectMutation.isPending} onClick={() => startCollectMutation.mutate()}>
              Start collection trip
            </Button>
          </>
        )}

        {order?.status === 'COLLECTING' && (
          <Card className="flex flex-col gap-md">
            <h2 className="font-section text-section text-text">V5-B Equipment condition check</h2>
            <div className="grid grid-cols-2 gap-sm">
              {['OK', 'DAMAGED'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondition(c)}
                  className={`min-h-[48px] rounded-md border font-label text-label ${
                    condition === c ? 'bg-primary-container border-primary text-primary' : 'border-border'
                  }`}
                >
                  {c === 'OK' ? 'Condition OK' : 'Report Damaged'}
                </button>
              ))}
            </div>

            {condition === 'OK' ? (
              <>
                <InputField label="Inspection notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Clean and functional" />
                <Button loading={submitConditionMutation.isPending} onClick={() => submitConditionMutation.mutate()}>
                  Confirm item returned
                </Button>
              </>
            ) : (
              <>
                <InputField
                  label="V5-C Damage description"
                  required
                  value={damageDesc}
                  onChange={(e) => setDamageDesc(e.target.value)}
                  placeholder="Describe observed damage for review"
                />
                <p className="font-caption text-caption text-warning">
                  Damaged units are not automatically returned to available inventory or auto-charged; they enter simulated review.
                </p>
                <Button variant="destructive" loading={damageMutation.isPending} onClick={() => damageMutation.mutate()}>
                  Submit damage report
                </Button>
              </>
            )}
          </Card>
        )}

        {order?.status === 'RETURNED' && (
          <SuccessConfirmation title="Collection completed" subtitle="Equipment returned and inventory count updated." />
        )}
        {order?.status === 'DAMAGE_REVIEW' && (
          <Card className="bg-warning-container border-warning/30">
            <span className="font-label text-label text-warning block">Damage report under review</span>
            <span className="font-caption text-caption text-text">
              Unit remains unavailable until review resolution.
            </span>
          </Card>
        )}

        <Button variant="outline" onClick={() => navigate('/vendor/orders')}>
          Back to orders
        </Button>
      </div>
    </AppShell>
  );
}

