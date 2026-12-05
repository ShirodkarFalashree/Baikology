
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Baby, ArrowRight, Sparkles, LogOut, Sun, Moon } from 'lucide-react';
import { getCurrentUser, getPregnancyProfile } from '../api/auth';
import { useTheme } from '../context/ThemeContext';

export default function JourneySelectionPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  const token = localStorage.getItem('baikology_token');

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        navigate('/login', { replace: true });
        return;
      }

      const response = await getCurrentUser(token);

      if (!response.success) {
        localStorage.removeItem('baikology_token');
        localStorage.removeItem('baikology_user');
        navigate('/login', { replace: true });
        return;
      }

      const latestUser =
        response.data?.data?.user ||
        response.data?.data ||
        response.data?.user ||
        response.data;

      if (!latestUser) {
        navigate('/login', { replace: true });
        return;
      }

      setUser(latestUser);
      localStorage.setItem('baikology_user', JSON.stringify(latestUser));
      setLoading(false);
    };

    loadUser();
  }, [token, navigate]);

  const handlePeriodCare = () => {
    localStorage.setItem('baikology_last_journey', 'period');
    navigate(
      user?.isOnboardingCompleted ? '/dashboard' : '/onboarding'
    );
  };

  const handlePregnancyCare = async () => {
  localStorage.setItem('baikology_last_journey', 'pregnancy');
  const response = await getPregnancyProfile(token);

  if (!response.success) {
    alert(response.message || 'Unable to check your pregnancy profile.');
    return;
  }

  const profile = response.data?.data ?? response.data;

  if (profile?.isCompleted) {
    navigate('/pregnancy-dashboard');
  } else {
    navigate('/pregnancy-onboarding');
  }
};

  const handleLogout = () => {
    localStorage.removeItem('baikology_token');
    localStorage.removeItem('baikology_user');
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif] transition-colors duration-300">
        Loading your health journeys...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-['Nunito_Sans',sans-serif] relative overflow-x-hidden px-5 py-8 sm:px-10 transition-colors duration-300">
      {/* Subtle botanical corner accent */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden opacity-20 dark:opacity-10">
        <svg
          className="absolute -top-24 -right-24 w-96 h-96 text-[#829477]"
          viewBox="0 0 200 200"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M150 20C110 40 85 85 85 140C135 125 170 80 150 20Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M120 45C100 85 95 120 90 155"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      </div>

      <div className="max-w-5xl mx-auto relative z-10">
        <header className="flex justify-between items-center mb-12 gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#829477] rounded-xl"
            aria-label="Return to Baikology homepage"
          >
            <img
              src="/baikology_logo_no_bg.png"
              alt="Baikology logo"
              className="w-9 h-9 object-contain group-hover:scale-105 transition-transform duration-200"
            />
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
              className="p-2 rounded-xl bg-[var(--bg-card)]/80 border border-[var(--border-chai)] text-[var(--text-primary)] hover:border-[#829477] transition-colors cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-[#E6C879]" />
              ) : (
                <Moon className="w-4 h-4 text-[#354B3B]" />
              )}
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-secondary)] hover:text-[#C77F62] px-3.5 py-2 rounded-xl bg-[var(--bg-card)]/80 border border-[var(--border-chai)] hover:border-[#C77F62] transition-colors cursor-pointer"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#829477]/15 border border-[#829477]/30 text-[var(--text-primary)] text-[11px] font-bold uppercase tracking-wider font-['Plus_Jakarta_Sans',sans-serif] mb-4">
            <Sparkles size={14} className="text-[#829477]" />
            <span>Your Personal Health Journey</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight leading-tight mb-3">
            What would you like to focus on?
          </h2>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
            Choose the care journey that best matches your current needs.
            You can explore either journey whenever you need.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-7">
          {/* Period Care */}
          <button
            onClick={handlePeriodCare}
            className="text-left bg-[var(--bg-card)] rounded-[22px] p-8 border border-[var(--border-chai)] hover:border-[#C77F62] soft-shadow-lg hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-14 h-14 rounded-[16px] bg-[#C77F62]/15 border border-[#C77F62]/30 flex items-center justify-center mb-6">
                <Heart size={28} className="text-[#C77F62]" />
              </div>

              <h3 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mb-3">
                Period Care
              </h3>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-7">
                Understand your menstrual cycle, track your periods,
                explore mood insights and learn about menstrual wellness.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-[#354B3B] text-[#F7F1E6] text-xs font-semibold font-['Plus_Jakarta_Sans',sans-serif] group-hover:bg-[#2a3c2f] transition-colors self-start">
              <span>Explore Period Care</span>
              <ArrowRight size={15} className="text-[#E6C879] group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Pregnancy Care */}
          <button
            onClick={handlePregnancyCare}
            className="text-left bg-[var(--bg-card)] rounded-[22px] p-8 border border-[var(--border-chai)] hover:border-[#829477] soft-shadow-lg hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-14 h-14 rounded-[16px] bg-[#B9A8C9]/20 border border-[#B9A8C9]/40 flex items-center justify-center mb-6">
                <Baby size={30} className="text-[#B9A8C9]" />
              </div>

              <h3 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mb-3">
                Pregnancy Care
              </h3>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-7">
                Follow your pregnancy journey, discover weekly baby
                development and explore maternal wellness guidance.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-[#354B3B] text-[#F7F1E6] text-xs font-semibold font-['Plus_Jakarta_Sans',sans-serif] group-hover:bg-[#2a3c2f] transition-colors self-start">
              <span>Explore Pregnancy Care</span>
              <ArrowRight size={15} className="text-[#E6C879] group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>

        <p className="text-center text-xs text-[var(--text-secondary)] mt-10">
          Your health journey is personal. Choose what feels right for you.
        </p>
      </div>
    </div>
  );
}
