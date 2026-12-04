import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';

export default function PasswordStrength({ password = '' }) {
  if (!password) return null;

  const lengthValid = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  let score = 0;
  if (lengthValid) score += 1;
  if (hasLetter && hasNumber) score += 1;
  if (hasSpecial || password.length >= 12) score += 1;

  const levels = [
    { label: 'A gentle start', barColor: 'bg-[#C77F62]', textColor: 'text-[#C77F62]', width: '33%' },
    { label: 'Getting cozier', barColor: 'bg-[#E6C879]', textColor: 'text-[#876F14] dark:text-[#E6C879]', width: '66%' },
    { label: 'Lovely & secure', barColor: 'bg-[#829477]', textColor: 'text-[#354B3B] dark:text-[#829477]', width: '100%' },
  ];

  const currentLevel = levels[Math.max(0, Math.min(score - 1, 2))] || levels[0];

  return (
    <div className="space-y-2 pt-1 animate-in fade-in duration-200">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[var(--text-secondary)] flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#829477]" />
          Password strength:
        </span>
        <span className={`font-bold ${currentLevel.textColor}`}>
          {currentLevel.label}
        </span>
      </div>

      {/* Progress track */}
      <div className="h-2 w-full bg-[var(--border-chai)]/40 rounded-full overflow-hidden p-0.5">
        <div
          className={`h-full rounded-full transition-all duration-300 ${currentLevel.barColor}`}
          style={{ width: currentLevel.width }}
        />
      </div>

      {/* Gentle requirement checklist */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
              lengthValid
                ? 'bg-[#829477]/25 text-[#354B3B] dark:text-[#F7F1E6]'
                : 'bg-[var(--border-chai)]/40 text-[var(--text-secondary)]'
            }`}
          >
            {lengthValid ? <Check className="w-2.5 h-2.5" /> : '•'}
          </span>
          <span>At least 8 characters</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
              hasLetter && hasNumber
                ? 'bg-[#829477]/25 text-[#354B3B] dark:text-[#F7F1E6]'
                : 'bg-[var(--border-chai)]/40 text-[var(--text-secondary)]'
            }`}
          >
            {hasLetter && hasNumber ? <Check className="w-2.5 h-2.5" /> : '•'}
          </span>
          <span>Letters &amp; numbers</span>
        </div>
      </div>
    </div>
  );
}
