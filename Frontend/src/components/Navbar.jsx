import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, Moon, Sun, ArrowRight } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Minimal botanical emblem representing growth, womanhood, and life stages.
 */
export function BaikologyEmblem({ className = 'w-10 h-10' }) {
  return (
    <div className={`${className} flex items-center justify-center shrink-0`}>
      <img
        src="/baikology_logo_no_bg.png"
        alt="Baikology logo"
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const isLoggedIn = Boolean(localStorage.getItem('baikology_token'));

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 18);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Home', href: '#home' },
    { label: 'Explore', href: '#explore' },
    { label: 'About Us', href: '#privacy' },
    { label: 'FAQs', href: '#faqs' },
  ];

  const handleNavClick = (e, href) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const el = document.querySelector(href);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/' + href);
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 motion-reduce:transition-none ${
        isScrolled
          ? 'bg-[var(--bg-canvas)]/75 backdrop-blur-md py-3  shadow-xs'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Left: Baikology Logo & Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#829477] rounded-xl"
          aria-label="Baikology Home"
        >
          <BaikologyEmblem className="w-10 h-10 group-hover:scale-105 transition-transform duration-200 motion-reduce:transition-none" />
          <div className="flex flex-col">
            <span className="text-xl font-semibold tracking-tight text-[var(--text-primary)] font-['Fraunces',serif]">
              Baikology
            </span>
            <span className="text-[10px] tracking-wide text-[var(--text-secondary)] font-medium hidden sm:inline -mt-1">
              The science of being 'her'
            </span>
          </div>
        </Link>

        {/* Centre: Minimal Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-1 bg-[var(--bg-card)]/90 px-3 py-1.5 rounded-xl border border-[var(--border-chai)]"
        >
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href)}
              className="px-3.5 py-1.5 text-sm font-semibold text-[var(--text-primary)] hover:text-[#C77F62] hover:bg-[var(--bg-canvas)] rounded-lg transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Theme Toggle + Log In / Get Started */}
        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to Ghar Cream (Light)' : 'Switch to Forest Night (Dark)'}
            className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-chai)] text-[var(--text-primary)] hover:border-[#829477] transition-colors"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#E6C879]" />
            ) : (
              <Moon className="w-4 h-4 text-[#354B3B]" />
            )}
          </button>

          {isLoggedIn ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-[#F7F1E6] bg-[#354B3B] hover:bg-[#2a3c2f] transition-colors shadow-xs"
            >
              <span>My Dashboard</span>
              <ArrowRight className="w-4 h-4 text-[#E6C879]" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card)] border border-transparent hover:border-[var(--border-chai)] transition-colors"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-[#F7F1E6] bg-[#354B3B] hover:bg-[#2a3c2f] transition-colors shadow-xs"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 text-[#E6C879]" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-chai)]"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#E6C879]" />
            ) : (
              <Moon className="w-4 h-4 text-[#354B3B]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-chai)] text-[var(--text-primary)]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-2 mx-4 p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-chai)] shadow-lg space-y-3">
          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="pt-3 border-t border-[var(--border-chai)] flex flex-col gap-2">
            {isLoggedIn ? (
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#354B3B] text-[#F7F1E6] text-sm font-bold text-center"
              >
                My Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-2.5 rounded-xl border border-[var(--border-chai)] text-[var(--text-primary)] text-sm font-semibold text-center"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-[#354B3B] text-[#F7F1E6] text-sm font-bold text-center"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
