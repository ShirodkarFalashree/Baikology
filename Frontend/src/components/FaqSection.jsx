import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Is my Dear Diary conversation ever visible to my partner?',
    a: 'Never. Your Dear Diary messages, raw AI replies, personal mood notes, and private symptoms are strictly private. If you explicitly turn on AI emotional hints in BaiBond, your partner only receives short, generic care suggestions—and you can review or revoke any insight anytime.',
  },
  {
    q: 'How does BaiBond partner connection work?',
    a: 'Your partner registers as a Partner using your BaiBond code or registered email, which sends you a connection request. Only after you accept can they connect, and all sharing permissions start OFF until you toggle them on.',
  },
  {
    q: 'What if my predicted period date is slightly off?',
    a: 'Every body has natural variation. In My Cycle, you can tap "Log Period Start" anytime to enter your actual period start date, and Baikology immediately shifts your cycle phases and future predictions.',
  },
  {
    q: 'Does Baikology replace a doctor or medical diagnosis?',
    a: 'No. Baikology provides science-informed health education and personal tracking to help you feel informed and prepared, not medical diagnoses or prescriptions.',
  },
];

export default function FaqSection() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section
      id="faqs"
      className="py-16 sm:py-24 border-t border-[var(--border-chai)] bg-[var(--bg-card-alt)]/35"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[#829477] mb-2">
            FAQs
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
            Questions, gently answered.
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-chai)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#829477] shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-chai)]/60 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
