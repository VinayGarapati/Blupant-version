import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { Check, Loader2, Star } from 'lucide-react';
import { formatInrPaise, STATUS_LABELS } from '../../utils/format';

export function Button({
  children,
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const variants = {
    primary: 'bg-primary text-on-primary hover:bg-primary-pressed active:bg-primary-pressed',
    secondary: 'bg-surface text-primary border border-primary hover:bg-primary-container',
    outline: 'bg-surface text-text border border-border hover:border-control-border',
    destructive: 'bg-error text-on-primary hover:opacity-95',
    ghost: 'bg-transparent text-primary hover:bg-primary-container',
  };

  const isDisabled = disabled || loading;

  return (
    <motion.button
      type={type}
      whileTap={isDisabled ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.15 }}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-sm min-h-[52px] px-lg rounded-md font-label text-label transition-colors duration-quick focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 ${isDisabled ? 'bg-disabled text-disabled-text cursor-not-allowed border border-transparent' : variants[variant]
        } ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </motion.button>
  );
}

export function Card({ children, className = '', selected = false, onClick, ...props }) {
  const Component = onClick ? motion.button : 'div';
  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      transition={{ duration: 0.15 }}
      className={`bg-surface rounded-lg p-lg text-left transition-colors duration-quick ${selected
        ? 'border-2 border-primary bg-primary-container/40'
        : 'border border-border hover:border-control-border'
        } ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}

export const InputField = React.forwardRef(function InputField(
  {
    label,
    required = false,
    hint,
    error,
    id,
    className = '',
    ...props
  },
  ref
) {
  const inputId = id || `input-${label?.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="flex flex-col gap-xs w-full">
      {label && (
        <label htmlFor={inputId} className="font-label text-label text-text">
          {label}
          {required && <span className="text-error ml-1">*</span>}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={`w-full min-h-[52px] px-md rounded-md bg-surface text-text font-body text-body border ${
          error ? 'border-error focus:border-error focus:ring-error' : 'border-control-border focus:border-primary focus:ring-primary'
        } ${className}`}
        {...props}
      />
      {hint && !error && <span className="font-caption text-caption text-text-secondary">{hint}</span>}
      {error && (
        <span role="alert" className="font-caption text-caption text-error">
          {error}
        </span>
      )}
    </div>
  );
});

export function StatusChip({ status, label: customLabel, tone: customTone }) {
  const mapped = STATUS_LABELS[status] || { label: customLabel || status, tone: customTone || 'info' };
  const label = customLabel || mapped.label;
  const tone = customTone || mapped.tone;

  const toneClasses = {
    success: 'bg-success-container text-success',
    warning: 'bg-warning-container text-warning',
    error: 'bg-error-container text-error',
    info: 'bg-primary-container text-primary',
  };

  const dotClasses = {
    success: 'bg-success',
    warning: 'bg-warning',
    error: 'bg-error',
    info: 'bg-primary',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-sm py-xs rounded-pill font-caption text-caption font-semibold ${toneClasses[tone] || toneClasses.info
        }`}
    >
      <span className={`w-2 h-2 rounded-pill ${dotClasses[tone] || dotClasses.info}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export function OtpInput({ length = 6, value = '', onChange, label = 'Enter code' }) {
  const inputsRef = useRef([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  const handleDigit = (idx, char) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      onChange(next.join(''));
      return;
    }
    if (clean.length > 1) {
      const pasted = clean.slice(0, length);
      onChange(pasted);
      const focusIdx = Math.min(length - 1, pasted.length - 1);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    onChange(next.join(''));
    if (idx < length - 1) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-sm">
      <span className="sr-only">{label}</span>
      <div className="flex items-center justify-between gap-sm" role="group" aria-label={label}>
        {digits.map((d, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputsRef.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            value={d}
            aria-label={`${label} digit ${idx + 1}`}
            onChange={(e) => handleDigit(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className="w-12 h-14 text-center rounded-md border border-control-border bg-surface text-heading font-heading tabular-nums text-text focus:border-primary focus:ring-2 focus:ring-focus"
          />
        ))}
      </div>
    </div>
  );
}

export function PriceBreakdown({ pricing }) {
  if (!pricing) return null;
  const rows = [
    { label: 'Service base charge', amount: pricing.baseAmountPaise },
    pricing.durationChargePaise > 0 && { label: 'Duration / extended hours', amount: pricing.durationChargePaise },
    pricing.equipmentAmountPaise > 0 && { label: 'Equipment rental add-on', amount: pricing.equipmentAmountPaise },
    pricing.platformFeePaise > 0 && { label: 'Platform coordination fee', amount: pricing.platformFeePaise },
    pricing.discountPaise > 0 && { label: `Promo discount (${pricing.promoCode})`, amount: -pricing.discountPaise, highlight: 'text-success' },
    { label: 'Taxes (GST 18% demo)', amount: pricing.taxPaise },
    pricing.equipmentDepositPaise > 0 && { label: 'Refundable equipment deposit', amount: pricing.equipmentDepositPaise },
  ].filter(Boolean);

  return (
    <div className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
      <h3 className="font-section text-section text-text">Price breakdown</h3>
      <div className="flex flex-col gap-sm">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-sm">
            <span className="font-body text-body text-text-secondary">{r.label}</span>
            <span className={`font-label text-label tabular-nums ${r.highlight || 'text-text'}`}>
              {r.amount < 0 ? `-${formatInrPaise(Math.abs(r.amount))}` : formatInrPaise(r.amount)}
            </span>
          </div>
        ))}
      </div>
      <div className="border-t border-border pt-md flex items-center justify-between">
        <span className="font-section text-section text-text">Total payable</span>
        <span className="font-amount text-amount text-primary tabular-nums">
          {formatInrPaise(pricing.totalPaise)}
        </span>
      </div>
    </div>
  );
}

export function Timeline({ steps }) {
  return (
    <ol className="flex flex-col gap-md" aria-label="Status timeline">
      {steps.map((step, idx) => (
        <li key={step.key || idx} className="flex items-start gap-md">
          <div className="flex flex-col items-center">
            <span
              className={`w-7 h-7 rounded-pill flex items-center justify-center border ${step.done
                ? 'bg-success border-success text-on-primary'
                : step.active
                  ? 'bg-primary border-primary text-on-primary'
                  : 'bg-background border-border text-text-secondary'
                }`}
            >
              {step.done ? <Check className="w-4 h-4" /> : <span className="text-caption font-semibold">{idx + 1}</span>}
            </span>
            {idx < steps.length - 1 && (
              <span className={`w-0.5 h-6 mt-1 ${step.done ? 'bg-success' : 'bg-border'}`} aria-hidden="true" />
            )}
          </div>
          <div className="flex flex-col pt-0.5">
            <span className={`font-label text-label ${step.active || step.done ? 'text-text' : 'text-text-secondary'}`}>
              {step.title}
            </span>
            {step.subtitle && <span className="font-caption text-caption text-text-secondary">{step.subtitle}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function RatingStars({ value = 0, onChange, readonly = false }) {
  return (
    <div className="flex items-center gap-sm" role={readonly ? 'img' : 'radiogroup'} aria-label={`Rating ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        return (
          <button
            key={star}
            type="button"
            disabled={readonly}
            onClick={() => !readonly && onChange?.(star)}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            aria-checked={filled}
            className="min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-md hover:bg-primary-container/50 transition-colors"
          >
            <Star
              className={`w-8 h-8 ${filled ? 'fill-warning text-warning' : 'text-control-border'}`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}

