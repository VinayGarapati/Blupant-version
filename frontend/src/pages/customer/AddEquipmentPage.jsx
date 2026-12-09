import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise } from '../../utils/format';

export default function AddEquipmentPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);

  const [category, setCategory] = useState('');
  const [cart, setCart] = useState({});
  const [saving, setSaving] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['available-equipment', category],
    queryFn: () => unwrap(api.get('/equipment/available', { params: category ? { category } : {} })),
  });

  const adjustQty = (item, delta) => {
    setCart((prev) => {
      const current = prev[item._id]?.quantity || 0;
      const nextQty = Math.max(0, Math.min(item.availableQuantity, current + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[item._id];
        return copy;
      }
      return { ...prev, [item._id]: { equipmentId: item._id, quantity: nextQty, durationUnits: 1 } };
    });
  };

  const handleSaveAndContinue = async () => {
    const selectedItems = Object.values(cart);
    if (!selectedItems.length) {
      navigate(`/customer/bookings/${bookingId}/summary`);
      return;
    }
    setSaving(true);
    try {
      await unwrap(api.post(`/bookings/${bookingId}/equipment`, { items: selectedItems }));
      navigate(`/customer/bookings/${bookingId}/summary`);
    } catch (err) {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Could not reserve equipment' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      header={<AppBar title="Add equipment (Optional)" backTo={-1} />}
      footer={
        <div className="bg-surface border-t border-border p-lg flex gap-sm">
          <Button variant="outline" onClick={() => navigate(`/customer/bookings/${bookingId}/summary`)} className="flex-1">
            Skip
          </Button>
          <Button loading={saving} onClick={handleSaveAndContinue} className="flex-1">
            Continue
          </Button>
        </div>
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-caption text-caption text-primary font-semibold">Step 4 of 6 • Optional vendor items</span>
          <div className="h-1.5 w-full rounded-pill bg-disabled overflow-hidden">
            <div className="h-full w-4/6 bg-primary rounded-pill" />
          </div>
        </div>

        <div className="flex gap-xs overflow-x-auto">
          {[
            { id: '', label: 'All' },
            { id: 'WHEELCHAIR', label: 'Wheelchairs' },
            { id: 'STRETCHER', label: 'Stretchers' },
            { id: 'AMBULANCE', label: 'Ambulance' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`min-h-[40px] px-md rounded-pill font-caption text-caption whitespace-nowrap ${
                category === c.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface border border-border text-text-secondary'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <SkeletonCard lines={3} />
        ) : (
          <div className="flex flex-col gap-md">
            {items.map((item) => {
              const qty = cart[item._id]?.quantity || 0;
              return (
                <Card key={item._id} className="flex items-center justify-between gap-md">
                  <div className="flex items-center gap-md">
                    <img
                      src={item.imageUrl || '/assets/equipment-wheelchair.svg'}
                      alt={item.name}
                      className="w-16 h-16 rounded-md object-cover border border-border bg-background"
                    />
                    <div className="flex flex-col gap-xs">
                      <span className="font-label text-label text-text">{item.name}</span>
                      <span className="font-caption text-caption text-text-secondary">
                        {item.vendorId?.name || 'Verified Vendor'} • {item.availableQuantity} available
                      </span>
                      <span className="font-label text-label text-primary tabular-nums">
                        {formatInrPaise(item.rentalPricePaise)} / {item.priceUnit.replace('PER_', '').toLowerCase()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-xs">
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => adjustQty(item, -1)}
                      className="w-10 h-10 rounded-md border border-border flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center font-label text-label tabular-nums">{qty}</span>
                    <button
                      type="button"
                      aria-label={`Add ${item.name}`}
                      onClick={() => adjustQty(item, 1)}
                      className="w-10 h-10 rounded-md border border-primary text-primary flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

