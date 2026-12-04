import React, { useState } from 'react';
import FormField from './FormField';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder = '••••••••',
  error,
  helperText,
  autoComplete = 'current-password',
  required = false,
  disabled = false,
}) {
  const [showPassword, setShowPassword] = useState(false);

  const toggleVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <FormField
      id={id}
      label={label}
      error={error}
      helperText={helperText}
      required={required}
    >
      <div className="relative flex items-center">
        <input
          id={id}
          name={id}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full pl-4 pr-11 py-3 text-sm text-[var(--text-primary)] bg-[var(--bg-canvas)] rounded-[14px] border transition-all duration-200 outline-none placeholder:text-[var(--text-secondary)]/55 ${
            error
              ? 'border-[#C77F62] bg-[#C77F62]/10 focus:border-[#C77F62] focus:ring-2 focus:ring-[#C77F62]/25'
              : 'border-[var(--border-chai)] focus:border-[#354B3B] dark:focus:border-[#829477] focus:ring-2 focus:ring-[#829477]/25 hover:border-[#829477]/70'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        />
        <button
          type="button"
          onClick={toggleVisibility}
          disabled={disabled}
          aria-label={showPassword ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-3 p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-chai)]/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#829477]"
        >
          {showPassword ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </FormField>
  );
}
