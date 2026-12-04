
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';

export default function HeroSection({ onExploreClick }) {
  return (
    <section
      id="home"
      className="
        relative  mt-5
        min-h-[780px] sm:min-h-[820px] lg:min-h-[850px]
        overflow-hidden
        bg-[var(--bg-primary)]
      "
    >
      {/* Subtle divider below navbar */}
      {/* <div className="absolute top-14 left-0 w-full h-px bg-[#354B3B]/25 z-20" /> */}

      {/* Centered Hero Content */}
      <div className="
        relative z-10
        flex flex-col items-center
        text-center
        px-5 sm:px-8
        pt-28 sm:pt-32 lg:pt-24
      ">

        {/* Heading */}
        <h1 className="
          font-['Fraunces',serif]
          text-4xl sm:text-5xl lg:text-[64px]
          font-semibold
          leading-[1.15]
          tracking-tight
          text-[var(--text-primary)]
          max-w-5xl
          mb-5
        ">
          Every stage of her.
          <span className="text-[#829477] ml-2">
            Every part of her.
          </span>
        </h1>

        {/* Description */}
        <p className="
          text-sm sm:text-base lg:text-lg
          text-[var(--text-secondary)]
          leading-relaxed
          max-w-2xl
          mb-8
        ">
          Track your cycle, understand your emotions, and embrace your
          journey with{' '}
          <span className="font-bold text-[var(--text-primary)]">
            Baikology.
          </span>
        </p>

        {/* CTA Buttons */}
        <div className="
          flex flex-col sm:flex-row
          items-center justify-center
          gap-3 sm:gap-5
          mb-5
        ">
          <Link
            to="/register"
            className="
              inline-flex items-center justify-center gap-3
              px-8 py-3.5
              rounded-xl
              text-sm sm:text-base font-bold
              text-[#F7F1E6]
              bg-[#354B3B]
              hover:bg-[#2a3c2f]
              shadow-sm hover:shadow-md
              transition-all
            "
          >
            Start Your Journey
            <ArrowRight className="w-4 h-4 text-[#E6C879]" />
          </Link>

          <button
            type="button"
            onClick={onExploreClick}
            className="
              inline-flex items-center justify-center
              px-8 py-3.5
              rounded-xl
              text-sm sm:text-base font-bold
              text-[var(--text-primary)]
              bg-[var(--bg-card)]
              border border-[var(--border-chai)]
              hover:border-[#829477]
              transition-colors
            "
          >
            Explore Baikology
          </button>
        </div>

        {/* Privacy Statement */}
        <div className="
          flex items-center gap-2
          text-xs sm:text-sm
          font-medium
          text-[var(--text-secondary)]
        ">
          <ShieldCheck className="w-4 h-4 text-[#829477]" />
          Private by design. No shame. No judgment.
        </div>
      </div>

      {/* Bottom Illustration Area */}
      <div className="
        absolute bottom-0 left-0
        w-full
        h-[43%] sm:h-[46%] lg:h-[49%]
        z-0
      ">

        {/* Organic Wave Divider */}
        <svg
          className="absolute -top-12 sm:-top-16 left-0 w-full h-16 sm:h-20 z-10"
          viewBox="0 0 1440 100"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="
              M0 78
              C150 72 210 15 390 12
              C550 8 610 85 760 65
              C900 45 900 28 1050 30
              L1240 32
              Q1260 32 1260 50
              Q1260 75 1300 75
              L1440 75
            "
            stroke="#829477"
            strokeWidth="2"
            strokeOpacity="0.7"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Life Stage Image */}
        <div className="
          absolute inset-0
          flex items-end justify-center
          overflow-hidden
        ">
          <img
            src="/life_stage_landing.png"
            alt="Women across every stage of life"
            className="
              w-full h-full
              object-contain
              object-bottom
            "
          />
        </div>
      </div>
    </section>
  );
}
