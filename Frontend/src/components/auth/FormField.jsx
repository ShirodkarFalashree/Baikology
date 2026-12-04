import React from 'react';
import { AlertCircle } from 'lucide-react';

export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  error,
  helperText,
  autoComplete,
  required = false,
  disabled = false,
  children,
}) {
  return (
    <div className="space-y-1.5 text-left">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="block text-xs font-bold text-[var(--text-primary)] tracking-tight font-['Plus_Jakarta_Sans',sans-serif]"
        >
          {label} {required && <span className="text-[#C77F62]">*</span>}
        </label>
        {helperText && !error && (
          <span className="text-[11px] text-[var(--text-secondary)]">{helperText}</span>
        )}
      </div>

      <div className="relative">
        {children ? (
          children
        ) : (
          <input
            id={id}
            name={id}
            type={type}
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            placeholder={placeholder}
            autoComplete={autoComplete}
            required={required}
            disabled={disabled}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`w-full px-4 py-3 text-sm text-[var(--text-primary)] bg-[var(--bg-canvas)] rounded-[14px] border transition-all duration-200 outline-none placeholder:text-[var(--text-secondary)]/55 ${
              error
                ? 'border-[#C77F62] bg-[#C77F62]/10 focus:border-[#C77F62] focus:ring-2 focus:ring-[#C77F62]/25'
                : 'border-[var(--border-chai)] focus:border-[#354B3B] dark:focus:border-[#829477] focus:ring-2 focus:ring-[#829477]/25 hover:border-[#829477]/70'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          />
        )}
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs text-[#C77F62] font-semibold flex items-center gap-1.5 animate-in fade-in duration-150 pt-0.5"
        >
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
