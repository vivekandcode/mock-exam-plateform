import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  error?: string;
  idPrefix?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error,
  idPrefix = 'otp-digit',
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
  };

  const handleChange = (idx: number, raw: string) => {
    const numeric = raw.replace(/\D/g, '');
    if (!numeric) {
      const next = [...digits];
      next[idx] = '';
      onChange(next.join(''));
      return;
    }

    const next = [...digits];
    if (numeric.length > 1) {
      // Handle multi-digit entry (e.g., mobile autofill)
      for (let i = 0; i < numeric.length && idx + i < length; i += 1) {
        next[idx + i] = numeric[i]!;
      }
      onChange(next.join(''));
      focusIndex(Math.min(idx + numeric.length, length - 1));
      return;
    }

    next[idx] = numeric;
    onChange(next.join(''));
    if (idx < length - 1) {
      focusIndex(idx + 1);
    }
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[idx] && idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        onChange(next.join(''));
        focusIndex(idx - 1);
        e.preventDefault();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusIndex(idx - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusIndex(idx + 1);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    const next = Array.from({ length }, (_, idx) => pasted[idx] ?? '');
    onChange(next.join(''));
    focusIndex(Math.min(pasted.length, length - 1));
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            id={`${idPrefix}-${idx}`}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            disabled={disabled}
            value={digit}
            aria-label={`OTP digit ${idx + 1}`}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            className={`h-12 w-full rounded-lg border bg-white text-center text-lg font-semibold text-slate-900 shadow-sm transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
              error
                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
            }`}
          />
        ))}
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

