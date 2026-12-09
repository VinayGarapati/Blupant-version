import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, WifiOff, X } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../ui/Primitives';

export function ToastContainer() {
  const toasts = useAuthStore((s) => s.toasts);
  const removeToast = useAuthStore((s) => s.removeToast);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-[400px] px-lg flex flex-col gap-sm pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const styles = {
            success: 'bg-success-container text-success border-success',
            error: 'bg-error-container text-error border-error',
            warning: 'bg-warning-container text-warning border-warning',
            info: 'bg-primary-container text-primary border-primary',
          }[t.tone || 'info'];
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-center justify-between gap-sm p-md rounded-md border shadow-sm ${styles}`}
            >
              <span className="font-label text-label text-text">{t.message}</span>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                aria-label="Dismiss notification"
                className="p-xs rounded-sm hover:bg-surface/50"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function OfflineBanner({ message }) {
  return (
    <div
      role="status"
      className="bg-warning-container border-b border-warning px-lg py-sm flex items-center gap-sm text-warning"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="font-caption text-caption text-text">{message}</span>
    </div>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md animate-pulse" aria-busy="true">
      <div className="h-5 bg-disabled rounded-sm w-2/3" />
      {Array.from({ length: lines - 1 }).map((_, idx) => (
        <div key={idx} className="h-4 bg-disabled rounded-sm w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, description, actionLabel, onAction }) {
  return (
    <div className="bg-surface border border-border rounded-lg p-xl flex flex-col items-center text-center gap-md">
      <div className="w-12 h-12 rounded-pill bg-primary-container text-primary flex items-center justify-center">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-xs">
        <h3 className="font-section text-section text-text">{title}</h3>
        {description && <p className="font-body text-body text-text-secondary">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="w-full">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', description, onRetry }) {
  return (
    <div role="alert" className="bg-error-container border border-error rounded-lg p-lg flex flex-col gap-md">
      <div className="flex items-start gap-sm text-error">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-xs">
          <h3 className="font-label text-label text-error">{title}</h3>
          {description && <p className="font-caption text-caption text-text">{description}</p>}
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="w-full">
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-text/40 p-0 sm:p-lg"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-[430px] bg-surface rounded-t-xl sm:rounded-xl border border-border p-lg flex flex-col gap-md max-h-[88vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-sm">
          <h2 className="font-section text-section text-text">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-11 h-11 rounded-md inline-flex items-center justify-center text-text-secondary hover:bg-background"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function SuccessConfirmation({ title, subtitle }) {
  return (
    <motion.div
      initial={{ scale: 0.92, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.22 }}
      className="bg-success-container border border-success rounded-lg p-lg flex flex-col items-center text-center gap-sm"
    >
      <CheckCircle2 className="w-10 h-10 text-success" aria-hidden="true" />
      <h3 className="font-section text-section text-text">{title}</h3>
      {subtitle && <p className="font-body text-body text-text-secondary">{subtitle}</p>}
    </motion.div>
  );
}

