import React from 'react';
import { Link } from 'react-router-dom';
import { BaikologyEmblem } from './Navbar';
import { Mail, ArrowUp } from 'lucide-react';

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[var(--bg-card)] border-t border-[var(--border-chai)] pt-14 pb-10 text-[var(--text-primary)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 pb-10 border-b border-[var(--border-chai)]">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-3.5">
            <Link to="/" className="flex items-center gap-2.5 w-fit">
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
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-sm">
              A warm, science-informed women&apos;s wellness ecosystem built with Modern Desi Comfort—supporting every stage of her journey.
            </p>
          </div>

          {/* About Us & Features */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Explore
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
              <li>
                <a href="#privacy" className="hover:text-[var(--text-primary)] transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href="#explore" className="hover:text-[var(--text-primary)] transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#life-stages" className="hover:text-[var(--text-primary)] transition-colors">
                  Life Stages
                </a>
              </li>
              <li>
                <a href="#faqs" className="hover:text-[var(--text-primary)] transition-colors">
                  FAQs
                </a>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Trust &amp; Legal
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
              <li>
                <a href="#privacy" className="hover:text-[var(--text-primary)] transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-[var(--text-primary)] transition-colors">
                  Terms and Conditions
                </a>
              </li>
            </ul>
          </div>

          {/* Contact & Social */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Connect
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
              <li>
                <a
                  href="mailto:care@baikology.com"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#829477]" />
                  <span>Contact</span>
                </a>
              </li>
              <li className="flex items-center gap-3 pt-1">
                <a
                  href="#home"
                  aria-label="Instagram"
                  className="text-xs font-semibold hover:text-[#C77F62] transition-colors"
                >
                  Instagram
                </a>
                <span className="text-[var(--border-chai)]">•</span>
                <a
                  href="#home"
                  aria-label="LinkedIn"
                  className="text-xs font-semibold hover:text-[#C77F62] transition-colors"
                >
                  LinkedIn
                </a>
                <span className="text-[var(--border-chai)]">•</span>
                <a
                  href="#home"
                  aria-label="X"
                  className="text-xs font-semibold hover:text-[#C77F62] transition-colors"
                >
                  X
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <p>© {new Date().getFullYear()} Baikology. All rights reserved.</p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 font-semibold hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
