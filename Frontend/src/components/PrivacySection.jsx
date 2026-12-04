import React from 'react';
import { Lock, ShieldCheck, SlidersHorizontal, EyeOff } from 'lucide-react';

export default function PrivacySection() {
  const pillars = [
    {
      icon: Lock,
      title: 'Private by default',
      description:
        'Your Dear Diary chats, personal mood notes, and health questions stay strictly yours—never sold to advertisers or data brokers.',
    },
    {
      icon: SlidersHorizontal,
      title: 'Consent-based partner sharing',
      description:
        'Through BaiBond, every sharing permission starts OFF. You choose whether to share cycle phases, period dates, or AI-safe care hints—and can revoke anytime.',
    },
    {
      icon: EyeOff,
      title: 'No raw messages exposed',
      description:
        'Even when AI emotional hints are enabled, your partner never sees your actual diary messages, private symptoms, or personal notes.',
    },
  ];

  return (
    <section id="privacy" className="py-16 sm:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="bg-[var(--bg-card)] rounded-3xl p-8 sm:p-12 border border-[var(--border-chai)] shadow-xs">
          <div className="max-w-2xl mb-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-lg bg-[#829477]/20 text-xs font-bold text-[#354B3B] dark:text-[#C4CBBE] uppercase tracking-wider mb-3">
              <ShieldCheck className="w-4 h-4 text-[#829477]" />
              <span>Privacy &amp; Trust</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight mb-3">
              Your body. Your story. Your privacy.
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Personal wellness information belongs to you alone. Whether you use Baikology solo or connect a partner through BaiBond, every boundary is respected.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] space-y-2.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#354B3B] text-[#F7F1E6] flex items-center justify-center">
                    <Icon className="w-5 h-5 text-[#E6C879]" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] font-['Nunito_Sans',sans-serif]">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
