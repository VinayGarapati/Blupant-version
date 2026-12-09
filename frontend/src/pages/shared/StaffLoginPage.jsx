import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, InputField } from '../../components/ui/Primitives';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function StaffLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const addToast = useAuthStore((s) => s.addToast);

  const [phone, setPhone] = useState('9000000099');
  const [password, setPassword] = useState('BlupantApprover#2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/staff-login', { phone, password });
      const { accessToken, user } = res.data.data;
      setSession({ accessToken, user });
      addToast({ tone: 'success', message: `Signed in as ${user.name}` });
      navigate('/demo-crm', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Staff login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell header={<AppBar title="Demo Staff Login" backTo="/login" />}>
      <div className="flex-1 flex flex-col gap-lg px-lg py-xl">
        <div className="p-md rounded-lg bg-primary-container border border-primary/20 flex items-start gap-sm">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="font-caption text-caption text-text">
            Internal demonstration operator/approver portal login (uses bcrypt password auth). Not for ordinary customers, providers, or vendors.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-md">
          <InputField
            label="Staff Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <InputField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && (
            <div role="alert" className="p-md rounded-md bg-error-container text-error font-caption text-caption">
              {error}
            </div>
          )}
          <Button type="submit" loading={loading}>
            Sign in to Demo CRM &amp; Control Panel
          </Button>
        </form>

        <div className="bg-surface border border-border rounded-lg p-md flex flex-col gap-xs">
          <span className="font-label text-label text-text">Demo Staff Accounts</span>
          <button
            type="button"
            onClick={() => {
              setPhone('9000000098');
              setPassword('BlupantStaff#2026');
            }}
            className="text-left font-caption text-caption text-primary hover:underline"
          >
            CRM Operator / Refund Maker: 9000000098 / BlupantStaff#2026
          </button>
          <button
            type="button"
            onClick={() => {
              setPhone('9000000099');
              setPassword('BlupantApprover#2026');
            }}
            className="text-left font-caption text-caption text-primary hover:underline"
          >
            Approver / Checker / Demo Operator: 9000000099 / BlupantApprover#2026
          </button>
        </div>
      </div>
    </AppShell>
  );
}

