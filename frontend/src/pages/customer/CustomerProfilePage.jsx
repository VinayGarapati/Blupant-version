import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, MapPin, Plus, Settings, Shield, Trash2 } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Modal } from '../../components/feedback/Feedback';
import { Button, Card, InputField } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function CustomerProfilePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);
  const addToast = useAuthStore((s) => s.addToast);

  const [addrModal, setAddrModal] = useState(false);
  const [line1, setLine1] = useState('');
  const [area, setArea] = useState('Jubilee Hills');

  const { data } = useQuery({
    queryKey: ['customer-profile'],
    queryFn: () => unwrap(api.get('/customers/me')),
  });

  const addAddrMutation = useMutation({
    mutationFn: (payload) => unwrap(api.post('/customers/me/addresses', payload)),
    onSuccess: () => {
      setAddrModal(false);
      setLine1('');
      addToast({ tone: 'success', message: 'Address saved' });
      queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
    },
  });

  const deleteAddrMutation = useMutation({
    mutationFn: (id) => unwrap(api.delete(`/customers/me/addresses/${id}`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customer-profile'] }),
  });

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    clearSession();
    navigate('/login', { replace: true });
  };

  return (
    <AppShell
      bottomNavRole="CUSTOMER"
      header={
        <AppBar
          title="Profile"
          rightAction={
            <Link to="/settings" aria-label="Settings" className="w-12 h-12 inline-flex items-center justify-center rounded-md hover:bg-background">
              <Settings className="w-5 h-5 text-text" />
            </Link>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="flex items-center gap-md">
          <div className="w-14 h-14 rounded-pill bg-primary-container text-primary flex items-center justify-center font-heading text-heading">
            {(data?.user?.name || 'C').charAt(0)}
          </div>
          <div>
            <h2 className="font-section text-section text-text">{data?.user?.name || 'Customer'}</h2>
            <span className="font-caption text-caption text-text-secondary">
              {data?.user?.phone ? `+91 ******${data.user.phone.slice(-4)}` : 'Customer account'}
            </span>
          </div>
        </Card>

        <Card className="flex flex-col gap-md">
          <div className="flex items-center justify-between">
            <h3 className="font-section text-section text-text">Saved addresses</h3>
            <button
              type="button"
              onClick={() => setAddrModal(true)}
              className="inline-flex items-center gap-1 font-label text-label text-primary"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>
          {(data?.addresses || []).map((a) => (
            <div key={a._id} className="flex items-center justify-between gap-sm py-xs border-t border-border">
              <div className="flex items-start gap-sm">
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-1" />
                <div>
                  <span className="font-label text-label text-text block">{a.label}</span>
                  <span className="font-caption text-caption text-text-secondary">{a.line1}, {a.area}</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Delete address"
                onClick={() => deleteAddrMutation.mutate(a._id)}
                className="p-sm text-error hover:bg-error-container rounded-md"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Card>

        <Card className="flex flex-col gap-xs">
          <div className="flex items-center gap-sm text-secondary">
            <Shield className="w-5 h-5" />
            <h3 className="font-label text-label text-text">Emergency contact &amp; medical consent</h3>
          </div>
          {(data?.emergencyContacts || []).map((ec) => (
            <span key={ec._id} className="font-caption text-caption text-text-secondary">
              {ec.name} ({ec.relation}) — {ec.phone}
            </span>
          ))}
          <span className="font-caption text-caption text-text-secondary">
            Medical notes consent: {data?.profile?.medicalNotesConsent ? 'Granted' : 'Not granted'}
          </span>
        </Card>

        <Button variant="outline" onClick={handleLogout} className="text-error border-error/40">
          <LogOut className="w-4 h-4" />
          Sign out
        </Button>
      </div>

      <Modal open={addrModal} onClose={() => setAddrModal(false)} title="Add address">
        <div className="flex flex-col gap-md">
          <InputField label="Address line" value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="House / Flat, Street" />
          <InputField label="Area" value={area} onChange={(e) => setArea(e.target.value)} />
          <Button loading={addAddrMutation.isPending} onClick={() => line1.trim() && addAddrMutation.mutate({ label: 'Saved', line1, area })}>
            Save address
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}

