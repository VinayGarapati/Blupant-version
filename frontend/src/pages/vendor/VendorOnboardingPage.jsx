import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, InputField } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function VendorOnboardingPage() {
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    phone: '',
    name: '',
    businessName: '',
    gstNumber: '',
    addressLine: 'Banjara Hills, Hyderabad',
    upiHandle: 'vendor@demoupi',
    maskedBankAccount: 'XXXX-9012',
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await unwrap(api.post('/vendors/onboarding', form));
      setSubmitted(true);
      addToast({ tone: 'success', message: 'Vendor application submitted for admin review!' });
    } catch (err) {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Submission failed' });
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <AppShell header={<AppBar title="Vendor application submitted" backTo="/login" />}>
        <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-lg">
          <Card className="bg-success-container border-success/30">
            <h2 className="font-section text-section text-success">Application under review</h2>
            <p className="font-body text-body text-text mt-xs">
              Your equipment vendor application is pending approval. Operational inventory &amp; order routes stay locked until approved.
            </p>
          </Card>
          <Button onClick={() => navigate('/login')}>Sign in to view status (S6)</Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell header={<AppBar title={`Vendor onboarding (${step}/4)`} backTo="/login" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        {step === 1 && (
          <Card className="flex flex-col gap-md">
            <h2 className="font-section text-section text-text">V1-A Business details</h2>
            <InputField label="Mobile number" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit number" />
            <InputField label="Contact name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <InputField label="Business name" required value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
            <InputField label="GSTIN (optional)" value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
          </Card>
        )}

        {step === 2 && (
          <Card className="flex flex-col gap-md">
            <h2 className="font-section text-section text-text">V1-B Equipment &amp; permit documents</h2>
            <InputField label="Warehouse address" value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} />
            <p className="font-caption text-caption text-text-secondary">
              Fictional equipment safety &amp; ambulance permit placeholders attached for demo verification.
            </p>
          </Card>
        )}

        {step === 3 && (
          <Card className="flex flex-col gap-md">
            <h2 className="font-section text-section text-text">V1-C Payout bank details</h2>
            <InputField label="Masked bank account" value={form.maskedBankAccount} onChange={(e) => setForm({ ...form, maskedBankAccount: e.target.value })} />
            <InputField label="Demo UPI handle" value={form.upiHandle} onChange={(e) => setForm({ ...form, upiHandle: e.target.value })} />
          </Card>
        )}

        {step === 4 && (
          <Card className="flex flex-col gap-sm">
            <h2 className="font-section text-section text-text">V1-D Review &amp; submit</h2>
            <span className="font-body text-body text-text">Business: <strong>{form.businessName}</strong></span>
            <span className="font-body text-body text-text">Contact: {form.name} ({form.phone})</span>
            <span className="font-caption text-caption text-text-secondary">Location: {form.addressLine}</span>
          </Card>
        )}

        <div className="flex gap-sm">
          {step > 1 && (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)} className="flex-1">
              Back
            </Button>
          )}
          {step < 4 ? (
            <Button onClick={() => setStep((s) => s + 1)} className="flex-1">
              Next
            </Button>
          ) : (
            <Button loading={loading} onClick={handleSubmit} className="flex-1">
              Submit for approval
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

