
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Moon, Sun, Sparkles } from 'lucide-react';
import {
  savePregnancyProfile,
  getPregnancyProfile,
} from '../api/auth';
import { useTheme } from '../context/ThemeContext';

export default function PregnancyOnboardingPage({ editMode = false }) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const token = localStorage.getItem('baikology_token');

  const [form, setForm] = useState({
    lastMenstrualPeriod: '',
    knownDueDate: '',
    isFirstPregnancy: '',
    notes: '',
  });

  const [loading, setLoading] = useState(editMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');

  const formatDateInput = (value) => {
    if (!value) return '';

    return String(value).split('T')[0];
  };

  // Load existing profile when opening edit mode
  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }

    if (!editMode) return;

    const loadProfile = async () => {
      try {
        setLoading(true);

        const response = await getPregnancyProfile(token);

        if (!response.success) {
          setError(response.message || 'Unable to load your pregnancy profile.');
          return;
        }

        const profile = response.data?.data ?? response.data;

        if (!profile?.isCompleted) {
          navigate('/pregnancy-onboarding');
          return;
        }

        setForm({
          lastMenstrualPeriod: formatDateInput(profile.lastMenstrualPeriod),
          knownDueDate:
            profile.dueDateSource === 'user_provided' ||
            !profile.lastMenstrualPeriod
              ? formatDateInput(profile.dueDate)
              : '',
          isFirstPregnancy: profile.isFirstPregnancy || '',
          notes: profile.notes || '',
        });
      } catch (err) {
        console.error('Load pregnancy profile error:', err);
        setError('Unable to load your pregnancy details. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [editMode, navigate, token]);

  const updateField = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const calculateDueDate = (lmp) => {
    const date = new Date(`${lmp}T12:00:00`);
    date.setDate(date.getDate() + 280);

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!token) {
      navigate('/login');
      return;
    }

    if (!form.lastMenstrualPeriod && !form.knownDueDate) {
      setError('Please enter your last menstrual period date or known due date.');
      return;
    }

    if (form.lastMenstrualPeriod && form.lastMenstrualPeriod > todayString) {
      setError('Last menstrual period cannot be in the future.');
      return;
    }

    if (form.knownDueDate && form.knownDueDate < todayString) {
      setError('Please enter a valid future due date.');
      return;
    }

    const dueDate = form.lastMenstrualPeriod
      ? calculateDueDate(form.lastMenstrualPeriod)
      : form.knownDueDate;

    const payload = {
      lastMenstrualPeriod: form.lastMenstrualPeriod || null,
      dueDate,
      dueDateSource: form.lastMenstrualPeriod
        ? 'lmp_calculation'
        : 'user_provided',
      isFirstPregnancy: form.isFirstPregnancy,
      notes: form.notes.trim(),
    };

    try {
      setSaving(true);

      const response = await savePregnancyProfile(payload, token);

      if (!response.success) {
        setError(response.message || 'Unable to save your pregnancy profile.');
        return;
      }

      const storedUser = JSON.parse(
        localStorage.getItem('baikology_user') || '{}'
      );

      localStorage.setItem(
        'baikology_user',
        JSON.stringify({
          ...storedUser,
          pregnancyProfile: {
            ...(storedUser.pregnancyProfile || {}),
            ...payload,
            isCompleted: true,
          },
        })
      );

      navigate('/pregnancy-dashboard');
    } catch (err) {
      console.error('Save pregnancy profile error:', err);
      setError('Something went wrong while saving. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif]">
        Loading your pregnancy details...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-['Nunito_Sans',sans-serif] flex flex-col transition-colors duration-300">
      {/* Top Header */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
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
            type="button"
            onClick={() => navigate(editMode ? '/pregnancy-dashboard' : '/journey')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3.5 py-2 rounded-xl bg-[var(--bg-card)]/80 border border-[var(--border-chai)] hover:border-[#829477] transition-colors font-['Plus_Jakarta_Sans',sans-serif] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{editMode ? 'Back to dashboard' : 'Change journey'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start w-full">
          {/* Left Intro & Illustration */}
          <div className="lg:col-span-5 space-y-4 text-center lg:text-left">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#B9A8C9]/20 border border-[#B9A8C9]/40 text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif]">
              <Sparkles className="w-3.5 h-3.5 text-[#829477]" />
              <span>Pregnancy Care</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight leading-tight">
              {editMode ? 'Edit Pregnancy Details' : 'Your pregnancy journey'}
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {editMode
                ? 'Update your pregnancy information whenever your details change.'
                : 'Share a few details so we can organize helpful, week-by-week pregnancy information for you.'}
            </p>

            <div className="hidden lg:block relative pt-4">
              {/* Organic abstract backdrop blobs */}
              <div
                className="absolute -top-2 left-4 w-44 h-44 bg-[#E6C879]/25 pointer-events-none"
                style={{ borderRadius: '64% 36% 48% 52% / 44% 58% 42% 56%' }}
                aria-hidden="true"
              />
              <div
                className="absolute bottom-0 right-2 w-48 h-48 bg-[#B9A8C9]/25 pointer-events-none"
                style={{ borderRadius: '42% 58% 60% 40% / 55% 40% 60% 45%' }}
                aria-hidden="true"
              />
              <div
                className="absolute top-1/3 left-1/3 w-36 h-36 bg-[#C77F62]/15 pointer-events-none"
                style={{ borderRadius: '52% 48% 38% 62% / 60% 42% 58% 40%' }}
                aria-hidden="true"
              />

              <div className="relative z-10 grid grid-cols-2 gap-x-2 gap-y-4 items-end">
                {[
                  { src: '/older_adult.png', label: '1–3 Months', tilt: '-rotate-3 translate-y-2' },
                  { src: '/three_five_months.png', label: '3–5 Months', tilt: 'rotate-3 -translate-y-2' },
                  { src: '/six_seven_month.png', label: '6–7 Months', tilt: 'rotate-2 -translate-y-1' },
                  { src: '/eight_nine_months.png', label: '8–9 Months', tilt: '-rotate-2 translate-y-1' },
                ].map((stage) => (
                  <div
                    key={stage.src}
                    className={`relative flex flex-col items-center group transition-transform duration-300 hover:scale-105 ${stage.tilt}`}
                  >
                    <img
                      src={stage.src}
                      alt={`Pregnancy ${stage.label}`}
                      className="w-40 h-40 object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.12)]"
                    />
                    <span className="-mt-2 px-2.5 py-0.5 rounded-full bg-[var(--bg-card)]/90 border border-[var(--border-chai)] text-[10px] font-bold text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif] shadow-2xs">
                      {stage.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 bg-[var(--bg-card)] rounded-[24px] soft-shadow-lg border border-[var(--border-chai)] p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif] mb-2">
                  First day of your last menstrual period (LMP)
                </label>

                <input
                  type="date"
                  name="lastMenstrualPeriod"
                  value={form.lastMenstrualPeriod}
                  onChange={updateField}
                  max={todayString}
                  className="w-full rounded-[14px] border border-[var(--border-chai)] bg-[var(--bg-canvas)] text-[var(--text-primary)] p-3 text-sm outline-none focus:border-[#829477] focus:ring-2 focus:ring-[#829477]/20 transition-all"
                />
              </div>

              <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] font-bold">
                <div className="h-px bg-[var(--border-chai)] flex-1" />
                <span>OR</span>
                <div className="h-px bg-[var(--border-chai)] flex-1" />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif] mb-2">
                  Have you already been given an estimated due date?
                </label>

                <input
                  type="date"
                  name="knownDueDate"
                  value={form.knownDueDate}
                  onChange={updateField}
                  min={todayString}
                  className="w-full rounded-[14px] border border-[var(--border-chai)] bg-[var(--bg-canvas)] text-[var(--text-primary)] p-3 text-sm outline-none focus:border-[#829477] focus:ring-2 focus:ring-[#829477]/20 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif] mb-2.5">
                  Is this your first pregnancy?
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {['Yes', 'No', 'Prefer not to say'].map((option) => (
                    <label
                      key={option}
                      className={`flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold px-3.5 py-2.5 rounded-[14px] border cursor-pointer transition-all ${
                        form.isFirstPregnancy === option
                          ? 'bg-[#354B3B] border-[#354B3B] text-[#F7F1E6] shadow-xs'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-chai)] text-[var(--text-secondary)] hover:border-[#829477] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="isFirstPregnancy"
                        value={option}
                        checked={form.isFirstPregnancy === option}
                        onChange={updateField}
                        className="sr-only"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif] mb-2">
                  Anything else you&apos;d like us to know? (Optional)
                </label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={updateField}
                  rows="3"
                  maxLength="1000"
                  placeholder="Share anything you'd like to keep in your pregnancy profile..."
                  className="w-full rounded-[14px] border border-[var(--border-chai)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 p-3 text-sm outline-none focus:border-[#829477] focus:ring-2 focus:ring-[#829477]/20 transition-all"
                />
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#C77F62] bg-[#C77F62]/15 border border-[#C77F62]/35 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-[16px] bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-sm py-3.5 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <span>
                    {saving
                      ? 'Saving...'
                      : editMode
                        ? 'Update Pregnancy Profile'
                        : 'Save and continue'}
                  </span>
                  {!saving && <ArrowRight className="w-4 h-4 text-[#E6C879]" />}
                </button>

                {editMode && (
                  <button
                    type="button"
                    onClick={() => navigate('/pregnancy-dashboard')}
                    className="w-full rounded-[16px] border border-[var(--border-chai)] bg-[var(--bg-canvas)] hover:border-[#829477] text-[var(--text-primary)] font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-sm py-3 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <p className="text-[11px] text-[var(--text-secondary)] mt-5 text-center leading-relaxed">
              Due dates and pregnancy weeks are estimates, not medical assessments.
              Confirm pregnancy dating with your healthcare professional.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
