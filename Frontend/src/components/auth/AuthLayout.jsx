import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Moon, Sun } from 'lucide-react';
import { BaikologyEmblem } from '../Navbar';
import { useTheme } from '../../context/ThemeContext';

export default function AuthLayout({
  children,
  leftEyebrow,
  leftHeadline,
  leftSupportingText,
  leftIllustration,
  leftTagline,
  reassuranceText = 'Your personal health journey deserves privacy.',
}) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-['Nunito_Sans',sans-serif] selection:bg-[#C77F62]/25 selection:text-[var(--text-primary)] relative flex flex-col justify-between overflow-x-hidden transition-colors duration-200">
      {/* Subtle Botanical Corner Decor */}
      <svg
        viewBox="0 0 180 180"
        className="hidden lg:block absolute top-16 left-0 w-36 h-36 text-[#829477]/15 pointer-events-none select-none -z-10"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 140C45 100 85 65 145 35"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M60 95C42 82 40 58 62 48C78 65 78 82 60 95Z"
          fill="currentColor"
        />
        <path
          d="M100 62C95 40 112 24 134 26C134 48 118 60 100 62Z"
          fill="currentColor"
        />
      </svg>

      {/* Top Header Navigation */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#829477] rounded-xl"
          aria-label="Return to Baikology homepage"
        >
          <BaikologyEmblem className="w-9 h-9 group-hover:scale-105 transition-transform duration-200" />
          <div className="flex flex-col">
            <span className="text-xl font-semibold tracking-tight text-[var(--text-primary)] font-['Fraunces',serif]">
              Baikology
            </span>
            <span className="text-[10px] tracking-wide text-[var(--text-secondary)] font-medium hidden sm:inline -mt-1">
              The Science of being &apos;her&apos;.
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to Ghar Cream (Light)' : 'Switch to Forest Night (Dark)'}
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-chai)] text-[var(--text-primary)] hover:border-[#829477] transition-colors"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#E6C879]" />
            ) : (
              <Moon className="w-4 h-4 text-[#354B3B]" />
            )}
          </button>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3.5 py-2 rounded-xl bg-[var(--bg-card)]/70 border border-[var(--border-chai)] hover:border-[#829477] transition-colors font-['Plus_Jakarta_Sans',sans-serif]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      {/* Main Two-Column Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start w-full">
          {/* Left Column: Warm Brand Area & Visual */}
          <div className="order-1 lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-4 lg:space-y-5">
            {leftEyebrow && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[14px] bg-[#E6C879]/30 border border-[#E6C879]/60 text-[11px] font-bold tracking-wider text-[var(--text-primary)] uppercase font-['Plus_Jakarta_Sans',sans-serif]">
                <span>{leftEyebrow}</span>
              </div>
            )}

            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-semibold text-[var(--text-primary)] leading-[1.16] font-['Fraunces',serif] tracking-tight">
              {leftHeadline}
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-md font-normal">
              {leftSupportingText}
            </p>

            {/* Illustration (desktop only) */}
            <div className="hidden lg:block w-full pt-1">{leftIllustration}</div>

            {leftTagline && (
              <p className="hidden lg:block text-xs font-semibold text-[#C77F62] italic pt-1">
                &ldquo;{leftTagline}&rdquo;
              </p>
            )}
          </div>

          {/* Right Column: Registration / Auth Card */}
          <div className="order-2 lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md bg-[var(--bg-card)] rounded-[22px] p-6 sm:p-8 border border-[var(--border-chai)] soft-shadow-lg relative">
              {children}

              {/* Small Reassurance under card content */}
              <div className="mt-6 pt-5 border-t border-[var(--border-chai)]/70 flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-secondary)] text-center">
                <ShieldCheck className="w-4 h-4 text-[#829477] flex-shrink-0" />
                <span>{reassuranceText}</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Reassuring Footer */}
      <footer className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 text-center text-xs text-[var(--text-secondary)] border-t border-[var(--border-chai)]/60 mt-6">
        <p className="flex items-center justify-center gap-1.5 flex-wrap">
          <span>Baikology is an educational companion.</span>
          <span>•</span>
          <span>Private by design. No shame. No judgment.</span>
        </p>
      </footer>
    </div>
  );
}
