import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Download, HelpCircle } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { ErrorState, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatDateTime, formatInrPaise } from '../../utils/format';

export default function InvoicePage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['booking-invoice', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}/invoice`)),
  });

  const handleDownloadPdf = async () => {
    try {
      const res = await api.get(`/bookings/${bookingId}/invoice/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data?.invoice?.invoiceNumber || 'invoice'}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast({ tone: 'success', message: 'Invoice PDF downloaded' });
    } catch {
      addToast({ tone: 'error', message: 'Could not download invoice PDF' });
    }
  };

  const invoice = data?.invoice;
  const booking = data?.booking;

  return (
    <AppShell header={<AppBar title="Invoice" backTo="/customer/bookings" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        {isLoading ? (
          <SkeletonCard lines={5} />
        ) : isError || !invoice ? (
          <ErrorState description="Invoice is unavailable for this booking yet." onRetry={refetch} />
        ) : (
          <div className="flex flex-col gap-lg">
            <Card className="flex flex-col gap-md">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-section text-section text-primary font-bold block">Blupant</span>
                  <span className="font-caption text-caption text-text-secondary tabular-nums">
                    {invoice.invoiceNumber} • Ref {booking?.bookingRef}
                  </span>
                </div>
                <StatusChip
                  tone={invoice.paymentStatus === 'REFUNDED' ? 'warning' : 'success'}
                  label={invoice.paymentStatus}
                />
              </div>

              <div className="text-caption text-text-secondary border-t border-border pt-sm">
                <div>Billed to: <strong className="text-text">{invoice.billingName}</strong></div>
                <div>Issued: {formatDateTime(invoice.issuedAt)}</div>
              </div>

              <div className="flex flex-col gap-xs border-t border-border pt-sm">
                {invoice.lineItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between font-body text-body">
                    <span>{item.label}</span>
                    <span className="tabular-nums font-semibold">{formatInrPaise(item.totalPaise)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-caption text-caption text-text-secondary">
                  <span>Taxes (GST Demo)</span>
                  <span className="tabular-nums">{formatInrPaise(invoice.taxPaise)}</span>
                </div>
                {invoice.discountPaise > 0 && (
                  <div className="flex justify-between font-caption text-caption text-success">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatInrPaise(invoice.discountPaise)}</span>
                  </div>
                )}
                {invoice.refundAdjustmentPaise > 0 && (
                  <div className="flex justify-between font-caption text-caption text-warning">
                    <span>Refund adjustment</span>
                    <span className="tabular-nums">-{formatInrPaise(invoice.refundAdjustmentPaise)}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-border pt-md flex items-center justify-between">
                <span className="font-section text-section text-text">Total</span>
                <span className="font-amount text-amount text-primary tabular-nums">
                  {formatInrPaise(invoice.totalPaise)}
                </span>
              </div>
            </Card>
          </div>
        )}

        {invoice && (
          <div className="flex flex-col gap-sm">
            <Button onClick={handleDownloadPdf} className="w-full">
              <Download className="w-4 h-4" />
              Download PDF invoice
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/support', { state: { bookingId, bookingRef: booking?.bookingRef } })}
            >
              <HelpCircle className="w-4 h-4" />
              Raise an issue
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  );
}

