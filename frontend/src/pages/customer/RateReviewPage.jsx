import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, RatingStars } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

const TAGS = ['Punctual', 'Respectful', 'Helpful', 'Clear communication', 'Careful'];

export default function RateReviewPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);

  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState(['Punctual']);
  const [comment, setComment] = useState('');
  const [tipRupees, setTipRupees] = useState(0);
  const [tipConfirmed, setTipConfirmed] = useState(false);

  const toggleTag = (t) => {
    setSelectedTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const reviewMutation = useMutation({
    mutationFn: (payload) => unwrap(api.post(`/bookings/${bookingId}/review`, payload)),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Review submitted!' });
      navigate(`/customer/bookings/${bookingId}/invoice`, { replace: true });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Could not submit review' });
    },
  });

  return (
    <AppShell header={<AppBar title="Rate & review" backTo="/customer/bookings" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-lg">
          <Card className="flex flex-col items-center gap-md text-center">
            <h2 className="font-section text-section text-text">How was your assistance experience?</h2>
            <RatingStars value={rating} onChange={setRating} />
          </Card>

          <Card className="flex flex-col gap-sm">
            <span className="font-label text-label text-text">Highlights (optional)</span>
            <div className="flex flex-wrap gap-xs">
              {TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTag(t)}
                  className={`min-h-[40px] px-md rounded-pill border font-caption text-caption ${
                    selectedTags.includes(t)
                      ? 'bg-primary-container border-primary text-primary font-semibold'
                      : 'bg-surface border-border text-text-secondary'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </Card>

          <Card className="flex flex-col gap-sm">
            <label htmlFor="review-comment" className="font-label text-label text-text">
              Written feedback (optional)
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share feedback to help improve assistance quality"
              className="rounded-md border border-control-border p-md"
            />
          </Card>

          <Card className="flex flex-col gap-sm">
            <span className="font-label text-label text-text">Optional appreciation tip (not auto-selected)</span>
            <div className="grid grid-cols-4 gap-xs">
              {[0, 50, 100, 200].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setTipRupees(amt);
                    if (amt === 0) setTipConfirmed(false);
                  }}
                  className={`min-h-[44px] rounded-md border font-label text-caption ${
                    tipRupees === amt ? 'bg-primary-container border-primary text-primary' : 'bg-surface border-border'
                  }`}
                >
                  {amt === 0 ? 'None' : `₹${amt}`}
                </button>
              ))}
            </div>
            {tipRupees > 0 && (
              <label className="flex items-center gap-sm pt-xs">
                <input
                  type="checkbox"
                  checked={tipConfirmed}
                  onChange={(e) => setTipConfirmed(e.target.checked)}
                  className="w-5 h-5"
                />
                <span className="font-caption text-caption text-text">
                  Confirm adding demo tip of ₹{tipRupees}
                </span>
              </label>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-sm">
          <Button
            loading={reviewMutation.isPending}
            onClick={() =>
              reviewMutation.mutate({
                rating,
                tags: selectedTags,
                comment,
                tipPaise: tipRupees * 100,
                tipConfirmed: tipRupees > 0 ? tipConfirmed : false,
              })
            }
          >
            Submit review
          </Button>
          <Button variant="ghost" onClick={() => navigate(`/customer/bookings/${bookingId}/invoice`)}>
            Skip to invoice
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

