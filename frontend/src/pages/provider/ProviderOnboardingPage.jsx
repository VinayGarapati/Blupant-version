import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, InputField } from '../../components/ui/Primitives';
import { api, unwrap, uploadFile } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function ProviderOnboardingPage() {
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [subtype, setSubtype] = useState('ASSISTANT');
  const [gender, setGender] = useState('MEN');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [upiHandle, setUpiHandle] = useState('partner@demoupi');
  const [kycUploaded, setKycUploaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);

  const handleUpload = async () => {
    setKycUploaded(true);
    addToast({ tone: 'info', message: 'Fictional KYC document placeholder attached.' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await unwrap(
        api.post('/providers/onboarding', {
          phone,
          name,
          subtype,
          gender,
          registrationNumber,
          upiHandle,
        })
      );
      setSubmittedApp(res);
      addToast({ tone: 'success', message: 'Provider application submitted for review!' });
    } catch (err) {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Submission failed' });
    } finally {
      setLoading(false);
    }
  };

  if (submittedApp) {
    return (
      <AppShell header={<AppBar title="Application submitted" backTo="/login" />}>
        <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-lg">
          <Card className="bg-success-container border-success/30 flex flex-col gap-sm">
            <h2 className="font-section text-section text-success">Under review</h2>
            <p className="font-body text-body text-text">
              Your fictional partner application has been submitted. An internal approver must verify your account before job access is unlocked.
            </p>
          </Card>
          <Button onClick={() => navigate('/login')}>Sign in to check status (S6)</Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell header={<AppBar title="Provider onboarding" backTo="/login" />}>
      <form onSubmit={handleSubmit} className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <p className="font-caption text-caption text-text-secondary">
          Join Blupant as a Healthcare Assistant, Nurse, or Physiotherapist (fictional demo KYC only).
        </p>

        <Card className="flex flex-col gap-md">
          <InputField label="Mobile number" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit number" />
          <InputField label="Full name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Arjun Kumar" />

          <div className="flex flex-col gap-xs">
            <label className="font-label text-label text-text">Professional subtype</label>
            <select value={subtype} onChange={(e) => setSubtype(e.target.value)} className="min-h-[52px] rounded-md border border-control-border px-md">
              <option value="ASSISTANT">Healthcare Assistant</option>
              <option value="NURSE">Registered Nurse</option>
              <option value="PHYSIO">Physiotherapist</option>
            </select>
          </div>

          {(subtype === 'NURSE' || subtype === 'PHYSIO') && (
            <InputField
              label="Council / Registration placeholder"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="e.g. DEMO-REG-2026"
            />
          )}

          <InputField label="Demo UPI for payouts" value={upiHandle} onChange={(e) => setUpiHandle(e.target.value)} />

          <div className="flex flex-col gap-xs">
            <span className="font-label text-label text-text">Fictional KYC &amp; Police Verification</span>
            <Button variant="outline" type="button" onClick={handleUpload}>
              {kycUploaded ? 'Placeholder KYC Attached ✓' : 'Attach Placeholder KYC'}
            </Button>
          </div>
        </Card>

        <Button type="submit" loading={loading}>
          Submit for review
        </Button>
      </form>
    </AppShell>
  );
}

