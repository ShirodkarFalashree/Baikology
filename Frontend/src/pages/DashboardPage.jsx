import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation, useParams, Link } from 'react-router-dom';
import {
  Home,
  Calendar,
  Smile,
  LineChart,
  BookOpen,
  Sparkles,
  Settings,
  HelpCircle,
  LogOut,
  Plus,
  ArrowRight,
  Shield,
  Heart,
  Droplet,
  Droplets,
  ChevronRight,
  ChevronLeft,
  Search,
  Bell,
  Check,
  Edit3,
  RefreshCw,
  Loader2,
  CalendarDays,
  Info,
  Sparkle,
  Moon,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  getCurrentUser,
  logMoodCheckIn,
  getMoodInsights,
  updatePeriodStartDate,
  getBaiBondNotifications,
  markAllBaiBondNotificationsRead,
} from '../api/auth';
import { notifyUnseenWebNotifications } from '../utils/webNotifications';
import {
  analyzeCycle,
  generateMonthCalendar,
  formatDate,
  formatShortDate,
} from '../utils/cycleEngine';
import DearDiaryChatbot from '../components/DearDiaryChatbot';
import MainHealthChatbot from '../components/MainHealthChatbot';
import ArticleReaderModal from '../components/ArticleReaderModal';
import BaiBondSettingsPanel from '../components/BaiBondSettingsPanel';
import { WELLNESS_ARTICLES, getTunedArticles } from '../data/wellnessArticles';

// Helper to get local YYYY-MM-DD date string (consistent across all local timezones)
function formatLocalDate(d = new Date()) {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function DashboardPage({ initialTab = 'home' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tab: paramTab } = useParams();
  const { isDark, toggleTheme } = useTheme();

  // Helper to determine active tab from route / URL
  const getTabFromRoute = useCallback(() => {
    const path = location.pathname.toLowerCase();
    if (paramTab) {
      if (paramTab === 'cycle' || paramTab === 'my-cycle') return 'cycle';
      if (paramTab === 'mood' || paramTab === 'mood-check-in') return 'mood';
      if (paramTab === 'learn' || paramTab === 'articles') return 'learn';
      if (paramTab === 'baibond') return 'baibond';
      if (paramTab === 'settings' || paramTab === 'profile') return 'settings';
      return 'home';
    }
    if (path.startsWith('/cycle') || path.startsWith('/my-cycle')) return 'cycle';
    if (path.startsWith('/mood')) return 'mood';
    if (path.startsWith('/learn') || path.startsWith('/insights')) return 'learn';
    if (path.startsWith('/baibond')) return 'baibond';
    if (path.startsWith('/profile') || path.startsWith('/settings')) return 'settings';
    if (path.startsWith('/dashboard') || path.startsWith('/home')) return 'home';
    return initialTab;
  }, [location.pathname, paramTab, initialTab]);

  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState(getTabFromRoute);

  // Sync tab with URL changes
  useEffect(() => {
    const currentRouteTab = getTabFromRoute();
    setActiveTab(currentRouteTab);
  }, [getTabFromRoute]);

  const handleTabChange = (targetTab) => {
    setActiveTab(targetTab);
    if (targetTab === 'home') {
      navigate('/dashboard');
    } else if (targetTab === 'cycle') {
      navigate('/cycle');
    } else if (targetTab === 'mood') {
      navigate('/mood');
    } else if (targetTab === 'learn') {
      navigate('/learn');
    } else if (targetTab === 'baibond') {
      navigate('/baibond');
    } else if (targetTab === 'settings') {
      navigate('/profile');
    }
  };

  // Mood logs state (synced with MongoDB & daily check-in)
  const [moodLogs, setMoodLogs] = useState([]);
  const [moodNote, setMoodNote] = useState('');
  const [quickLogCell, setQuickLogCell] = useState(null);
 const [moodInsights, setMoodInsights] = useState(null);
const [insightsLoading, setInsightsLoading] = useState(false);
const [insightsError, setInsightsError] = useState('');
  // Calendar month state
  const [calendarViewDate, setCalendarViewDate] = useState(new Date());
  const [selectedCalendarCell, setSelectedCalendarCell] = useState(null);

  // Interactive dashboard state
  const [todayMood, setTodayMood] = useState({
    label: 'Calm',
    desc: 'Peaceful & grounded',
    emoji: '😌',
    color: '#DDF3DE',
    textColor: '#2C6336',
  });
  const [previousMood, setPreviousMood] = useState(null);
  const [isMoodPickerOpen, setIsMoodPickerOpen] = useState(false);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [periodStartInput, setPeriodStartInput] = useState('');
  const [isSavingPeriod, setIsSavingPeriod] = useState(false);
  const [periodSaveError, setPeriodSaveError] = useState('');
  const [baibondUnreadCount, setBaibondUnreadCount] = useState(0);
  const [baibondLiveBanner, setBaibondLiveBanner] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [activeArticleModal, setActiveArticleModal] = useState(null);
  const [articleCategoryFilter, setArticleCategoryFilter] = useState('all');
  const [tunedTopics, setTunedTopics] = useState(() => {
    try {
      const cached = localStorage.getItem('baikology_tuned_topics');
      return cached ? JSON.parse(cached) : [];
    } catch (e) {
      return [];
    }
  });
  const [forYouCategory, setForYouCategory] = useState('insights'); // insights | learn | selfcare

  // Fetch verified user from database
  useEffect(() => {
    async function loadDashboardUser() {
      const token = localStorage.getItem('baikology_token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const response = await getCurrentUser(token);
        if (response.success && response.data?.user) {
          const userData = response.data.user;
          if (userData.role === 'partner') {
            navigate('/partner-dashboard', { replace: true });
            return;
          }
          setUser(userData);
          localStorage.setItem('baikology_user', JSON.stringify(userData));

          const userMoods = userData.moodLogs || [];
          setMoodLogs(userMoods);

          if (Array.isArray(userData.tunedTopics) && userData.tunedTopics.length > 0) {
            setTunedTopics(userData.tunedTopics);
            localStorage.setItem('baikology_tuned_topics', JSON.stringify(userData.tunedTopics));
          }

          // Check if today's mood was already checked in
          const todayStr = formatLocalDate(new Date());
          const foundToday = userMoods.find((m) => m.date === todayStr);
          if (foundToday) {
            setTodayMood(foundToday);
            setMoodNote(foundToday.note || '');
          }

          // Check DB: if user has NOT completed the questionnaire, redirect to questionnaire!
          const hasCompleted = Boolean(userData.isOnboardingCompleted);

          if (!hasCompleted) {
            navigate('/onboarding');
            return;
          }
        } else {
          // Token invalid
          localStorage.removeItem('baikology_token');
          localStorage.removeItem('baikology_user');
          navigate('/login');
          return;
        }
      } catch (err) {
        console.error('Failed to load user info:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadDashboardUser();
  }, [navigate]);
  useEffect(() => {
  if (isLoading) return;

  let cancelled = false;

  const loadMoodInsights = async () => {
    const token = localStorage.getItem('baikology_token');

    if (!token) return;

    setInsightsLoading(true);
    setInsightsError('');

    try {
      const response = await getMoodInsights(token);
      console.log('MOOD INSIGHTS RESPONSE:', response);
console.log('MOOD INSIGHTS DATA:', response?.data);

      if (cancelled) return;

      if (response.success && response.data) {
        setMoodInsights(response?.data?.data || response?.data || null);
        //console.log('SAVED INSIGHTS:', response.data);
      } else {
        setInsightsError(
          response.message || 'Unable to load mood insights.'
        );
      }
    } catch (error) {
      if (!cancelled) {
        setInsightsError('Mood insights are temporarily unavailable.');
      }
    } finally {
      if (!cancelled) {
        setInsightsLoading(false);
      }
    }
  };

  loadMoodInsights();

  return () => {
    cancelled = true;
  };
}, [isLoading, moodLogs]);

  // Poll BaiBond notifications for partner connection requests
  useEffect(() => {
    if (isLoading) return;
    const token = localStorage.getItem('baikology_token');
    if (!token) return;

    let cancelled = false;
    const checkGirlNotifications = async () => {
      const res = await getBaiBondNotifications(token);
      if (cancelled || !res.success) return;
      const list = res.data?.notifications || [];
      setBaibondUnreadCount(res.data?.unreadCount || 0);
      const newlyShown = await notifyUnseenWebNotifications(
        list,
        () => handleTabChange('baibond'),
        user?.id
      );
      if (newlyShown.length > 0) {
        setBaibondLiveBanner(newlyShown[0]);
      }
    };

    checkGirlNotifications();
    const intervalId = setInterval(() => {
      checkGirlNotifications();
    }, 10000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [isLoading]);
  const q = user?.questionnaire || {};

  // Comprehensive Cycle Analysis from User Questionnaire Profile (Hooks called unconditionally at top level)
  const cycleAnalysis = useMemo(() => {
    return analyzeCycle(q);
  }, [q]);

  const monthCalendarCells = useMemo(() => {
    return generateMonthCalendar(
      calendarViewDate.getFullYear(),
      calendarViewDate.getMonth(),
      cycleAnalysis,
      moodLogs
    );
  }, [calendarViewDate, cycleAnalysis, moodLogs]);

  const formattedMonthName = calendarViewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    setCalendarViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    setSelectedCalendarCell(null);
  };

  const handleNextMonth = () => {
    setCalendarViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    setSelectedCalendarCell(null);
  };

  const handleSaveMood = async (moodObj, noteText = '', targetDate = null) => {
    const todayLocal = formatLocalDate(new Date());
    const dateKey = targetDate || todayLocal;
    const token = localStorage.getItem('baikology_token');

    const moodEntry = {
      date: dateKey,
      label: moodObj.label,
      emoji: moodObj.emoji,
      color: moodObj.color,
      textColor: moodObj.textColor,
      note: noteText,
    };

    if (!targetDate || targetDate === todayLocal) {
      if (todayMood && todayMood.label !== moodObj.label) {
        setPreviousMood(todayMood);
      }
      setTodayMood(moodEntry);
      setMoodNote(noteText);
    }

    setMoodLogs((prev) => {
      const filtered = prev.filter((m) => m.date !== dateKey);
      return [...filtered, moodEntry];
    });

    setIsMoodPickerOpen(false);
    setQuickLogCell(null);

    if (token) {
      try {
        const res = await logMoodCheckIn(moodEntry, token);
        if (res && res.data?.moodLogs) {
          setMoodLogs(res.data.moodLogs);
        }
      } catch (err) {
        console.error('Failed to sync mood check-in to server:', err);
      }
    }
  };

  const handleOpenPeriodModal = (prefillDate = null) => {
    const defaultDate =
      prefillDate ||
      user?.questionnaire?.lastPeriodDate ||
      formatLocalDate(new Date());
    setPeriodStartInput(defaultDate);
    setPeriodSaveError('');
    setIsPeriodModalOpen(true);
  };

  const handleUpdatePeriodStart = async (dateToSave) => {
    const cleanDate = (dateToSave || periodStartInput || '').trim();
    if (!cleanDate || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      setPeriodSaveError('Please select a valid period start date.');
      return;
    }

    setIsSavingPeriod(true);
    setPeriodSaveError('');
    const token = localStorage.getItem('baikology_token');

    // Optimistically update user questionnaire in state & localStorage so phases shift immediately
    setUser((prev) => {
      if (!prev) return prev;
      const updatedUser = {
        ...prev,
        questionnaire: {
          ...(prev.questionnaire || {}),
          lastPeriodDate: cleanDate,
        },
      };
      localStorage.setItem('baikology_user', JSON.stringify(updatedUser));
      return updatedUser;
    });
    setSelectedCalendarCell(null);

    if (token) {
      try {
        const res = await updatePeriodStartDate(cleanDate, token);
        if (res && !res.success) {
          setPeriodSaveError(res.message || 'Could not save to server.');
          setIsSavingPeriod(false);
          return;
        }
        if (res?.data?.questionnaire) {
          setUser((prev) => {
            if (!prev) return prev;
            const updatedUser = {
              ...prev,
              questionnaire: res.data.questionnaire,
            };
            localStorage.setItem('baikology_user', JSON.stringify(updatedUser));
            return updatedUser;
          });
        }
      } catch (err) {
        console.error('Failed to update period start date:', err);
        setPeriodSaveError('Could not connect to server.');
        setIsSavingPeriod(false);
        return;
      }
    }

    setIsSavingPeriod(false);
    setIsPeriodModalOpen(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('baikology_token');
    localStorage.removeItem('baikology_user');
    navigate('/login');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FFFAF5] flex flex-col items-center justify-center p-4">
        <div className="w-14 h-14 rounded-full bg-[#E9DFFF] flex items-center justify-center animate-spin mb-4">
          <Sparkles className="w-7 h-7 text-[#756291]" />
        </div>
        <p className="text-[#403344] font-medium font-['Nunito',sans-serif] text-base">
          Opening your private dashboard...
        </p>
      </div>
    );
  }

  const userName = user?.name || user?.questionnaire?.preferredName || 'lovely';
  const preferredName = userName;
  const startedMenstruating = q.startedMenstruating || 'Yes';
  const ageFirstPeriod = q.ageFirstPeriod || 'Not specified';
  const lastPeriodDate = q.lastPeriodDate || '';
  const periodDuration = q.periodDuration || '5–6 days';
  const cycleRegularity = q.cycleRegularity || 'Regular (comes around the same time)';
  const flowIntensity = q.flowIntensity || 'Moderate';
  const heaviestDays = q.heaviestDays || 'Day 2';
  const periodSymptoms = Array.isArray(q.periodSymptoms) ? q.periodSymptoms : [];
  const crampIntensity = q.crampIntensity || 'Mild';
  const emotionalChanges = Array.isArray(q.emotionalChanges) ? q.emotionalChanges : [];
  const sleepPattern = q.sleepPattern || '7–8 hours';
  const physicalActivity = q.physicalActivity || 'Moderately active';
  const diagnosedConditions = Array.isArray(q.diagnosedConditions) ? q.diagnosedConditions : [];
  const hormonalMedication = q.hormonalMedication || 'No';
  const goalsBaikologyHelp = Array.isArray(q.goalsBaikologyHelp) ? q.goalsBaikologyHelp : [];
  const remindersPreference = Array.isArray(q.remindersPreference) ? q.remindersPreference : [];

  const calculatedCycleDay = cycleAnalysis.cycleDay;
  const phaseName = cycleAnalysis.phaseName;
  const phaseDesc = cycleAnalysis.phaseHeadline;
  const estimatedDaysToPeriod = cycleAnalysis.daysUntilNextPeriod;

  const moodOptions = [
    { label: 'Happy', desc: 'Sunny & energized', emoji: '😊', color: '#E6C879', textColor: '#493C35' },
    { label: 'Calm', desc: 'Peaceful & grounded', emoji: '😌', color: '#829477', textColor: '#FFFFFF' },
    { label: 'Meh', desc: 'In-between / okay-ish', emoji: '😐', color: '#D7C6AE', textColor: '#493C35' },
    { label: 'Overwhelmed', desc: 'Heavy on my mind', emoji: '🤯', color: '#C77F62', textColor: '#FFFFFF' },
    { label: 'Low', desc: 'Tender & quiet', emoji: '🥺', color: '#B9A8C9', textColor: '#493C35' },
  ];

  const now = new Date();
  const hour = now.getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todayHeadingDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col md:flex-row selection:bg-[#C77F62]/25 transition-colors duration-200">
      {/* ================= SIDEBAR NAVIGATION (Deep Tulsi / Deep Forest) ================= */}
      <aside
        className={`w-full md:w-64 flex flex-col shrink-0 p-5 justify-between border-r transition-colors duration-200 ${
          isDark
            ? 'bg-[#18231D] border-[#455448] text-[#F7F1E6]'
            : 'bg-[#354B3B] border-[#2A3C2F] text-[#F7F1E6]'
        }`}
      >
        <div className="space-y-6">
          {/* Baikology Botanical Logo */}
          <Link to="/" className="flex items-center gap-3 px-1">
            <div className="w-10 h-10 rounded-2xl bg-[#F7F1E6]/12 border border-[#F7F1E6]/20 flex items-center justify-center shadow-xs">
              <span className="text-lg">🌿</span>
            </div>
            <div>
              <span className="font-semibold text-xl tracking-tight text-[#F7F1E6] font-['Fraunces',serif] block">
                Baikology
              </span>
              <span className="text-[10px] text-[#C4CBBE] font-medium block -mt-0.5">
                The Science of being &apos;her&apos;.
              </span>
            </div>
          </Link>

          {/* Navigation Items */}
          <nav className="space-y-1.5 pt-2">
            <button
              onClick={() => handleTabChange('home')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'home'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Home className="w-4 h-4 text-[#E6C879]" />
              <span>Home</span>
            </button>

            <button
              onClick={() => handleTabChange('cycle')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'cycle'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Calendar className="w-4 h-4 text-[#E6C879]" />
              <span>My Cycle</span>
            </button>

            <button
              onClick={() => handleTabChange('mood')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'mood'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Smile className="w-4 h-4 text-[#B9A8C9]" />
              <span>Mood Check-in</span>
            </button>

            <button
              onClick={() => handleTabChange('learn')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'learn'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#829477]" />
              <span>Learn & Articles</span>
            </button>

            <button
              onClick={() => {
                handleTabChange('baibond');
                if (baibondUnreadCount > 0) {
                  const token = localStorage.getItem('baikology_token');
                  if (token) markAllBaiBondNotificationsRead(token);
                  setBaibondUnreadCount(0);
                  setBaibondLiveBanner(null);
                }
              }}
              className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'baibond'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Heart className="w-4 h-4 text-[#D99578]" />
                <span>BaiBond Partner</span>
              </span>
              {baibondUnreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#C77F62] text-white text-[10px] font-extrabold">
                  {baibondUnreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleTabChange('settings')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'settings'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Settings className="w-4 h-4 text-[#C4CBBE]" />
              <span>Profile & Preferences</span>
            </button>
          </nav>
        </div>

        {/* Warm Encouragement + User Card at bottom of sidebar */}
        <div className="pt-6 border-t border-[#F7F1E6]/15 space-y-3">
          <div className="p-3 rounded-2xl bg-[#F7F1E6]/10 border border-[#F7F1E6]/15 text-xs">
            <p className="font-bold text-[#F7F1E6]">You&apos;re doing great, {userName}! ♡</p>
            <p className="text-[11px] text-[#C4CBBE] mt-0.5 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full py-2.5 px-4 rounded-2xl bg-[#F7F1E6]/10 hover:bg-[#C77F62]/30 text-[#F7F1E6] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* ================= MAIN CONTENT VIEWPORT ================= */}
      <main className="flex-1 overflow-y-auto max-h-screen p-4 sm:p-8 space-y-8">
        {baibondLiveBanner && activeTab !== 'baibond' && (
          <div
            onClick={() => {
              handleTabChange('baibond');
              setBaibondLiveBanner(null);
            }}
            className="cursor-pointer p-4 rounded-2xl bg-[#354B3B] text-[#F7F1E6] shadow-md flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-3 duration-200 border border-[#829477]/40"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-5 h-5 text-[#E6C879] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{baibondLiveBanner.title}</div>
                <div className="text-xs text-[#F7F1E6]/85 truncate">{baibondLiveBanner.message}</div>
              </div>
            </div>
            <span className="text-xs font-bold text-[#E6C879] shrink-0">View &rarr;</span>
          </div>
        )}

        {/* Top greeting bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {todayHeadingDate}
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
              {timeGreeting}, {userName}! 🌸
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Let&apos;s take a moment to check in with yourself today.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Dark / Light Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Ghar Cream (Light)' : 'Switch to Forest Night (Dark)'}
              className={`px-3 py-2 rounded-full border text-xs font-bold flex items-center gap-1.5 transition-all ${
                isDark
                  ? 'bg-[#2B3A30] border-[#455448] text-[#E6C879] hover:bg-[#354B3B]'
                  : 'bg-[#354B3B] border-[#354B3B] text-[#F7F1E6] hover:bg-[#293B2E]'
              }`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <button
              onClick={() => navigate('/journey')}
              className="rounded-full border border-[var(--border-chai)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[#829477] transition-colors"
            >
              Change journey
            </button>
            <button
              onClick={() => setIsMoodPickerOpen(true)}
              className="px-4 py-2 rounded-full bg-[#C77F62] hover:bg-[#b56d50] text-white text-xs font-bold shadow-xs hover:shadow transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Log mood</span>
            </button>
          </div>
        </div>

        {/* ================= TAB: HOME (Dashboard Screen 07) ================= */}
        {activeTab === 'home' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Dynamic Cycle Day & Biological Phase Hero Card (Deep Tulsi) */}
            <div
              className={`rounded-[32px] p-6 sm:p-8 shadow-sm relative overflow-hidden flex flex-col justify-between border ${
                isDark
                  ? 'bg-gradient-to-br from-[#2B3A30] via-[#223027] to-[#18231D] border-[#455448] text-[#F7F1E6]'
                  : 'bg-gradient-to-br from-[#354B3B] via-[#2C4032] to-[#233428] border-[#2A3C2F] text-[#F7F1E6]'
              }`}
            >
              <div className="relative z-10 max-w-2xl space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F1E6]/12 border border-[#F7F1E6]/20 text-[11px] font-bold uppercase tracking-wider text-[#E6C879]">
                  <span>Your Body Today</span>
                  <span>•</span>
                  <span className="text-[#F7F1E6]">Day {cycleAnalysis.cycleDay}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#F7F1E6] font-['Fraunces',serif]">
                  {cycleAnalysis.phaseName}
                </h2>
                <p className="text-xs sm:text-sm text-[#C4CBBE] leading-relaxed">
                  {cycleAnalysis.phaseDescription}
                </p>
              </div>

              <div className="relative z-10 pt-5 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => handleTabChange('cycle')}
                  className="px-5 py-2.5 rounded-full bg-[#F7F1E6] hover:bg-[#EFE6D5] text-[#493C35] text-xs font-bold transition-all shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Explore your cycle</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] text-[#F7F1E6] font-semibold bg-[#F7F1E6]/10 px-3.5 py-1.5 rounded-full border border-[#F7F1E6]/15">
                  Next period: {cycleAnalysis.nextPeriodDateFormatted} (~{cycleAnalysis.daysUntilNextPeriod} days)
                </span>
                <span className="text-[11px] text-[#E6C879] font-semibold bg-[#F7F1E6]/10 px-3.5 py-1.5 rounded-full border border-[#F7F1E6]/15">
                  Cycle length: {cycleAnalysis.cycleLength} days
                </span>
              </div>

              {/* Decorative serene botanical illustration */}
              <div className="absolute right-6 bottom-3 text-7xl select-none opacity-85 hidden sm:block pointer-events-none">
                🌿
              </div>
            </div>

            {/* ================= MOOD BOARD & AI CHATBOT (DEAR DIARY) SIDE-BY-SIDE ================= */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: The Mood Board (lg:col-span-5) */}
              <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-[32px] p-6 border border-[var(--border-chai)] shadow-xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#817583] uppercase tracking-wider">
                        Today's Mood Board
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DDF3DE] text-[#2C6336] border border-[#DDF3DE]">
                        Live
                      </span>
                    </div>
                    <button
                      onClick={() => setIsMoodPickerOpen(true)}
                      className="text-xs font-bold text-[#756291] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Change
                    </button>
                  </div>

                  {/* Active Mood Tile */}
                  <div
                    className="p-4 sm:p-5 rounded-2xl flex items-center gap-4 border transition-all shadow-2xs"
                    style={{ backgroundColor: todayMood.color, borderColor: todayMood.textColor + '33' }}
                  >
                    <span className="text-4xl select-none">{todayMood.emoji}</span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-lg" style={{ color: todayMood.textColor }}>
                          {todayMood.label}
                        </h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/70" style={{ color: todayMood.textColor }}>
                          Current
                        </span>
                      </div>
                      <p className="text-xs mt-0.5 opacity-90" style={{ color: todayMood.textColor }}>
                        {todayMood.desc}
                      </p>
                    </div>
                  </div>

                  {/* Mood Shift Banner (Notices when user changes mood e.g. Happy -> Sad or Sad -> Happy) */}
                  {previousMood && previousMood.label !== todayMood.label && (
                    <div className="mt-3 p-3 rounded-2xl bg-gradient-to-r from-[#FFF8EE] to-[#FDF5F7] border border-[#F9DDE5] text-xs space-y-1 animate-in fade-in">
                      <div className="text-[10px] font-bold uppercase text-[#756291] flex items-center gap-1">
                        <span>✨ Mood shift recorded today:</span>
                      </div>
                      <div className="font-semibold text-[#403344] flex items-center gap-2">
                        <span>{previousMood.emoji} {previousMood.label}</span>
                        <span className="text-[#817583]">&rarr;</span>
                        <span className="font-bold text-[#756291]">{todayMood.emoji} {todayMood.label}</span>
                      </div>
                      <p className="text-[11px] text-[#817583]">
                        Your AI Dear Diary companion beside you noticed this change 💜
                      </p>
                    </div>
                  )}

                  {/* 1-Tap Quick Mood Selector */}
                  <div className="mt-4 space-y-2">
                    <span className="text-[11px] font-bold text-[#817583] uppercase tracking-wider block">
                      Quick Check-in (Tap to update)
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {moodOptions.map((opt) => (
                        <button
                          key={opt.label}
                          onClick={() => handleSaveMood(opt)}
                          title={`${opt.label}: ${opt.desc}`}
                          className={`p-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all border cursor-pointer ${
                            todayMood?.label === opt.label
                              ? 'ring-2 ring-[#756291] shadow-xs scale-105 font-bold'
                              : 'hover:scale-105 opacity-80 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: opt.color,
                            borderColor: opt.textColor + '40',
                            color: opt.textColor,
                          }}
                        >
                          <span className="text-xl">{opt.emoji}</span>
                          <span className="text-[10px] truncate max-w-full">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F9DDE5]/40 text-xs text-[#817583] flex items-center justify-between">
                  <span>Synced with AI Diary & Calendar</span>
                  <span className="text-[11px] bg-[#DDF3DE] text-[#2C6336] font-semibold px-2.5 py-0.5 rounded-md border border-[#DDF3DE]">
                    🔒 Saved to database
                  </span>
                </div>
              </div>

              {/* Right: AI Dear Diary Chatbot (lg:col-span-7) */}
              <div className="lg:col-span-7">
                <DearDiaryChatbot
                  userName={userName}
                  todayMood={todayMood}
                  previousMood={previousMood}
                  cycleAnalysis={cycleAnalysis}
                  onOpenMoodPicker={() => setIsMoodPickerOpen(true)}
                />
              </div>
            </div>
            
{/* ================= AI MOOD INSIGHTS (Jamun Lavender Accent) ================= */}
<div className="bg-[var(--bg-card)] rounded-[32px] p-6 sm:p-8 border border-[#B9A8C9]/60 shadow-xs space-y-5 relative overflow-hidden">
  <div className="absolute inset-0 bg-gradient-to-br from-[#B9A8C9]/18 via-transparent to-[#E6C879]/10 pointer-events-none" />

  <div className="flex items-center justify-between flex-wrap gap-2">
    <div>
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-[#756291]" />
        <h3 className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
          Your Mood Insights
        </h3>
      </div>
      <p className="text-xs text-[#817583] mt-1">
        Patterns from your recent mood check-ins and reflections.
      </p>
    </div>

    <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-[#E9DFFF] text-[#756291]">
      AI ANALYSIS · 7 DAYS
    </span>
  </div>

  {insightsLoading && (
    <div className="py-8 text-center text-sm text-[#817583]">
      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
      Analyzing your recent check-ins...
    </div>
  )}

  {!insightsLoading && insightsError && (
    <div className="p-4 rounded-2xl bg-[#FFF8EE] text-sm text-[#817583]">
      {insightsError}
    </div>
  )}

  {!insightsLoading && moodInsights && (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">

        <div className="p-4 rounded-2xl bg-[#F5EFFF]">
          <p className="text-[10px] font-bold text-[#817583] uppercase">
            Most frequent mood
          </p>
          <p className="text-lg font-extrabold text-[#403344] mt-1">
            {moodInsights.mostFrequentMood || 'Not available'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FDF5F7]">
          <p className="text-[10px] font-bold text-[#817583] uppercase">
            Check-ins analyzed
          </p>
          <p className="text-2xl font-extrabold text-[#403344] mt-1">
            {moodInsights.recordsAnalyzed}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFAF5] col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold text-[#817583] uppercase">
            Reflections analyzed
          </p>
          <p className="text-2xl font-extrabold text-[#403344] mt-1">
            {moodInsights.writtenReflectionsAnalyzed}
          </p>
        </div>

      </div>

      {/* Mood distribution */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-[#403344]">
          Mood distribution
        </h4>

        {Object.keys(moodInsights.moodDistribution || {}).length === 0 ? (
          <p className="text-xs text-[#817583]">
            No mood check-ins recorded in the last 7 days.
          </p>
        ) : (
          Object.entries(moodInsights.moodDistribution).map(([mood, count]) => {
            const maxCount = Math.max(
              ...Object.values(moodInsights.moodDistribution),
              1
            );

            return (
              <div key={mood} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#403344]">
                    {mood}
                  </span>
                  <span className="text-[#817583]">{count}</span>
                </div>

                <div className="h-2.5 rounded-full bg-[#F3E8FF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#9B85BD] transition-all"
                    style={{
                      width: `${(count / maxCount) * 100}%`
                    }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sentiment analysis */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF8EE] to-[#FDF5F7] border border-[#F9DDE5] space-y-2">
        <h4 className="text-sm font-bold text-[#403344]">
          Reflection sentiment
        </h4>

        <p className="text-xs text-[#817583] leading-relaxed">
          {moodInsights.sentimentSummary}
        </p>

        {moodInsights.averageTextSentiment !== null && (
          <p className="text-[11px] text-[#756291] font-semibold">
            Average text sentiment: {moodInsights.averageTextSentiment}
          </p>
        )}
      </div>

      {/* Recurring themes */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-[#403344]">
          Recurring themes in your reflections
        </h4>

        {moodInsights.themeAnalysis?.recurringThemes?.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {moodInsights.themeAnalysis.recurringThemes.map((item) => (
              <span
                key={item.theme}
                className="px-3 py-2 rounded-full bg-[#F5EFFF] border border-[#E9DFFF] text-xs font-semibold text-[#756291]"
              >
                {item.theme.replaceAll('_', ' ')} · {item.mentions}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#817583]">
            Not enough recurring themes identified yet. Keep adding reflections.
          </p>
        )}
      </div>

      <p className="text-[10px] text-[#817583] border-t border-[#E9DFFF] pt-3 leading-relaxed">
        {moodInsights.message}
      </p>
    </>
  )}
</div>

            {/* 4 Quick Stat Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E9DFFF] shadow-xs">
                <div className="text-[11px] font-bold text-[#817583] uppercase tracking-wider">
                  Next period
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif] mt-1">
                  ~{cycleAnalysis.daysUntilNextPeriod} days
                </div>
                <div className="text-[11px] text-[#756291] font-medium mt-0.5 truncate">
                  {cycleAnalysis.nextPeriodDateFormatted}
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E9DFFF] shadow-xs">
                <div className="text-[11px] font-bold text-[#817583] uppercase tracking-wider">
                  Cycle rhythm
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif] mt-1">
                  {cycleAnalysis.cycleLength} days
                </div>
                <div className="text-[11px] text-[#756291] font-medium mt-0.5">
                  Bleed: ~{cycleAnalysis.bleedDuration} days
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E9DFFF] shadow-xs">
                <div className="text-[11px] font-bold text-[#817583] uppercase tracking-wider">
                  Symptoms noted
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif] mt-1">
                  {periodSymptoms.length > 0 ? `${periodSymptoms.length} noted` : 'Gentle'}
                </div>
                <div className="text-[11px] text-[#756291] font-medium mt-0.5">
                  Cramps: {crampIntensity}
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E9DFFF] shadow-xs">
                <div className="text-[11px] font-bold text-[#817583] uppercase tracking-wider">
                  Flow pattern
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif] mt-1">
                  {flowIntensity}
                </div>
                <div className="text-[11px] text-[#2C6336] font-medium mt-0.5">
                  Peak on {heaviestDays}
                </div>
              </div>
            </div>

            {/* ================= DASHBOARD MAIN CALENDAR: MOOD TRACKING & CYCLE MILESTONES ================= */}
            <div className="bg-white rounded-[32px] p-6 sm:p-8 border border-[#E9DFFF] shadow-xs space-y-6">
              {/* Header with Month Navigation and Log Mood Button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E9DFFF] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl sm:text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                      Dashboard Calendar 🌸
                    </h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E9DFFF] text-[#756291]">
                      Mood & Cycle
                    </span>
                  </div>
                  <p className="text-xs text-[#817583] mt-0.5">
                    Track everyday moods and important period dates together in your calendar. Saved to your database profile.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Month Navigation */}
                  <div className="flex items-center gap-1.5 bg-[#FFFAF5] px-3 py-1.5 rounded-full border border-[#E9DFFF]">
                    <button
                      onClick={handlePrevMonth}
                      className="p-1 rounded-full hover:bg-[#E9DFFF] text-[#403344] transition-colors"
                      title="Previous month"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-[#403344] min-w-[105px] text-center">
                      {formattedMonthName}
                    </span>
                    <button
                      onClick={handleNextMonth}
                      className="p-1 rounded-full hover:bg-[#E9DFFF] text-[#403344] transition-colors"
                      title="Next month"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setCalendarViewDate(new Date());
                      setSelectedCalendarCell(null);
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#E9DFFF] hover:bg-[#d8c7fd] text-[#756291] text-xs font-bold transition-colors"
                  >
                    Today
                  </button>

                  <button
                    onClick={() => {
                      setQuickLogCell({
                        dateKey: formatLocalDate(new Date()),
                        dayNum: new Date().getDate(),
                      });
                      setIsMoodPickerOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#756291] hover:bg-[#5e4b78] text-white text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Check in mood</span>
                  </button>
                </div>
              </div>

              {/* 1-Tap Quick Mood Check-in Bar */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF8EE] via-[#FDF5F7] to-[#F5EFFF] border border-[#E9DFFF] flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white border border-[#E9DFFF] flex items-center justify-center text-xl shadow-xs shrink-0">
                    {todayMood?.emoji || '😌'}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#403344] flex items-center gap-1.5">
                      <span>Quick Mood Check-in</span>
                      <span className="text-[10px] text-[#756291] bg-white px-2 py-0.5 rounded-md border border-[#E9DFFF]">
                        Today: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#817583]">
                      Tap an emotion below to log it into your database and calendar:
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap justify-center">
                  {moodOptions.map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => handleSaveMood(opt)}
                      title={`${opt.label}: ${opt.desc}`}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all border ${
                        todayMood?.label === opt.label
                          ? 'ring-2 ring-[#756291] shadow-xs scale-105'
                          : 'hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: opt.color,
                        borderColor: opt.textColor + '40',
                        color: opt.textColor,
                      }}
                    >
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 7-Column Calendar Grid with Mood & Cycle Highlights */}
              <div className="space-y-2">
                <div className="grid grid-cols-7 gap-1 text-center">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                    <div key={day} className="text-xs font-bold text-[#817583] py-1 uppercase tracking-wider text-[11px]">
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {monthCalendarCells.map((cell, idx) => {
                    if (cell.isPadding) {
                      return <div key={`pad-dash-${idx}`} className="h-16 sm:h-20 rounded-2xl opacity-0" />;
                    }

                    let cellBg = 'bg-[#FFFAF5] hover:bg-white text-[#403344] border border-[#E9DFFF]/70';
                    let phaseTag = '';
                    let phaseTagColor = '';

                    if (cell.phaseType === 'menstrual') {
                      cellBg = 'bg-[#F9DDE5]/90 hover:bg-[#F9DDE5] text-[#9F1239] border-[#F9DDE5] font-bold';
                      phaseTag = 'Period Bleed';
                      phaseTagColor = 'bg-[#F9DDE5] text-[#9F1239] border border-[#9F1239]/20';
                    } else if (cell.phaseType === 'follicular') {
                      cellBg = 'bg-[#DDF3DE]/80 hover:bg-[#DDF3DE] text-[#2C6336] border-[#DDF3DE] font-medium';
                      phaseTag = 'Follicular';
                      phaseTagColor = 'bg-[#DDF3DE] text-[#2C6336] border border-[#2C6336]/20';
                    } else if (cell.phaseType === 'ovulation-peak') {
                      cellBg = 'bg-[#FFF0B8] hover:bg-[#ffe88a] text-[#826500] border-[#756291] font-extrabold shadow-xs';
                      phaseTag = 'Ovulation Peak';
                      phaseTagColor = 'bg-[#FFF0B8] text-[#826500] border border-[#826500]/30';
                    } else if (cell.phaseType === 'ovulation-window') {
                      cellBg = 'bg-[#FFF8D6]/80 hover:bg-[#FFF0B8] text-[#826500] border-[#FFF0B8]';
                      phaseTag = 'Fertile Window';
                      phaseTagColor = 'bg-[#FFF8D6] text-[#826500] border border-[#826500]/20';
                    } else if (cell.phaseType === 'luteal') {
                      cellBg = 'bg-[#F3E8FF]/80 hover:bg-[#F3E8FF] text-[#6B21A8] border-[#F3E8FF]';
                      phaseTag = 'Luteal Phase';
                      phaseTagColor = 'bg-[#F3E8FF] text-[#6B21A8] border border-[#6B21A8]/20';
                    }

                    return (
                      <div
                        key={`dash-cell-${cell.dayNum}`}
                        onClick={() => {
                          setQuickLogCell(cell);
                          setIsMoodPickerOpen(true);
                        }}
                        className={`h-16 sm:h-20 rounded-2xl p-1.5 flex flex-col justify-between transition-all cursor-pointer group hover:shadow-md ${cellBg} ${
                          cell.isToday ? 'ring-2 ring-[#756291] shadow-xs' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className={`text-xs sm:text-sm ${cell.isToday ? 'font-extrabold underline' : 'font-semibold'}`}>
                            {cell.dayNum}
                          </span>
                          {cell.isToday && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#756291]" title="Today" />
                          )}
                        </div>

                        {/* Middle: Mood Check-in Display */}
                        <div className="flex items-center justify-center my-auto w-full">
                          {cell.mood ? (
                            <div
                              className="flex items-center justify-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full shadow-xs border transition-transform hover:scale-105 max-w-full"
                              style={{
                                backgroundColor: cell.mood.color || '#FFFFFF',
                                borderColor: (cell.mood.textColor || '#756291') + '40',
                              }}
                              title={`Checked in: ${cell.mood.label}${cell.mood.note ? ' - ' + cell.mood.note : ''}`}
                            >
                              <span className="text-base sm:text-lg leading-none">{cell.mood.emoji}</span>
                              <span
                                className="text-[9px] sm:text-[10px] font-extrabold truncate max-w-[50px] sm:max-w-[65px]"
                                style={{ color: cell.mood.textColor || '#403344' }}
                              >
                                {cell.mood.label}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-[#817583]/40 group-hover:text-[#756291] group-hover:scale-110 transition-all font-semibold opacity-0 group-hover:opacity-100">
                              + Mood
                            </span>
                          )}
                        </div>

                        {/* Bottom: Period Phase Label */}
                        <div className="w-full text-center">
                          {phaseTag ? (
                            <span className={`text-[8px] sm:text-[9px] font-bold px-1 py-0.2 rounded-sm block truncate ${phaseTagColor}`}>
                              {phaseTag}
                            </span>
                          ) : (
                            <span className="text-[9px] text-transparent select-none">-</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Legend Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E9DFFF] text-xs text-[#817583]">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#F9DDE5] border border-[#9F1239]/30" />
                    <span>Period bleed</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#FFF0B8] border border-[#826500]/30" />
                    <span>Ovulation / Fertile</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#F3E8FF] border border-[#6B21A8]/30" />
                    <span>Luteal</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#DDF3DE] border border-[#2C6336]/30" />
                    <span>Follicular</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full border-2 border-[#756291]" />
                    <span>Today</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[#756291] font-semibold text-[11px] bg-[#FFFAF5] px-3 py-1 rounded-full border border-[#E9DFFF]">
                  <span>💡 Tap any date to track or update your mood in DB</span>
                </div>
              </div>
            </div>

            {/* "For You Today" Curated Section */}
            <div className="bg-white rounded-[32px] p-6 sm:p-8 border border-[#E9DFFF] shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                    For you today 🌸
                  </h3>
                  <p className="text-xs text-[#817583]">
                    Personalized insights based on your selected interests.
                  </p>
                </div>

                {/* Sub-tabs */}
                <div className="flex items-center gap-1.5 bg-[#FFFAF5] p-1 rounded-full border border-[#E9DFFF]">
                  {['insights', 'learn', 'selfcare'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setForYouCategory(cat)}
                      className={`px-3.5 py-1 rounded-full text-xs font-bold capitalize transition-all ${
                        forYouCategory === cat
                          ? 'bg-white text-[#403344] shadow-xs'
                          : 'text-[#817583] hover:text-[#403344]'
                      }`}
                    >
                      {cat === 'selfcare' ? 'Self-care' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Content based on forYouCategory */}
              {forYouCategory === 'insights' && (
                <div className="p-5 rounded-2xl bg-gradient-to-r from-[#FFF8EE] to-[#FDF5F7] border border-[#F9DDE5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#F9DDE5] flex items-center justify-center text-2xl shrink-0">
                      🫀
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#E9DFFF] text-[#756291]">
                          Cycle Science
                        </span>
                        <span className="text-xs text-[#817583]">4 min read</span>
                      </div>
                      <h4 className="font-extrabold text-base text-[#403344]">
                        Ovulatory Window: what's happening in your body?
                      </h4>
                      <p className="text-xs text-[#817583] mt-0.5 max-w-xl">
                        Hormones aren't unpredictable chaos — they follow a rhythmic biological conversation between brain and ovaries. Here is what's behind the scenes.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleTabChange('learn')}
                    className="px-4 py-2 rounded-full bg-[#756291] hover:bg-[#5e4b78] text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                  >
                    Read now &rarr;
                  </button>
                </div>
              )}

              {forYouCategory === 'learn' && (
                <div className="space-y-3">
                  {tunedTopics.length > 0 && (
                    <div className="flex items-center justify-between text-xs font-semibold text-[#756291] bg-[#FAF5FF] p-2.5 rounded-xl border border-[#E9DFFF]">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Tuned to your questions: <strong>{tunedTopics.join(', ')}</strong></span>
                      </span>
                      <button
                        onClick={() => handleTabChange('learn')}
                        className="text-[11px] font-bold text-[#756291] hover:underline"
                      >
                        View all &rarr;
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {getTunedArticles(tunedTopics).slice(0, 4).map((art) => (
                      <div
                        key={art.id}
                        onClick={() => setActiveArticleModal(art)}
                        className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] hover:border-[#756291] shadow-xs cursor-pointer transition-all hover:bg-white group flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${art.badgeColor}`}>
                              {art.categoryLabel}
                            </span>
                            <span className="text-[10px] text-[#817583] font-medium">{art.readTime}</span>
                          </div>
                          <h5 className="font-bold text-sm text-[#403344] group-hover:text-[#756291] transition-colors line-clamp-2">
                            {art.title}
                          </h5>
                          <p className="text-xs text-[#817583] line-clamp-2 leading-relaxed">
                            {art.summary}
                          </p>
                        </div>
                        <div className="text-xs font-bold text-[#756291] pt-3 flex items-center gap-1">
                          <span>Read guide</span>
                          <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {forYouCategory === 'selfcare' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {cycleAnalysis.symptomsAdvice.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] space-y-1">
                      <div className="text-xl mb-1">{item.icon}</div>
                      <div className="text-xs font-bold text-[#403344]">{item.title}</div>
                      <div className="text-[11px] text-[#817583] leading-relaxed">{item.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Profile Questionnaire Summary Banner */}
            <div className="bg-[#FFFAF5] rounded-2xl p-4 sm:p-5 border border-[#E9DFFF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#756291] bg-[#E9DFFF] px-2.5 py-0.5 rounded-full">
                  Your Cycle Profile
                </span>
                <p className="text-xs sm:text-sm font-semibold text-[#403344]">
                  Cycle rhythm: {cycleRegularity} • Flow: {flowIntensity} • {goalsBaikologyHelp.length > 0 ? `${goalsBaikologyHelp.length} goals selected` : 'Cycle awareness active'}
                </p>
              </div>
              <button
                onClick={() => handleTabChange('settings')}
                className="text-xs font-bold text-[#756291] hover:underline flex items-center gap-1.5 shrink-0 bg-white border border-[#E9DFFF] px-3.5 py-1.5 rounded-full"
              >
                <span>View questionnaire details</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB: BAIBOND PARTNER SETTINGS ================= */}
        {activeTab === 'baibond' && (
          <BaiBondSettingsPanel
            onPendingCountChange={(cnt) => setBaibondUnreadCount(cnt)}
          />
        )}

        {/* ================= TAB: MY CYCLE (Screen 08) ================= */}
        {activeTab === 'cycle' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Main Calendar Card */}
            <div className="bg-white rounded-[32px] p-6 sm:p-8 border border-[#E9DFFF] shadow-xs space-y-6">
              {/* Header with Month Navigation and Log Period */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E9DFFF] pb-4">
                <div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                    My Cycle Calendar 🌸
                  </h3>
                  <p className="text-xs text-[#817583]">
                    Visual tracking mapped to your body's biological rhythms.
                  </p>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  {/* Month Navigation */}
                  <div className="flex items-center gap-1.5 bg-[#FFFAF5] px-3 py-1.5 rounded-full border border-[#E9DFFF]">
                    <button
                      onClick={handlePrevMonth}
                      className="p-1 rounded-full hover:bg-[#E9DFFF] text-[#403344] transition-colors"
                      title="Previous month"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-[#403344] min-w-[110px] text-center">
                      {formattedMonthName}
                    </span>
                    <button
                      onClick={handleNextMonth}
                      className="p-1 rounded-full hover:bg-[#E9DFFF] text-[#403344] transition-colors"
                      title="Next month"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setCalendarViewDate(new Date());
                      setSelectedCalendarCell(null);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#E9DFFF] hover:bg-[#d8c7fd] text-[#756291] text-xs font-bold transition-colors"
                  >
                    Today
                  </button>

                  <button
                    onClick={() => handleOpenPeriodModal()}
                    className="px-3.5 py-1.5 rounded-full bg-[#F9DDE5] hover:bg-[#f4c6d3] text-[#9F1239] text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5 border border-[#9F1239]/20"
                    title="Update your actual period start date to shift cycle predictions"
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>Log Period Start</span>
                  </button>
                </div>
              </div>

              {/* Two Column Layout: Calendar on Left, Phase Detail on Right */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Interactive Calendar Grid (7 Cols) */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Days of week header */}
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                      <div key={day} className="text-xs font-bold text-[#817583] py-1 uppercase tracking-wider text-[11px]">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Monthly Cells */}
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
                    {monthCalendarCells.map((cell, idx) => {
                      if (cell.isPadding) {
                        return <div key={`pad-${idx}`} className="h-12 sm:h-14 rounded-2xl" />;
                      }

                      const isSelected = selectedCalendarCell?.dayNum === cell.dayNum &&
                        selectedCalendarCell?.date?.getMonth() === cell.date?.getMonth();

                      let cellBg = 'bg-[#FFFAF5] hover:bg-white text-[#403344] border border-transparent';
                      let label = '';
                      let labelColor = '';

                      if (cell.phaseType === 'menstrual') {
                        cellBg = 'bg-[#F9DDE5]/80 hover:bg-[#F9DDE5] text-[#9F1239] border-[#F9DDE5] font-bold';
                        label = 'Period';
                        labelColor = 'text-[#9F1239]';
                      } else if (cell.phaseType === 'follicular') {
                        cellBg = 'bg-[#DDF3DE]/70 hover:bg-[#DDF3DE] text-[#2C6336] border-[#DDF3DE] font-medium';
                        label = 'Follicular';
                        labelColor = 'text-[#2C6336]';
                      } else if (cell.phaseType === 'ovulation-peak') {
                        cellBg = 'bg-[#FFF0B8] hover:bg-[#ffe88a] text-[#826500] border-[#756291] font-extrabold shadow-xs';
                        label = 'Ovulation';
                        labelColor = 'text-[#826500] font-bold';
                      } else if (cell.phaseType === 'ovulation-window') {
                        cellBg = 'bg-[#FFF8D6]/80 hover:bg-[#FFF0B8] text-[#826500] border-[#FFF0B8]';
                        label = 'Fertile';
                        labelColor = 'text-[#826500]';
                      } else if (cell.phaseType === 'luteal') {
                        cellBg = 'bg-[#F3E8FF]/70 hover:bg-[#F3E8FF] text-[#6B21A8] border-[#F3E8FF]';
                        label = 'Luteal';
                        labelColor = 'text-[#6B21A8]';
                      }

                      return (
                        <div
                          key={`day-${cell.dayNum}`}
                          onClick={() => setSelectedCalendarCell(cell)}
                          className={`h-12 sm:h-16 rounded-2xl p-1 sm:p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer select-none ${cellBg} ${
                            cell.isToday ? 'ring-2 ring-[#756291] shadow-xs' : ''
                          } ${isSelected ? 'ring-2 ring-[#403344] scale-[1.03]' : ''}`}
                        >
                          <div className="flex items-center justify-between w-full px-1">
                            <span className={`text-xs sm:text-sm ${cell.isToday ? 'font-extrabold underline' : 'font-semibold'}`}>
                              {cell.dayNum}
                            </span>
                            {cell.isToday && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#756291]" title="Today" />
                            )}
                          </div>

                          {label && (
                            <span className={`text-[9px] sm:text-[10px] leading-tight truncate px-1 rounded-sm ${labelColor}`}>
                              {label}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center justify-center gap-4 pt-4 border-t border-[#E9DFFF] text-xs text-[#817583]">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#F9DDE5]" />
                      <span>Period</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#DDF3DE]" />
                      <span>Follicular</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#FFF0B8]" />
                      <span>Ovulation window</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#F3E8FF]" />
                      <span>Luteal</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full border-2 border-[#756291]" />
                      <span>Today</span>
                    </div>
                  </div>
                </div>

                {/* Right: Dynamic Day Details / Milestone Inspection Card */}
                <div className="lg:col-span-5 bg-gradient-to-br from-[#FFFAF5] via-[#FFF9F6] to-[#F8F4FD] rounded-[28px] p-5 sm:p-6 border border-[#E9DFFF] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#756291] bg-white px-3 py-1 rounded-full border border-[#E9DFFF]">
                      {selectedCalendarCell
                        ? `Selected: Day ${selectedCalendarCell.cycleDay || '—'}`
                        : `Current: Day ${cycleAnalysis.cycleDay}`}
                    </span>
                    <span className="text-xs text-[#817583] font-medium">
                      {selectedCalendarCell
                        ? selectedCalendarCell.date?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                        : 'Today'}
                    </span>
                  </div>

                  {/* Phase Title & Details */}
                  <div className="space-y-1.5">
                    <h4 className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                      {selectedCalendarCell?.phaseType === 'menstrual'
                        ? 'Menstrual Phase'
                        : selectedCalendarCell?.phaseType === 'follicular'
                        ? 'Follicular Phase'
                        : selectedCalendarCell?.phaseType?.includes('ovulation')
                        ? 'Ovulatory Window'
                        : selectedCalendarCell?.phaseType === 'luteal'
                        ? 'Luteal Phase'
                        : cycleAnalysis.phaseName}
                    </h4>
                    <p className="text-xs text-[#817583] leading-relaxed">
                      {selectedCalendarCell?.phaseType === 'menstrual'
                        ? 'Baseline estrogen and progesterone. The body gently sheds its lining, directing vitality toward rest and restoration.'
                        : selectedCalendarCell?.phaseType === 'follicular'
                        ? 'Estrogen steadily rises as ovarian follicles mature. Mental clarity, mood stability, and motivation are naturally elevated.'
                        : selectedCalendarCell?.phaseType?.includes('ovulation')
                        ? 'Estrogen peaks with a surge of LH triggering ovulation. High social confidence, verbal fluency, and connection feel fluid.'
                        : selectedCalendarCell?.phaseType === 'luteal'
                        ? 'Progesterone warms the body and calms the nervous system. A slightly higher metabolic rate makes nourishing meals and gentle evenings optimal.'
                        : cycleAnalysis.phaseDescription}
                    </p>
                  </div>

                  {/* You Might Feel Chips */}
                  <div className="space-y-1.5 pt-2 border-t border-[#E9DFFF]/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#403344]">
                      You might feel
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {cycleAnalysis.phase === 'menstrual' ? (
                        <>
                          <span className="px-2.5 py-1 rounded-full bg-[#F9DDE5] text-[#9F1239] text-xs font-medium">Quiet energy</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#F9DDE5] text-[#9F1239] text-xs font-medium">Reflective</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#F9DDE5] text-[#9F1239] text-xs font-medium">Restful</span>
                        </>
                      ) : cycleAnalysis.phase === 'follicular' ? (
                        <>
                          <span className="px-2.5 py-1 rounded-full bg-[#DDF3DE] text-[#2C6336] text-xs font-medium">Clear thinking</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#DDF3DE] text-[#2C6336] text-xs font-medium">Rising stamina</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#DDF3DE] text-[#2C6336] text-xs font-medium">Optimistic</span>
                        </>
                      ) : cycleAnalysis.phase === 'ovulatory' ? (
                        <>
                          <span className="px-2.5 py-1 rounded-full bg-[#FFF0B8] text-[#826500] text-xs font-medium">Sociable</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#FFF0B8] text-[#826500] text-xs font-medium">Peak energy</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#FFF0B8] text-[#826500] text-xs font-medium">Verbal flow</span>
                        </>
                      ) : (
                        <>
                          <span className="px-2.5 py-1 rounded-full bg-[#F3E8FF] text-[#6B21A8] text-xs font-medium">Nourishing</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#F3E8FF] text-[#6B21A8] text-xs font-medium">Intuitive</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#F3E8FF] text-[#6B21A8] text-xs font-medium">Grounded</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Self Care Suggestions */}
                  <div className="space-y-1.5 pt-2 border-t border-[#E9DFFF]/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#403344]">
                      Gentle self-care
                    </div>
                    <ul className="text-xs text-[#817583] space-y-1 leading-relaxed">
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#756291]">✦</span>
                        <span>Lean into activities that nourish your natural tempo today.</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#756291]">✦</span>
                        <span>Stay hydrated with warm or electrolyte-rich water.</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#756291]">✦</span>
                        <span>Be kind to your body — every phase has a purpose.</span>
                      </li>
                    </ul>
                  </div>

                  {/* Cycle Predictions Box */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E9DFFF] text-xs space-y-2">
                    <div className="font-bold text-[#403344] flex items-center justify-between">
                      <span>Predicted Next Period:</span>
                      <span className="text-[#9F1239]">{cycleAnalysis.nextPeriodDateFormatted}</span>
                    </div>
                    <div className="font-bold text-[#403344] flex items-center justify-between">
                      <span>Estimated Ovulation:</span>
                      <span className="text-[#826500]">{cycleAnalysis.ovulationDateFormatted}</span>
                    </div>
                    <div className="text-[#817583] text-[11px] pt-1 border-t border-[#E9DFFF]/50 flex justify-between">
                      <span>Fertile Window:</span>
                      <span>{cycleAnalysis.fertileWindowStartFormatted} – {cycleAnalysis.fertileWindowEndFormatted}</span>
                    </div>
                  </div>

                  {/* Quick Shift Period Start Button */}
                  <button
                    onClick={() => handleOpenPeriodModal(selectedCalendarCell?.dateKey || null)}
                    className="w-full py-2.5 px-4 rounded-2xl bg-[#F9DDE5]/70 hover:bg-[#F9DDE5] text-[#9F1239] text-xs font-bold border border-[#9F1239]/20 transition-colors flex items-center justify-center gap-2"
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>
                      {selectedCalendarCell?.date
                        ? `Mark ${selectedCalendarCell.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} as Period Start`
                        : 'Prediction off? Set actual period start date'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: BAIBOND PARTNER SETTINGS ================= */}
        {activeTab === 'baibond' && (
          <BaiBondSettingsPanel
            onPendingCountChange={(cnt) => setBaibondUnreadCount(cnt)}
          />
        )}

        {/* ================= TAB: MOOD CHECK-IN (Screen 09) ================= */}
        {activeTab === 'mood' && (
          <div className="max-w-xl mx-auto bg-white rounded-[32px] p-6 sm:p-10 border border-[#E9DFFF] shadow-xs space-y-6 animate-in fade-in duration-200">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#756291] bg-[#E9DFFF] px-3 py-1 rounded-full">
                Gentle Mood Check-in
              </span>
              <h3 className="text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                How are you feeling today?
              </h3>
              <p className="text-xs text-[#817583]">
                Saved securely to your database profile and tracked directly on your calendar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {moodOptions.map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => setTodayMood(opt)}
                  className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    todayMood.label === opt.label
                      ? 'border-[#756291] ring-2 ring-[#756291]/30 font-bold scale-[1.01]'
                      : 'border-[#E9DFFF] hover:bg-[#FFFAF5]'
                  }`}
                  style={{ backgroundColor: todayMood.label === opt.label ? opt.color : '#FFFFFF' }}
                >
                  <span className="text-3xl">{opt.emoji}</span>
                  <div>
                    <div className="text-sm font-bold text-[#403344]">{opt.label}</div>
                    <div className="text-xs text-[#817583]">{opt.desc}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#403344] uppercase tracking-wider">
                Optional Private Thought (Saved to your database profile)
              </label>
              <textarea
                rows={3}
                value={moodNote}
                onChange={(e) => setMoodNote(e.target.value)}
                placeholder="A word, a sigh, or whatever is on your mind today..."
                className="w-full px-4 py-3 rounded-2xl border border-[#E9DFFF] bg-[#FFFAF5] text-sm focus:outline-none focus:ring-2 focus:ring-[#756291]"
              />
            </div>

            <button
              onClick={() => {
                handleSaveMood(todayMood, moodNote);
                handleTabChange('home');
              }}
              className="w-full py-3.5 rounded-full bg-[#756291] hover:bg-[#5e4b78] text-white font-bold text-sm shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Save to database & mark on calendar</span>
              <span>💜</span>
            </button>
          </div>
        )}

        {/* ================= TAB: LEARN & ARTICLES ================= */}
        {activeTab === 'learn' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif] flex items-center gap-2">
                  <span>Big questions. Gentle answers.</span>
                  <span>📚</span>
                </h3>
                <p className="text-xs sm:text-sm text-[#817583]">
                  Science-informed, compassionate guides without fear-mongering or judgment.
                </p>
              </div>

              {tunedTopics.length > 0 && (
                <button
                  onClick={() => {
                    setTunedTopics([]);
                    localStorage.removeItem('baikology_tuned_topics');
                  }}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#817583] hover:text-[#403344] bg-white border border-[#E9DFFF] hover:bg-[#FFFAF5] transition-colors w-fit"
                >
                  Clear topic tuning
                </button>
              )}
            </div>

            {/* Tuned Feed Banner */}
            {tunedTopics.length > 0 && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FAF5FF] via-[#FFF5F8] to-[#FFFAF5] border border-[#E9DFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white border border-[#E9DFFF] flex items-center justify-center text-lg shrink-0 shadow-xs">
                    ✨
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[#403344] flex items-center gap-2">
                      <span>Feed Tuned to Your Recent Questions</span>
                      <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-[#E9DFFF] text-[#554070]">
                        Personalized
                      </span>
                    </h4>
                    <p className="text-xs text-[#817583] mt-0.5">
                      Prioritizing articles matching your recent inquiries about{' '}
                      <span className="font-semibold text-[#756291]">
                        {tunedTopics.join(', ')}
                      </span>.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {tunedTopics.map((top) => (
                    <span
                      key={top}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white text-[#756291] border border-[#E9DFFF] shadow-2xs"
                    >
                      #{top}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all', label: 'All Guides' },
                { id: 'pcos_pcod', label: 'PCOS & PCOD' },
                { id: 'pregnancy', label: 'Pregnancy & Testing' },
                { id: 'abortion', label: 'Safe Abortion Care' },
                { id: 'contraception', label: 'Emergency Pills' },
                { id: 'period_health', label: 'Period Pain & Cramps' },
                { id: 'hormonal_health', label: 'Hormones & Skin' },
                { id: 'nutrition', label: 'Nutrition & Seeds' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setArticleCategoryFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    articleCategoryFilter === tab.id
                      ? 'bg-[#756291] text-white shadow-xs'
                      : 'bg-white text-[#817583] border border-[#E9DFFF] hover:bg-[#FFFAF5] hover:text-[#403344]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Articles Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {getTunedArticles(tunedTopics)
                .filter((art) =>
                  articleCategoryFilter === 'all'
                    ? true
                    : art.category === articleCategoryFilter
                )
                .map((art) => (
                  <div
                    key={art.id}
                    onClick={() => setActiveArticleModal(art)}
                    className="bg-white p-5 rounded-[28px] border border-[#E9DFFF] hover:border-[#756291] space-y-3.5 shadow-xs hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${art.badgeColor}`}>
                          {art.categoryLabel}
                        </span>
                        <span className="text-xs text-[#817583] font-medium">{art.readTime}</span>
                      </div>

                      <h4 className="font-extrabold text-base text-[#403344] group-hover:text-[#756291] transition-colors leading-snug">
                        {art.title}
                      </h4>

                      <p className="text-xs text-[#817583] leading-relaxed line-clamp-3">
                        {art.summary}
                      </p>

                      {/* Key takeaway preview */}
                      {art.keyTakeaways && art.keyTakeaways[0] && (
                        <div className="text-[11px] text-[#5C5061] bg-[#FFFAF5] p-2.5 rounded-xl border border-[#EFE7F6] line-clamp-2">
                          💡 <strong>Key note:</strong> {art.keyTakeaways[0]}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#F4EEF8] flex items-center justify-between text-xs font-bold text-[#756291]">
                      <span>Read full guide</span>
                      <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
                    </div>
                  </div>
                ))}
            </div>

            {/* Bottom Support Banner */}
            <div className="p-5 rounded-[28px] bg-gradient-to-r from-[#FAF5FF] via-[#FFF5F8] to-[#FFF8EE] border border-[#E9DFFF] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🌸</span>
                <div>
                  <h4 className="font-bold text-sm text-[#403344]">
                    Have a private question not covered in these guides?
                  </h4>
                  <p className="text-xs text-[#817583]">
                    Click the floating "Ask Baikology" button in the bottom right corner for confidential answers anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: BAIBOND PARTNER SETTINGS ================= */}
        {activeTab === 'baibond' && (
          <BaiBondSettingsPanel
            onPendingCountChange={(cnt) => setBaibondUnreadCount(cnt)}
          />
        )}

        {/* ================= TAB: SETTINGS & QUESTIONNAIRE DETAILS (Screen 13) ================= */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl bg-white rounded-[32px] p-6 sm:p-10 border border-[#E9DFFF] shadow-xs space-y-8 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-[#E9DFFF] pb-4">
              <div>
                <h3 className="text-2xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                  Profile & Preferences
                </h3>
                <p className="text-xs text-[#817583]">
                  All questionnaire answers stored securely in your MongoDB profile.
                </p>
              </div>
              <button
                onClick={() => navigate('/onboarding')}
                className="px-4 py-2 rounded-full bg-[#E9DFFF] hover:bg-[#d8c7fd] text-[#756291] text-xs font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retake questionnaire
              </button>
            </div>

            {/* User Account Info */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#756291]">
                Account Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]">
                  <span className="text-xs text-[#817583] block">Preferred Name</span>
                  <span className="font-bold text-[#403344]">{preferredName}</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]">
                  <span className="text-xs text-[#817583] block">Email Address</span>
                  <span className="font-bold text-[#403344]">{user?.email}</span>
                </div>
              </div>
            </div>

            {/* Questionnaire Stored Data */}
            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#756291]">
                Stored Cycle Questionnaire
              </h4>

              <div className="space-y-3 text-xs">
                {/* 1. Period Details */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1">
                  <span className="font-bold text-[#403344] block">1. Understanding your period</span>
                  <div className="text-[#817583] space-y-0.5">
                    <div>Menstruating: <span className="font-semibold text-[#403344]">{startedMenstruating}</span></div>
                    {ageFirstPeriod && <div>First period age: <span className="font-semibold text-[#403344]">{ageFirstPeriod}</span></div>}
                    {lastPeriodDate && <div>Last period date: <span className="font-semibold text-[#403344]">{lastPeriodDate}</span></div>}
                    <div>Duration: <span className="font-semibold text-[#403344]">{periodDuration}</span></div>
                    <div>Cycle description: <span className="font-semibold text-[#403344]">{cycleRegularity}</span></div>
                  </div>
                </div>

                {/* 2. Flow Details */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1">
                  <span className="font-bold text-[#403344] block">2. Menstrual flow</span>
                  <div className="text-[#817583] space-y-0.5">
                    <div>Typical flow: <span className="font-semibold text-[#403344]">{flowIntensity}</span></div>
                    <div>Heaviest on: <span className="font-semibold text-[#403344]">{heaviestDays}</span></div>
                    {q.spottingBetween && <div>Spotting between periods: <span className="font-semibold text-[#403344]">{q.spottingBetween}</span></div>}
                    {q.bloodClots && <div>Blood clots: <span className="font-semibold text-[#403344]">{q.bloodClots}</span></div>}
                  </div>
                </div>

                {/* 3. Period Symptoms */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1.5">
                  <span className="font-bold text-[#403344] block">3. Symptoms & Cramps</span>
                  <div className="text-[#817583]">
                    <div>Cramp intensity: <span className="font-semibold text-[#403344]">{crampIntensity}</span></div>
                    {q.crampTiming && <div>Cramp timing: <span className="font-semibold text-[#403344]">{q.crampTiming}</span></div>}
                    {q.dailyDisruption && <div>Daily life interference: <span className="font-semibold text-[#403344]">{q.dailyDisruption}</span></div>}
                  </div>
                  {periodSymptoms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {periodSymptoms.map((sym) => (
                        <span key={sym} className="px-2 py-0.5 rounded-md bg-[#F9DDE5] text-[#403344]">
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Mood & Emotions */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1.5">
                  <span className="font-bold text-[#403344] block">4. Mood & Emotional changes</span>
                  <div className="text-[#817583]">
                    <div>Mood shifts around period: <span className="font-semibold text-[#403344]">{q.moodChangesAroundPeriod || 'Not specified'}</span></div>
                    {q.moodChangeTiming && <div>Shift timing: <span className="font-semibold text-[#403344]">{q.moodChangeTiming}</span></div>}
                  </div>
                  {emotionalChanges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {emotionalChanges.map((item) => (
                        <span key={item} className="px-2 py-0.5 rounded-md bg-[#E9DFFF] text-[#403344]">
                          {item}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 5. Lifestyle */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1">
                  <span className="font-bold text-[#403344] block">5. Lifestyle and cycle patterns</span>
                  <div className="text-[#817583] space-y-0.5">
                    <div>Sleep: <span className="font-semibold text-[#403344]">{sleepPattern}</span></div>
                    <div>Activity: <span className="font-semibold text-[#403344]">{physicalActivity}</span></div>
                    {q.appetiteChanges && <div>Appetite: <span className="font-semibold text-[#403344]">{q.appetiteChanges}</span></div>}
                    {q.skinChanges && <div>Skin: <span className="font-semibold text-[#403344]">{q.skinChanges}</span></div>}
                  </div>
                </div>

                {/* 6. Health Background */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1">
                  <span className="font-bold text-[#403344] block">6. Health Background</span>
                  <div className="text-[#817583] space-y-0.5">
                    <div>Hormonal contraception/meds: <span className="font-semibold text-[#403344]">{hormonalMedication}</span></div>
                    <div>Recent 6-month cycle shifts: <span className="font-semibold text-[#403344]">{q.cycleChangedRecently || 'Not sure'}</span></div>
                  </div>
                  {diagnosedConditions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {diagnosedConditions.map((cond) => (
                        <span key={cond} className="px-2 py-0.5 rounded-md bg-[#FFF0B8] text-[#826500] font-medium">
                          {cond}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7. Body Needs & Reminders */}
                <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF]/70 space-y-1.5">
                  <span className="font-bold text-[#403344] block">7. What your body needs</span>
                  {goalsBaikologyHelp.length > 0 && (
                    <div className="space-y-0.5">
                      <div className="text-[#817583]">Focus goals:</div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {goalsBaikologyHelp.map((g) => (
                          <span key={g} className="px-2 py-0.5 rounded-md bg-[#DDF3DE] text-[#2C6336]">
                            {g}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {remindersPreference.length > 0 && (
                    <div className="text-[#817583] pt-1">
                      Reminders: <span className="font-semibold text-[#403344]">{remindersPreference.join(', ')}</span>
                    </div>
                  )}
                  {q.anythingElse && (
                    <div className="text-[#817583] pt-1 italic">
                      "{q.anythingElse}"
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E9DFFF] flex justify-between items-center">
              <span className="text-xs text-[#817583]">
                Member since {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'recently'}
              </span>
              <button
                onClick={handleLogout}
                className="px-4 py-2 rounded-full border border-[#D32F2F]/30 text-[#D32F2F] hover:bg-[#FFF0F0] text-xs font-bold transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB: BAIBOND PARTNER SETTINGS ================= */}
        {activeTab === 'baibond' && (
          <BaiBondSettingsPanel
            onPendingCountChange={(cnt) => setBaibondUnreadCount(cnt)}
          />
        )}
      </main>

      {/* Instant Mood Picker Modal */}
      {isMoodPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#403344]/40 backdrop-blur-xs">
          <div className="bg-white rounded-[32px] p-6 max-w-sm w-full border border-[#E9DFFF] shadow-lg space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="text-center space-y-1">
              <h4 className="text-lg font-bold text-[#403344] font-['Nunito',sans-serif]">
                {quickLogCell?.dateKey
                  ? `How are you feeling on ${quickLogCell.dateKey}?`
                  : 'How are you feeling right now?'}
              </h4>
              <p className="text-xs text-[#817583]">
                Tap an emotion to save to your database and display on your calendar.
              </p>
            </div>

            <div className="space-y-2">
              {moodOptions.map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => {
                    handleSaveMood(opt, '', quickLogCell?.dateKey || null);
                  }}
                  className="w-full p-3 rounded-2xl border border-[#E9DFFF] hover:border-[#756291] text-left flex items-center gap-3 transition-all hover:scale-[1.01]"
                  style={{ backgroundColor: opt.color + '40' }}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <div>
                    <span className="font-bold text-sm block" style={{ color: opt.textColor }}>
                      {opt.label}
                    </span>
                    <span className="text-xs text-[#817583]">{opt.desc}</span>
                  </div>
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setIsMoodPickerOpen(false);
                setQuickLogCell(null);
              }}
              className="w-full py-2.5 rounded-full text-xs font-semibold text-[#817583] hover:bg-[#FFFAF5] transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* Period Start Date Modal */}
      {isPeriodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#403344]/40 backdrop-blur-xs">
          <div className="bg-white rounded-[32px] p-6 sm:p-7 max-w-sm w-full border border-[#E9DFFF] shadow-lg space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="text-center space-y-1.5">
              <div className="w-11 h-11 rounded-2xl bg-[#F9DDE5] text-[#9F1239] flex items-center justify-center mx-auto mb-1">
                <Droplets className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                Log Actual Period Start
              </h4>
              <p className="text-xs text-[#817583] leading-relaxed">
                Predictions aren&apos;t always 100% exact. Enter the actual date your period started and we&apos;ll shift all cycle phases and predictions accordingly.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#403344] block">
                Period Start Date
              </label>
              <input
                type="date"
                value={periodStartInput}
                onChange={(e) => {
                  setPeriodStartInput(e.target.value);
                  setPeriodSaveError('');
                }}
                className="w-full px-4 py-3 rounded-2xl border border-[#E9DFFF] bg-[#FFFAF5] text-sm font-semibold text-[#403344] focus:outline-none focus:ring-2 focus:ring-[#756291]"
              />
              {periodSaveError && (
                <p className="text-xs text-[#9F1239] font-medium">{periodSaveError}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={() => handleUpdatePeriodStart()}
                disabled={isSavingPeriod}
                className="w-full py-3 rounded-full bg-[#756291] hover:bg-[#5e4b78] disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSavingPeriod ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving & Shifting Cycle...</span>
                  </>
                ) : (
                  <span>Save & Shift Cycle Phases 🌸</span>
                )}
              </button>
              <button
                onClick={() => {
                  setIsPeriodModalOpen(false);
                  setPeriodSaveError('');
                }}
                disabled={isSavingPeriod}
                className="w-full py-2.5 rounded-full text-xs font-semibold text-[#817583] hover:bg-[#FFFAF5] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Article Reader Modal */}
      {activeArticleModal && (
        <ArticleReaderModal
          article={activeArticleModal}
          onClose={() => setActiveArticleModal(null)}
          onAskAboutArticle={(prompt) => {
            // Can be picked up by the user in chat
          }}
        />
      )}

      {/* Main Collapsible Health & Wellness Chatbot (Diagonally in the right corner) */}
      <MainHealthChatbot
        userName={preferredName}
        cyclePhase={cycleAnalysis?.phaseName}
        onOpenArticle={(article) => setActiveArticleModal(article)}
        onTopicsUpdated={(topics) => setTunedTopics(topics)}
      />
    </div>
  );
}

