import React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarHeart,
  Smile,
  BookHeart,
  ShieldCheck,
  BookOpen,
  HeartHandshake,
  ArrowRight,
} from 'lucide-react';

const PILLARS = [
  {
    name: 'BaiBody',
    description: 'Cycle tracking and physical wellness tailored to your rhythm.',
    icon: CalendarHeart,
    iconBg: 'bg-[#C77F62]/18',
    iconColor: 'text-[#C77F62]',
    to: '/register',
  },
  {
    name: 'BaiMind',
    description: 'Mood tracking and emotional wellness with gentle insights.',
    icon: Smile,
    iconBg: 'bg-[#B9A8C9]/28',
    iconColor: 'text-[#685380] dark:text-[#B9A8C9]',
    to: '/register',
  },
  {
    name: 'Dear Diary',
    description: 'A private space to express thoughts and feelings freely.',
    icon: BookHeart,
    iconBg: 'bg-[#E6C879]/30',
    iconColor: 'text-[#6D5616] dark:text-[#E6C879]',
    to: '/register',
  },
  {
    name: 'BaiSafe',
    description: "Women's safety, awareness and calm everyday support.",
    icon: ShieldCheck,
    iconBg: 'bg-[#829477]/22',
    iconColor: 'text-[#354B3B] dark:text-[#829477]',
    to: '/register',
  },
  {
    name: 'BaiKnows',
    description: 'Learn about periods, PCOS, pregnancy and reproductive health.',
    icon: BookOpen,
    iconBg: 'bg-[#B9A8C9]/25',
    iconColor: 'text-[#354B3B] dark:text-[#B9A8C9]',
    to: '/register',
  },
  {
    name: 'BaiBond',
    description: 'Consent-first partner connection and thoughtful care support.',
    icon: HeartHandshake,
    iconBg: 'bg-[#C77F62]/20',
    iconColor: 'text-[#C77F62]',
    to: '/register',
  },
];

export default function FeaturesSection() {
  return (
    <section id="explore" className="py-16 sm:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-[#829477] mb-2">
            Explore Baikology
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight mb-3">
            Six pillars of gentle care
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Everything you need to understand your body and emotions — calm, minimal, and free from noise.
          </p>
        </div>

        {/* 6 Minimal Feature Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="bg-[var(--bg-card)] rounded-2xl p-6 border border-[var(--border-chai)] hover:border-[#829477] transition-all shadow-xs hover:shadow-sm flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-3">
                  <div
                    className={`w-11 h-11 rounded-xl ${item.iconBg} flex items-center justify-center`}
                  >
                    <Icon className={`w-5 h-5 ${item.iconColor}`} />
                  </div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)] font-['Nunito_Sans',sans-serif]">
                    {item.name}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <Link
                  to={item.to}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#354B3B] dark:text-[#829477] group-hover:text-[#C77F62] transition-colors w-fit"
                >
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform motion-reduce:transition-none" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
