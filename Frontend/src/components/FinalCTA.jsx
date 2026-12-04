import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function FinalCTA() {
  return (
    <section className="py-16 sm:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-3xl bg-[#354B3B] text-[#F7F1E6] p-8 sm:p-14 border border-[#829477]/30 shadow-md overflow-hidden">
          {/* Subtle botanical line decoration */}
          <svg
            viewBox="0 0 220 220"
            className="hidden sm:block absolute -right-6 -bottom-8 w-56 h-56 text-[#829477]/20 pointer-events-none select-none"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M20 200C70 150 115 95 190 35"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M90 130C68 110 66 80 94 68C114 90 112 112 90 130Z"
              fill="currentColor"
            />
            <path
              d="M140 85C134 56 156 36 184 38C184 66 164 82 140 85Z"
              fill="currentColor"
            />
          </svg>

          <div className="relative z-10 max-w-2xl space-y-5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#E6C879]">
              The Science of being &apos;her&apos;
            </p>
            <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#F7F1E6] font-['Fraunces',serif] leading-[1.18] tracking-tight">
              You deserve to feel informed, supported and truly seen.
            </h2>
            <p className="text-sm sm:text-base text-[#C4CBBE] leading-relaxed max-w-xl">
              Begin with one quiet check-in. Everything else grows at your pace.
            </p>
            <div className="pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#F7F1E6] hover:bg-[#EFE6D5] text-[#493C35] text-sm sm:text-base font-bold transition-colors shadow-xs"
              >
                <span>Join Baikology Today</span>
                <ArrowRight className="w-4 h-4 text-[#C77F62]" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
