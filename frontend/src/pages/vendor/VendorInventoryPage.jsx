import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bell, Edit2, Plus, Search, Store, User } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Modal, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, InputField } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise } from '../../utils/format';

export default function VendorInventoryPage() {
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'WHEELCHAIR',
    priceUnit: 'PER_DAY',
    rentalPriceRupees: '350',
    totalQuantity: '5',
    depositEnabled: false,
    depositRupees: '0',
  });

  const { data: me } = useQuery({
    queryKey: ['vendor-me'],
    queryFn: () => unwrap(api.get('/vendors/me')),
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['vendor-equipment', category, search],
    queryFn: () => unwrap(api.get('/vendors/me/equipment', { params: { category, q: search } })),
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editingItem
        ? unwrap(api.patch(`/equipment/${editingItem._id}`, payload))
        : unwrap(api.post('/vendors/me/equipment', payload)),
    onSuccess: () => {
      addToast({ tone: 'success', message: editingItem ? 'Equipment updated' : 'Equipment added' });
      setModalOpen(false);
      setEditingItem(null);
      queryClient.invalidateQueries({ queryKey: ['vendor-equipment'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Save failed' });
    },
  });

  const toggleAvailMutation = useMutation({
    mutationFn: ({ id, isAvailable }) => unwrap(api.patch(`/equipment/${id}`, { isAvailable })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vendor-equipment'] }),
  });

  const openAdd = () => {
    setEditingItem(null);
    setForm({
      name: '',
      category: 'WHEELCHAIR',
      priceUnit: 'PER_DAY',
      rentalPriceRupees: '350',
      totalQuantity: '5',
      depositEnabled: false,
      depositRupees: '0',
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      priceUnit: item.priceUnit,
      rentalPriceRupees: String(item.rentalPricePaise / 100),
      totalQuantity: String(item.totalQuantity),
      depositEnabled: Boolean(item.depositEnabled),
      depositRupees: String((item.depositPaise || 0) / 100),
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      name: form.name,
      category: form.category,
      priceUnit: form.priceUnit,
      rentalPricePaise: Math.round(Number(form.rentalPriceRupees) * 100),
      totalQuantity: Number(form.totalQuantity),
      depositEnabled: form.depositEnabled,
      depositPaise: form.depositEnabled ? Math.round(Number(form.depositRupees) * 100) : 0,
    });
  };

  const totalUnits = items.reduce((s, i) => s + i.totalQuantity, 0);
  const availUnits = items.reduce((s, i) => s + i.availableQuantity, 0);
  const rentedUnits = Math.max(0, totalUnits - availUnits);

  return (
    <AppShell
      bottomNavRole="VENDOR"
      header={
        <header className="bg-surface border-b border-border px-lg py-md flex items-center justify-between gap-sm sticky top-0 z-20">
          <div className="flex items-center gap-md">
            <div className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center border border-border">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <span className="font-caption text-caption text-text-secondary block">Welcome back</span>
              <span className="font-label text-label text-text block">{me?.profile?.businessName || me?.user?.name || 'Vendor'}</span>
              <span className="font-caption text-caption text-secondary">Verified vendor</span>
            </div>
          </div>
          <div className="flex items-center gap-xs">
            <Link to="/notifications" aria-label="Notifications" className="w-11 h-11 rounded-md inline-flex items-center justify-center hover:bg-primary-container">
              <Bell className="w-5 h-5" />
            </Link>
            <Link to="/vendor/account" aria-label="Vendor account" className="w-11 h-11 rounded-md inline-flex items-center justify-center hover:bg-primary-container">
              <User className="w-5 h-5" />
            </Link>
          </div>
        </header>
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg pb-xxl">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-heading text-text">Your inventory</h1>
          <Button onClick={openAdd} className="min-h-[44px] px-md">
            <Plus className="w-4 h-4" /> Add item
          </Button>
        </div>

        {/* Summary cards matching Stitch V2 */}
        <section className="grid grid-cols-3 gap-sm">
          <div className="bg-surface border border-border rounded-lg p-md">
            <span className="font-heading text-heading text-primary tabular-nums block">{totalUnits}</span>
            <span className="font-caption text-caption text-text-secondary">Total units</span>
          </div>
          <div className="bg-surface border border-border rounded-lg p-md">
            <span className="font-heading text-heading text-success tabular-nums">{availUnits}</span>
            <span className="font-caption text-caption text-text-secondary">Available</span>
          </div>
          <div className="bg-surface border border-border rounded-lg p-md">
            <span className="font-heading text-heading text-warning tabular-nums">{rentedUnits}</span>
            <span className="font-caption text-caption text-text-secondary">Rented/Damaged</span>
          </div>
        </section>

        {/* Search & filter */}
        <div className="flex flex-col gap-sm">
          <div className="flex items-center gap-sm bg-surface border border-border rounded-md px-md min-h-[48px]">
            <Search className="w-5 h-5 text-text-secondary" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search equipment"
              className="flex-1 bg-transparent border-0 p-0 text-text focus:ring-0"
            />
          </div>
          <div className="flex items-center gap-xs overflow-x-auto">
            {[
              { id: 'ALL', label: 'All items' },
              { id: 'WHEELCHAIR', label: 'Wheelchairs' },
              { id: 'STRETCHER', label: 'Stretchers' },
              { id: 'AMBULANCE', label: 'Ambulances' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`min-h-[38px] px-md rounded-pill font-caption text-caption whitespace-nowrap ${
                  category === c.id ? 'bg-primary text-on-primary' : 'bg-surface border border-border text-text-secondary'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <SkeletonCard lines={3} />
        ) : (
          <div className="flex flex-col gap-md">
            {items.map((item) => (
              <Card key={item._id} className="flex flex-col gap-md">
                <div className="flex items-start justify-between gap-md">
                  <div className="flex items-center gap-md">
                    <img
                      src={item.imageUrl || '/assets/equipment-wheelchair.svg'}
                      alt={item.name}
                      className="w-16 h-16 rounded-md object-cover border border-border bg-background"
                    />
                    <div className="flex flex-col gap-xs">
                      <h2 className="font-label text-label text-text">{item.name}</h2>
                      <span className="font-caption text-caption text-text-secondary tabular-nums">{item.sku}</span>
                      <span className="font-label text-label text-text tabular-nums">
                        {formatInrPaise(item.rentalPricePaise)}{' '}
                        <span className="font-caption text-caption text-text-secondary">
                          / {item.priceUnit.replace('PER_', '').toLowerCase()}
                        </span>
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => openEdit(item)}
                    className="w-10 h-10 rounded-md inline-flex items-center justify-center text-primary hover:bg-primary-container"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="pt-sm border-t border-border flex items-center justify-between">
                  <div>
                    <span className="font-caption text-caption text-text-secondary tabular-nums block">
                      {item.availableQuantity} of {item.totalQuantity} available
                      {item.damagedUnits > 0 ? ` • ${item.damagedUnits} damaged` : ''}
                    </span>
                    <span className={`font-caption text-caption font-semibold ${item.availableQuantity <= 2 ? 'text-warning' : 'text-success'}`}>
                      {!item.isAvailable ? 'Unavailable' : item.availableQuantity <= 2 ? 'Low stock' : 'Available'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.isAvailable}
                    aria-label={`Toggle ${item.name} availability`}
                    onClick={() => toggleAvailMutation.mutate({ id: item._id, isAvailable: !item.isAvailable })}
                    className={`relative inline-flex items-center w-12 h-7 rounded-pill transition-colors ${
                      item.isAvailable ? 'bg-success' : 'bg-disabled'
                    }`}
                  >
                    <span
                      className={`inline-block w-5 h-5 rounded-pill bg-on-primary transition-transform ${
                        item.isAvailable ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingItem ? 'Edit equipment' : 'Add equipment'}>
        <form onSubmit={handleSave} className="flex flex-col gap-md">
          <InputField label="Equipment name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="flex flex-col gap-xs">
            <label className="font-label text-label text-text">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="min-h-[48px] rounded-md border border-control-border px-md">
              <option value="WHEELCHAIR">Wheelchair</option>
              <option value="STRETCHER">Stretcher</option>
              <option value="AMBULANCE">Ambulance</option>
            </select>
          </div>
          <InputField label="Rental price (INR)" type="number" required value={form.rentalPriceRupees} onChange={(e) => setForm({ ...form, rentalPriceRupees: e.target.value })} />
          <InputField label="Total quantity" type="number" required value={form.totalQuantity} onChange={(e) => setForm({ ...form, totalQuantity: e.target.value })} />
          <label className="flex items-center gap-sm">
            <input type="checkbox" checked={form.depositEnabled} onChange={(e) => setForm({ ...form, depositEnabled: e.target.checked })} className="w-5 h-5" />
            <span className="font-body text-body">Require conditional deposit</span>
          </label>
          {form.depositEnabled && (
            <InputField label="Deposit (INR)" type="number" value={form.depositRupees} onChange={(e) => setForm({ ...form, depositRupees: e.target.value })} />
          )}
          <Button type="submit" loading={saveMutation.isPending}>
            {editingItem ? 'Save changes' : 'Create item'}
          </Button>
        </form>
      </Modal>
    </AppShell>
  );
}

