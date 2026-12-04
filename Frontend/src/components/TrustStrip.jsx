import React from 'react';
import { Flower2, Heart, HelpCircle } from 'lucide-react';

export default function TrustStrip() {
  const trustItems = [
    {
      icon: Flower2,
      iconBg: 'bg-[#C77F62]/20',
      iconColor: 'text-[#C77F62]',
      text: "Your body isn't a mystery you have to solve alone.",
    },
    {
      icon: Heart,
      iconBg: 'bg-[#B9A8C9]/25',
      iconColor: 'text-[#B9A8C9]',
      text: 'Your feelings deserve space, too.',
    },
    {
      icon: HelpCircle,
      iconBg: 'bg-[#829477]/20',
      iconColor: 'text-[#829477]',
      text: 'Questions are always welcome here.',
    },
  ];

  return (
    <section className="py-6 sm:py-8 bg-[var(--bg-card-alt)]/55 border-y border-[var(--border-chai)] backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {trustItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={index}
                className="flex items-center gap-3.5 p-3.5 sm:p-4 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-chai)] shadow-xs hover:scale-[1.01] transition-transform"
              >
                <div
                  className={`w-10 h-10 rounded-2xl ${item.iconBg} flex items-center justify-center flex-shrink-0 shadow-xs`}
                >
                  <Icon className={`w-5 h-5 ${item.iconColor}`} />
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
