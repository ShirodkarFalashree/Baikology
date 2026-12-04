import React from 'react';
import { ClipboardList, Compass, Sun } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Tell us about yourself.',
    description:
      'Share a few gentle details about your cycle rhythm, mood, or life stage—no invasive questions.',
    icon: ClipboardList,
    badgeBg: 'bg-[#E6C879]/10 text-[#493C35] dark:text-[#E6C879]',
  },
  {
    number: '02',
    title: 'Discover your personalised wellness space.',
    description:
      'Unlock tailored cycle phase insights, Dear Diary, and BaiKnows guides adapted to you.',
    icon: Compass,
    badgeBg: 'bg-[#829477]/10 text-[#354B3B] dark:text-[#C4CBBE]',
  },
  {
    number: '03',
    title: 'Understand yourself, one day at a time.',
    description:
      'Notice patterns softly across weeks and months, and share only what you choose with BaiBond.',
    icon: Sun,
    badgeBg: 'bg-[#C77F62]/10 text-[#C77F62]',
  },
];

export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-24 border-t border-[var(--border-chai)] bg-[var(--bg-card-alt)]/35"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-[#829477] mb-2">
            How It Works
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
            Your journey, your way.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="bg-[var(--bg-card)] rounded-2xl p-6 sm:p-7 border border-[var(--border-chai)] shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-10 h-10 rounded-xl ${step.badgeBg} flex items-center justify-center`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-extrabold tracking-widest text-[var(--text-secondary)]">
                    STEP {step.number}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[var(--text-primary)] font-['Nunito_Sans',sans-serif]">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
