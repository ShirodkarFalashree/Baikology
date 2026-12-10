import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sprout, Sun, Flower2, Baby, Sparkles, ArrowRight } from 'lucide-react';

const LIFE_STAGES = [
  {
    id: 'teen',
    title: 'Teenage years',
    subtitle: 'First cycles & gentle curiosity',
    icon: Sprout,
    accentBg: 'bg-[#829477]/10',
    accentText: 'text-[#354B3B] dark:text-[#C4CBBE]',
    description:
      'Understanding irregular early periods, cramps, and emotional shifts without embarrassment or scary myths.',
    highlights: ['Gentle cycle basics', 'Private Dear Diary', 'Judgment-free answers'],
  },
  {
    id: 'young-adult',
    title: 'Young adulthood',
    subtitle: 'Studies, work & finding your rhythm',
    icon: Sun,
    accentBg: 'bg-[#E6C879]/10',
    accentText: 'text-[#493C35] dark:text-[#E6C879]',
    description:
      'Navigating stress, PCOS/PCOD questions, mood patterns, and building body literacy at your own pace.',
    highlights: ['Cycle phase insights', 'PCOS & hormone guides', 'Daily mood check-ins'],
  },
  {
    id: 'adulthood',
    title: 'Adulthood',
    subtitle: 'Balance, partnership & self-care',
    icon: Flower2,
    accentBg: 'bg-[#B9A8C9]/10',
    accentText: 'text-[#493C35] dark:text-[#B9A8C9]',
    description:
      'Supporting physical energy, emotional clarity, and optional consent-first partner understanding through BaiBond.',
    highlights: ['Smart period predictions', 'BaiBond partner care', 'Emotional wellbeing'],
  },
  {
    id: 'motherhood',
    title: 'Motherhood & pregnancy',
    subtitle: 'Conception, pregnancy & postpartum care',
    icon: Baby,
    accentBg: 'bg-[#C77F62]/10',
    accentText: 'text-[#C77F62]',
    description:
      'A dedicated, calming pregnancy and postpartum companion respecting your changing body and emotional needs.',
    highlights: ['Trimester guidance', 'Pregnancy wellness log', 'Supportive companion AI'],
  },
  {
    id: 'midlife',
    title: 'Midlife & menopause',
    subtitle: 'Perimenopause & grounded transition',
    icon: Sparkles,
    accentBg: 'bg-[#D7C6AE]/80',
    accentText: 'text-[#493C35] dark:text-[#F7F1E6]',
    description:
      'Tracking shifting cycles, sleep, and emotional wellbeing with warmth—honoring a powerful stage of life.',
    highlights: ['Irregular cycle tracking', 'Mood & rest reflections', 'Science-informed guides'],
  },
];

export default function LifeStagesSection() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState('young-adult');
  const activeStage = LIFE_STAGES.find((s) => s.id === activeId) || LIFE_STAGES[1];
  const ActiveIcon = activeStage.icon;

  return (
    <section
      id="life-stages"
      className="py-16 sm:py-24 border-y border-[var(--border-chai)] bg-[var(--bg-card-alt)]/45"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-[#829477] mb-2">
            Inclusive Wellness
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight mb-2">
            For every stage of her.
          </h2>
          <p className="text-base sm:text-lg text-[var(--text-secondary)]">
            A safe space, at every phase.
          </p>
        </div>

        {/* Interactive Stage Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
          {LIFE_STAGES.map((stage) => {
            const Icon = stage.icon;
            const isActive = stage.id === activeId;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveId(stage.id)}
                className={`p-4 rounded-2xl border text-left transition-all flex flex-col gap-2.5 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--bg-card)] border-[#354B3B] dark:border-[#829477] shadow-sm ring-1 ring-[#354B3B]/20'
                    : 'bg-[var(--bg-card)]/65 border-[var(--border-chai)] hover:border-[#829477]/60'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl ${stage.accentBg} flex items-center justify-center`}
                >
                  <Icon className={`w-4 h-4 ${stage.accentText}`} />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                    {stage.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                    {stage.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Detail Card */}
        <div className="bg-[var(--bg-card)] rounded-2xl p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-xl ${activeStage.accentBg} flex items-center justify-center`}
              >
                <ActiveIcon className={`w-5 h-5 ${activeStage.accentText}`} />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                  {activeStage.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] font-medium">
                  {activeStage.subtitle}
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed pt-1">
              {activeStage.description}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {activeStage.highlights.map((item) => (
                <span
                  key={item}
                  className="text-xs font-semibold px-3 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-chai)] text-[var(--text-primary)]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <button
  type="button"
  onClick={() =>
    navigate('/register', {
      state: { lifeStage: activeStage.id },
    })
  }
  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs sm:text-sm font-bold transition-colors shrink-0"
>
  <span>Explore this stage</span>
  <ArrowRight className="w-4 h-4 text-[#E6C879]" />
</button>
        </div>
      </div>
    </section>
  );
}
