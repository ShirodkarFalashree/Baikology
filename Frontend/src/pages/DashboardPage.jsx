import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation, useParams, Link } from 'react-router-dom';
import { getLifeStageId } from '../utils/lifeStageImage';
import { Menu, X } from "lucide-react";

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
import { getLifeStageImage } from '../utils/lifeStageImage';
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

function getCurrentWeekDays(moodLogs = [], todayMood = null) {
  const now = new Date();
  const todayStr = formatLocalDate(now);
  const dayOfWeek = now.getDay(); // 0 (Sun) - 6 (Sat)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return labels.map((label, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const dateKey = formatLocalDate(d);
    const matchedLog = Array.isArray(moodLogs)
      ? moodLogs.find((m) => m.date === dateKey)
      : null;
    const isToday = dateKey === todayStr;
    return {
      label,
      dayNumber: d.getDate(),
      dateKey,
      isToday,
      emoji: matchedLog?.emoji || (isToday ? todayMood?.emoji : null),
      moodLabel: matchedLog?.label || (isToday ? todayMood?.label : null),
      color: matchedLog?.color || (isToday ? todayMood?.color : null),
    };
  });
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
const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const userLifeStage = getLifeStageId(user?.age);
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
          console.log('Baikology user profile:', userData);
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

// Admins should never be redirected to user onboarding.
if (userData.role !== 'admin' && !hasCompleted) {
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
    localStorage.removeItem('baikology_diary_messages');
    localStorage.removeItem('baikology_health_chat_messages');
    localStorage.removeItem('baikology_tuned_topics');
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
  const lifeStageImage = getLifeStageImage({ age: user?.age });
  const startedMenstruating = q.startedMenstruating || 'Yes';
  const ageFirstPeriod = q.ageFirstPeriod || 'Not specified';
  const lastPeriodDate = q.lastPeriodDate || '';
  const periodDuration = q.periodDuration || '5–6 days';
  const cycleRegularity = q.cycleRegularity || 'Regular (comes around the same time)';
  const flowIntensity = q.flowIntensity || 'Moderate';
  const heaviestDays = q.heaviestDays || 'Day 2';
  const periodSymptoms = Array.isArray(q.periodSymptoms) ? q.periodSymptoms : [];
  const crampIntensity = q.crampIntensity || 'Mild';
  const emotionalChanges =
    Array.isArray(q.moodChanges) && q.moodChanges.length > 0
      ? q.moodChanges
      : Array.isArray(q.emotionalChanges)
        ? q.emotionalChanges
        : [];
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
      
{/* Mobile Header */}
<div className="md:hidden flex items-center justify-between px-4 py-3 bg-[#354B3B] text-[#F7F1E6]">
  <Link to="/" className="flex items-center gap-2">
    <img
      src="/baikology_logo.png"
      alt="Baikology"
      className="w-9 h-9 object-contain"
    />
    <span className="font-semibold text-xl font-['Fraunces',serif]">
      Baikology
    </span>
  </Link>

  <button
    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
    className="p-2 rounded-xl hover:bg-white/10"
    aria-label="Toggle navigation"
    aria-expanded={isSidebarOpen}
  >
    {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
  </button>
</div>

{/* Mobile Overlay */}
{isSidebarOpen && (
  <button
    onClick={() => setIsSidebarOpen(false)}
    aria-label="Close navigation"
    className="fixed inset-0 bg-black/50 z-40 md:hidden"
  />
)}

{/* Sidebar */}
<aside
  className={`
    fixed md:sticky top-0 left-0 z-50
    w-[min(82vw,280px)] md:w-64
    h-dvh md:h-screen
    flex flex-col shrink-0 justify-between
    p-4 sm:p-5
    border-r transition-transform duration-300 ease-in-out
    ${isDark
      ? 'bg-[#18231D] border-[#455448] text-[#F7F1E6]'
      : 'bg-[#354B3B] border-[#2A3C2F] text-[#F7F1E6]'
    }
    ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
    md:translate-x-0
  `}
>
  <div className="space-y-6 overflow-y-auto min-h-0">

    {/* Logo */}
    <Link
      to="/"
      onClick={() => setIsSidebarOpen(false)}
      className="hidden md:flex items-center gap-3 px-1"
    >
      <img
        src="/baikology_logo.png"
        alt="Baikology logo"
        className="w-10 h-10 object-contain shrink-0 rounded-lg"
      />
      <div>
        <span className="font-semibold text-xl tracking-tight text-[#F7F1E6] font-['Fraunces',serif] block">
          Baikology
        </span>
        <span className="text-[10px] text-[#C4CBBE] font-medium block -mt-0.5">
          The Science of being &apos;her&apos;.
        </span>
      </div>
    </Link>

    {/* Navigation */}
    <nav className="space-y-1.5 pt-2">

      <button
        onClick={() => {
          handleTabChange('home');
          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
          activeTab === 'home'
            ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
            : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
        }`}
      >
        <Home className="w-4 h-4 text-[#E6C879] shrink-0" />
        <span>Home</span>
      </button>

      <button
        onClick={() => {
          handleTabChange('cycle');
          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
          activeTab === 'cycle'
            ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
            : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
        }`}
      >
        <Calendar className="w-4 h-4 text-[#E6C879] shrink-0" />
        <span>My Cycle</span>
      </button>

      <button
        onClick={() => {
          handleTabChange('mood');
          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
          activeTab === 'mood'
            ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
            : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
        }`}
      >
        <Smile className="w-4 h-4 text-[#B9A8C9] shrink-0" />
        <span>Mood Check-in</span>
      </button>

      <button
        onClick={() => {
          handleTabChange('learn');
          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
          activeTab === 'learn'
            ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
            : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
        }`}
      >
        <BookOpen className="w-4 h-4 text-[#829477] shrink-0" />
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

          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
          activeTab === 'baibond'
            ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
            : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
        }`}
      >
        <span className="flex items-center gap-3">
          <Heart className="w-4 h-4 text-[#D99578] shrink-0" />
          <span>BaiBond Partner</span>
        </span>

        {baibondUnreadCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-[#C77F62] text-white text-[10px] font-extrabold">
            {baibondUnreadCount}
          </span>
        )}
      </button>

      <button
        onClick={() => {
          handleTabChange('settings');
          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
          activeTab === 'settings'
            ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
            : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
        }`}
      >
        <Settings className="w-4 h-4 text-[#C4CBBE] shrink-0" />
        <span>Profile & Preferences</span>
      </button>

    </nav>
  </div>

  {/* User Profile + Logout */}
  <div className="pt-4 mt-4 border-t border-[#F7F1E6]/15 space-y-3 shrink-0">

    <div className="p-3 rounded-2xl bg-[#F7F1E6]/10 border border-[#F7F1E6]/15 flex items-center gap-3">
      <img
        src={lifeStageImage.src}
        alt={lifeStageImage.alt}
        className="w-10 h-10 rounded-xl object-cover bg-[#F7F1E6]/15 shrink-0"
      />

      <div className="min-w-0">
        <p className="font-bold text-xs text-[#F7F1E6] truncate">
          You're doing great, {userName}! ♡
        </p>
        <p className="text-[11px] text-[#C4CBBE] mt-0.5 truncate">
          {user?.email}
        </p>
      </div>
    </div>

    <button
      onClick={handleLogout}
      className="w-full py-3 px-4 rounded-2xl bg-[#F7F1E6]/10 hover:bg-[#C77F62]/30 text-[#F7F1E6] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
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
              className={`px-3 py-2 rounded-full border text-xs font-bold flex items-center gap-1.5 transition-all ${isDark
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
          </div>
        </div>

        {/* ================= TAB: HOME ================= */}
        {activeTab === 'home' && (() => {
          const weekDays = getCurrentWeekDays(moodLogs, todayMood);
          return (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 1. Top Hero Row: Circular Life-Stage Portrait + Greeting & Phase Callout + Encouraging Quote */}
              <div className="rounded-[28px] bg-[var(--bg-card)]/70 border border-[var(--border-chai)] p-6 sm:p-8 relative overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  {/* Left: Organic Abstract Age-Based Portrait with Phase Pill */}
                  <div className="lg:col-span-4 flex justify-center">
                    <div className="relative w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72 flex items-center justify-center">
                      {/* Soft organic abstract backdrop */}
                      <div
                        className="absolute inset-4 bg-gradient-to-br from-[#B9A8C9]/30 via-[#C77F62]/18 to-[#829477]/22 pointer-events-none"
                        style={{ borderRadius: '62% 38% 54% 46% / 44% 58% 42% 56%' }}
                        aria-hidden="true"
                      />
                      <svg
                        className="absolute -left-2 bottom-6 w-24 h-24 text-[#829477]/45 pointer-events-none"
                        viewBox="0 0 100 100"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M20 82C26 52 46 32 76 22C68 50 48 72 20 82Z"
                          fill="currentColor"
                        />
                      </svg>
                      <img
                        src={lifeStageImage.src}
                        alt={lifeStageImage.alt}
                        className="relative z-10 w-full h-full object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.14)]"
                      />
                      <div className="absolute bottom-2 right-2 z-20 px-3 py-1 rounded-full bg-[var(--bg-card)]/95 border border-[var(--border-chai)] shadow-xs flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-primary)]">
                        <span className="w-2 h-2 rounded-full bg-[#B9A8C9]" />
                        <span className="truncate max-w-[130px]">{cycleAnalysis.phaseName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Center: Greeting, Phase Badge & Warm Phase Callout Card */}
                  <div className="lg:col-span-5 space-y-3 text-center lg:text-left">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                        {timeGreeting}, {userName}! ☀️
                      </h2>
                      <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B9A8C9]/20 border border-[#B9A8C9]/35 text-xs font-semibold text-[var(--text-primary)]">
                        <span>✨ You&apos;re in your</span>
                        <span className="font-bold">{cycleAnalysis.phaseName}</span>
                        <span>· Day {cycleAnalysis.cycleDay}</span>
                      </div>
                    </div>

                    <div className="rounded-[22px] bg-[#C77F62]/10 border border-[#C77F62]/25 p-5 text-left space-y-3">
                      <div>
                        <h3 className="text-base font-bold text-[var(--text-primary)] font-['Fraunces',serif]">
                          You&apos;re in your {cycleAnalysis.phaseName}!
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed mt-1">
                          {cycleAnalysis.phaseDescription}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          onClick={() => handleTabChange('cycle')}
                          className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-semibold transition-all shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Explore Tips</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#E6C879]" />
                        </button>
                        <span className="text-[11px] text-[var(--text-secondary)] font-semibold bg-[var(--bg-card)]/80 px-3 py-1.5 rounded-full border border-[var(--border-chai)]">
                          Next period: {cycleAnalysis.nextPeriodDateFormatted} (~{cycleAnalysis.daysUntilNextPeriod}d)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Warm Quote + Botanical Accent */}
                  <div className="lg:col-span-3 hidden lg:flex flex-col items-end justify-center text-right pr-2 space-y-2">
                    <p className="font-['Fraunces',serif] italic text-xl leading-relaxed text-[var(--text-secondary)]">
                      Soft heart.
                      <br />
                      Strong mind.
                      <br />
                      Healthy you. ♡
                    </p>
                    <span className="text-xs font-semibold text-[#829477] tracking-wide">
                      🌿 {lifeStageImage.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Middle Row: Your Mood Today + Mood Calendar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Left: Your Mood Today (lg:col-span-6) */}
                <div className="lg:col-span-6 bg-[var(--bg-card)] rounded-[26px] p-6 border border-[var(--border-chai)] shadow-xs flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <span className="text-lg select-none">{todayMood.emoji}</span>
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          Your Mood Today
                        </span>
                      </div>
                      <button
                        onClick={() => setIsMoodPickerOpen(true)}
                        className="text-xs font-bold text-[#354B3B] dark:text-[#E6C879] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Change
                      </button>
                    </div>

                    {/* Active Mood Highlight */}
                    <div className="flex items-center justify-between gap-4 py-3">
                      <div>
                        <h3 className="text-3xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                          {todayMood.label}
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                          {todayMood.desc}
                        </p>
                      </div>
                      <div
                        className="w-20 h-20 rounded-full flex items-center justify-center text-4xl shrink-0 border"
                        style={{
                          backgroundColor: todayMood.color,
                          borderColor: todayMood.textColor + '33',
                        }}
                      >
                        {todayMood.emoji}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-chai)]/60 text-xs text-[var(--text-secondary)] flex items-center justify-between">
                    <span>Synced with Dear Diary &amp; Mood Check-in</span>
                    <button
                      onClick={() => handleTabChange('mood')}
                      className="text-xs font-bold text-[#354B3B] dark:text-[#E6C879] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Mood Check-in</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Right: Mood Calendar 7-Day Week Strip (lg:col-span-6) */}
                <div className="lg:col-span-6 bg-[var(--bg-card)] rounded-[26px] p-6 border border-[var(--border-chai)] shadow-xs flex flex-col justify-between space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#829477]" />
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        Mood Calendar
                      </span>
                    </div>
                    <button
                      onClick={() => handleTabChange('mood')}
                      className="text-xs font-bold text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] flex items-center gap-1 cursor-pointer"
                    >
                      <span>View All</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-center py-2">
                    {weekDays.map((day) => (
                      <div
                        key={day.dateKey}
                        className="flex flex-col items-center gap-2.5"
                      >
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {day.label}
                        </span>
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${day.isToday
                              ? 'bg-[#354B3B] text-[#F7F1E6] shadow-xs'
                              : 'text-[var(--text-primary)]'
                            }`}
                        >
                          {day.dayNumber}
                        </div>
                        <div
                          title={day.moodLabel ? `${day.label}: ${day.moodLabel}` : 'No mood logged'}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-base border border-[var(--border-chai)]/60"
                          style={{
                            backgroundColor: day.color || 'transparent',
                          }}
                        >
                          {day.emoji || <span className="w-1.5 h-1.5 rounded-full bg-[var(--border-chai)]" />}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-chai)]/60 text-xs text-[var(--text-secondary)] flex items-center justify-between">
                    <span>This week&apos;s emotional rhythm</span>
                    <span className="text-[11px] bg-[#829477]/15 text-[var(--text-primary)] font-semibold px-2.5 py-0.5 rounded-md border border-[#829477]/30">
                      🔒 Saved privately
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Bottom Row: Explore Baikology (3 Cards) + Your Well-Being Matters Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center gap-4">
                    <h3 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] shrink-0">
                      Explore Baikology
                    </h3>
                    <div className="h-px bg-[var(--border-chai)] flex-1" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                      onClick={() => handleTabChange('cycle')}
                      className="text-left bg-[var(--bg-card)] rounded-[22px] p-5 border border-[var(--border-chai)] hover:border-[#C77F62] transition-all group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#C77F62]/15 border border-[#C77F62]/30 flex items-center justify-center">
                          <Droplet className="w-5 h-5 text-[#C77F62]" />
                        </div>
                        <div>
                          <h4 className="font-bold text-base text-[var(--text-primary)]">BaiBody</h4>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            Cycle tracking &amp; physical wellness
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] group-hover:text-[#C77F62]">
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </button>

                    <button
                      onClick={() => handleTabChange('mood')}
                      className="text-left bg-[var(--bg-card)] rounded-[22px] p-5 border border-[var(--border-chai)] hover:border-[#B9A8C9] transition-all group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#B9A8C9]/20 border border-[#B9A8C9]/40 flex items-center justify-center">
                          <Heart className="w-5 h-5 text-[#B9A8C9]" />
                        </div>
                        <div>
                          <h4 className="font-bold text-base text-[var(--text-primary)]">BaiMind</h4>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            Mood tracking &amp; emotional wellness
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] group-hover:text-[#829477]">
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </button>

                    <button
                      onClick={() => handleTabChange('mood')}
                      className="text-left bg-[var(--bg-card)] rounded-[22px] p-5 border border-[var(--border-chai)] hover:border-[#829477] transition-all group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#E6C879]/20 border border-[#E6C879]/40 flex items-center justify-center">
                          <BookOpen className="w-5 h-5 text-[#C77F62]" />
                        </div>
                        <div>
                          <h4 className="font-bold text-base text-[var(--text-primary)]">Dear Diary</h4>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            A private space to express yourself
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] group-hover:text-[#829477]">
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Right: Deep Tulsi Well-Being Card */}
                <div className="lg:col-span-4 rounded-[24px] p-6 bg-[#354B3B] text-[#F7F1E6] border border-[#2A3C2F] flex flex-col justify-between gap-5 relative overflow-hidden">
                  <div className="space-y-2 relative z-10">
                    <h3 className="text-2xl font-semibold font-['Fraunces',serif] leading-snug">
                      Your well-being
                      <br />
                      matters.
                    </h3>
                    <p className="text-xs sm:text-sm text-[#C4CBBE]">
                      Take a deep breath. You&apos;ve got this. ♡
                    </p>
                  </div>
                  <button
                    onClick={() => handleTabChange('learn')}
                    className="relative z-10 self-start px-4 py-2.5 rounded-full bg-[#F7F1E6] hover:bg-[#EFE6D5] text-[#493C35] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Explore Resources</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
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

            </div>
          );
        })()}

        {/* ================= TAB: MY CYCLE (Screen 08) ================= */}
        {activeTab === 'cycle' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Main Calendar Card */}
            <div className="bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] soft-shadow-lg space-y-6">
              {/* Header with Month Navigation and Log Period */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-chai)]/70 pb-5">
                <div>
                  <h3 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                    My Cycle Calendar
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                    Visual tracking mapped to your body&apos;s biological rhythms.
                  </p>
                </div>

                <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                  {/* Month Navigation */}
                  <div className="flex items-center gap-1.5 bg-[var(--bg-canvas)] px-3 py-1.5 rounded-full border border-[var(--border-chai)]">
                    <button
                      onClick={handlePrevMonth}
                      className="p-1 rounded-full hover:bg-[var(--border-chai)]/30 text-[var(--text-primary)] transition-colors cursor-pointer"
                      title="Previous month"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-[var(--text-primary)] min-w-[110px] text-center font-['Plus_Jakarta_Sans',sans-serif]">
                      {formattedMonthName}
                    </span>
                    <button
                      onClick={handleNextMonth}
                      className="p-1 rounded-full hover:bg-[var(--border-chai)]/30 text-[var(--text-primary)] transition-colors cursor-pointer"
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
                    className="px-3.5 py-2 rounded-full bg-[var(--bg-canvas)] hover:border-[#829477] text-[var(--text-primary)] border border-[var(--border-chai)] text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] transition-colors cursor-pointer"
                  >
                    Today
                  </button>

                  <button
                    onClick={() => handleOpenPeriodModal()}
                    className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                    title="Update your actual period start date to shift cycle predictions"
                  >
                    <Droplets className="w-3.5 h-3.5 text-[#E6C879]" />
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
                      <div key={day} className="font-bold text-[var(--text-secondary)] py-1 uppercase tracking-wider text-[11px] font-['Plus_Jakarta_Sans',sans-serif]">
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

                      let cellBg = 'bg-[var(--bg-canvas)] hover:border-[#829477] text-[var(--text-primary)] border border-[var(--border-chai)]/40';
                      let label = '';
                      let labelColor = '';

                      if (cell.phaseType === 'menstrual') {
                        cellBg = 'bg-[#C77F62]/25 hover:bg-[#C77F62]/35 text-[var(--text-primary)] border border-[#C77F62]/45 font-bold';
                        label = 'Period';
                        labelColor = 'text-[var(--text-primary)] font-semibold';
                      } else if (cell.phaseType === 'follicular') {
                        cellBg = 'bg-[#829477]/25 hover:bg-[#829477]/35 text-[var(--text-primary)] border border-[#829477]/45 font-semibold';
                        label = 'Follicular';
                        labelColor = 'text-[var(--text-primary)] font-semibold';
                      } else if (cell.phaseType === 'ovulation-peak') {
                        cellBg = 'bg-[#E6C879]/45 hover:bg-[#E6C879]/55 text-[var(--text-primary)] border border-[#D4A838] font-extrabold shadow-xs';
                        label = 'Ovulation';
                        labelColor = 'text-[var(--text-primary)] font-bold';
                      } else if (cell.phaseType === 'ovulation-window') {
                        cellBg = 'bg-[#E6C879]/25 hover:bg-[#E6C879]/35 text-[var(--text-primary)] border border-[#E6C879]/55 font-semibold';
                        label = 'Fertile';
                        labelColor = 'text-[var(--text-primary)] font-semibold';
                      } else if (cell.phaseType === 'luteal') {
                        cellBg = 'bg-[#B9A8C9]/30 hover:bg-[#B9A8C9]/40 text-[var(--text-primary)] border border-[#B9A8C9]/55 font-semibold';
                        label = 'Luteal';
                        labelColor = 'text-[var(--text-primary)] font-semibold';
                      }

                      return (
                        <div
                          key={`day-${cell.dayNum}`}
                          onClick={() => setSelectedCalendarCell(cell)}
                          className={`h-12 sm:h-16 rounded-2xl p-1 sm:p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer select-none ${cellBg} ${cell.isToday ? 'ring-2 ring-[#354B3B] shadow-xs' : ''
                            } ${isSelected ? 'ring-2 ring-[#C77F62] scale-[1.03]' : ''}`}
                        >
                          <div className="flex items-center justify-between w-full px-1">
                            <span className={`text-xs sm:text-sm ${cell.isToday ? 'font-extrabold underline' : 'font-bold'}`}>
                              {cell.dayNum}
                            </span>
                            {cell.isToday && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#354B3B]" title="Today" />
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
                  <div className="flex flex-wrap items-center justify-center gap-4 pt-4 border-t border-[var(--border-chai)]/70 text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#C77F62]/70" />
                      <span>Period</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#829477]/70" />
                      <span>Follicular</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#E6C879]" />
                      <span>Ovulation window</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-[#B9A8C9]" />
                      <span>Luteal</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full border-2 border-[#354B3B] dark:border-[#E6C879]" />
                      <span>Today</span>
                    </div>
                  </div>
                </div>

                {/* Right: Dynamic Day Details / Milestone Inspection Card */}
                <div className="lg:col-span-5 bg-[var(--bg-canvas)] rounded-[24px] p-5 sm:p-6 border border-[var(--border-chai)] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] bg-[#829477]/15 px-3 py-1 rounded-full border border-[#829477]/30 font-['Plus_Jakarta_Sans',sans-serif]">
                      {selectedCalendarCell
                        ? `Selected: Day ${selectedCalendarCell.cycleDay || '—'}`
                        : `Current: Day ${cycleAnalysis.cycleDay}`}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)] font-medium">
                      {selectedCalendarCell
                        ? selectedCalendarCell.date?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                        : 'Today'}
                    </span>
                  </div>

                  {/* Phase Title & Details */}
                  <div className="space-y-1.5">
                    <h4 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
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
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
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
                  <div className="space-y-2 pt-3 border-t border-[var(--border-chai)]/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif]">
                      You might feel
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {cycleAnalysis.phase === 'menstrual' ? (
                        <>
                          <span className="px-3 py-1 rounded-full bg-[#C77F62]/25 border border-[#C77F62]/45 text-[var(--text-primary)] text-xs font-semibold">Quiet energy</span>
                          <span className="px-3 py-1 rounded-full bg-[#C77F62]/25 border border-[#C77F62]/45 text-[var(--text-primary)] text-xs font-semibold">Reflective</span>
                          <span className="px-3 py-1 rounded-full bg-[#C77F62]/25 border border-[#C77F62]/45 text-[var(--text-primary)] text-xs font-semibold">Restful</span>
                        </>
                      ) : cycleAnalysis.phase === 'follicular' ? (
                        <>
                          <span className="px-3 py-1 rounded-full bg-[#829477]/25 border border-[#829477]/45 text-[var(--text-primary)] text-xs font-semibold">Clear thinking</span>
                          <span className="px-3 py-1 rounded-full bg-[#829477]/25 border border-[#829477]/45 text-[var(--text-primary)] text-xs font-semibold">Rising stamina</span>
                          <span className="px-3 py-1 rounded-full bg-[#829477]/25 border border-[#829477]/45 text-[var(--text-primary)] text-xs font-semibold">Optimistic</span>
                        </>
                      ) : cycleAnalysis.phase === 'ovulatory' ? (
                        <>
                          <span className="px-3 py-1 rounded-full bg-[#E6C879]/35 border border-[#E6C879]/60 text-[var(--text-primary)] text-xs font-semibold">Sociable</span>
                          <span className="px-3 py-1 rounded-full bg-[#E6C879]/35 border border-[#E6C879]/60 text-[var(--text-primary)] text-xs font-semibold">Peak energy</span>
                          <span className="px-3 py-1 rounded-full bg-[#E6C879]/35 border border-[#E6C879]/60 text-[var(--text-primary)] text-xs font-semibold">Verbal flow</span>
                        </>
                      ) : (
                        <>
                          <span className="px-3 py-1 rounded-full bg-[#B9A8C9]/30 border border-[#B9A8C9]/55 text-[var(--text-primary)] text-xs font-semibold">Nourishing</span>
                          <span className="px-3 py-1 rounded-full bg-[#B9A8C9]/30 border border-[#B9A8C9]/55 text-[var(--text-primary)] text-xs font-semibold">Intuitive</span>
                          <span className="px-3 py-1 rounded-full bg-[#B9A8C9]/30 border border-[#B9A8C9]/55 text-[var(--text-primary)] text-xs font-semibold">Grounded</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Self Care Suggestions */}
                  <div className="space-y-1.5 pt-3 border-t border-[var(--border-chai)]/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif]">
                      Gentle self-care
                    </div>
                    <ul className="text-xs text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#829477]">✦</span>
                        <span>Lean into activities that nourish your natural tempo today.</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#829477]">✦</span>
                        <span>Stay hydrated with warm or electrolyte-rich water.</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#829477]">✦</span>
                        <span>Be kind to your body — every phase has a purpose.</span>
                      </li>
                    </ul>
                  </div>

                  {/* Cycle Predictions Box */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-chai)] text-xs space-y-2">
                    <div className="font-bold text-[var(--text-primary)] flex items-center justify-between">
                      <span>Predicted Next Period:</span>
                      <span className="text-[#C77F62]">{cycleAnalysis.nextPeriodDateFormatted}</span>
                    </div>
                    <div className="font-bold text-[var(--text-primary)] flex items-center justify-between">
                      <span>Estimated Ovulation:</span>
                      <span className="text-[#B88B1E] dark:text-[#E6C879]">{cycleAnalysis.ovulationDateFormatted}</span>
                    </div>
                    <div className="text-[var(--text-secondary)] text-[11px] pt-1.5 border-t border-[var(--border-chai)]/60 flex justify-between">
                      <span>Fertile Window:</span>
                      <span>{cycleAnalysis.fertileWindowStartFormatted} – {cycleAnalysis.fertileWindowEndFormatted}</span>
                    </div>
                  </div>

                  {/* Quick Shift Period Start Button */}
                  <button
                    onClick={() => handleOpenPeriodModal(selectedCalendarCell?.dateKey || null)}
                    className="w-full py-2.5 px-4 rounded-2xl bg-[#C77F62]/20 hover:bg-[#C77F62]/30 text-[var(--text-primary)] text-xs font-bold border border-[#C77F62]/45 transition-colors flex items-center justify-center gap-2 cursor-pointer"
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

        {/* ================= TAB: MOOD CHECK-IN (Screen 09) ================= */}
        {activeTab === 'mood' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left: Mood Check-in Form */}
              <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs space-y-5 flex flex-col justify-between">
                <div className="space-y-5">
                  <div className="space-y-1">

                    <h3 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] pt-1">
                      How are you feeling today?
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Saved privately to your space and tracked on your calendar.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {moodOptions.map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => setTodayMood(opt)}
                        className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${todayMood.label === opt.label
                            ? 'border-[#354B3B] ring-2 ring-[#354B3B]/30 font-bold scale-[1.01]'
                            : 'border-[var(--border-chai)] hover:border-[#829477]'
                          }`}
                        style={{
                          backgroundColor:
                            todayMood.label === opt.label ? opt.color : 'var(--bg-canvas)',
                        }}
                      >
                        <span className="text-2xl">{opt.emoji}</span>
                        <div className="min-w-0">
                          <div
                            className="text-sm font-bold truncate"
                            style={{
                              color:
                                todayMood.label === opt.label
                                  ? opt.textColor
                                  : 'var(--text-primary)',
                            }}
                          >
                            {opt.label}
                          </div>
                          <div
                            className="text-[11px] truncate"
                            style={{
                              color:
                                todayMood.label === opt.label
                                  ? opt.textColor
                                  : 'var(--text-secondary)',
                            }}
                          >
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider block">
                      what's the tea ?
                    </label>
                    <textarea
                      rows={3}
                      value={moodNote}
                      onChange={(e) => setMoodNote(e.target.value)}
                      placeholder="A word, a sigh, or whatever is on your mind today..."
                      className="w-full px-4 py-3 rounded-2xl border border-[var(--border-chai)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[#829477]"
                    />
                  </div>
                </div>

                <button
                  onClick={() => {
                    handleSaveMood(todayMood, moodNote);
                  }}
                  className="w-full py-3.5 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] font-bold text-sm shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Save</span>
                </button>
              </div>

              {/* Right: AI Dear Diary Companion */}
              <div className="lg:col-span-7">
                <DearDiaryChatbot
                  userId={user?.id || user?._id || user?.email}
                  userName={userName}
                  todayMood={todayMood}
                  previousMood={previousMood}
                  cycleAnalysis={cycleAnalysis}
                  onOpenMoodPicker={() => setIsMoodPickerOpen(true)}
                />
              </div>
            </div>

            {/* AI Mood Insights (Moved here from Home) */}
            <div className="bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs space-y-5 relative overflow-hidden">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#B9A8C9]" />
                    <h3 className="text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                      Your Mood Insights
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Patterns from your recent mood check-ins and reflections.
                  </p>
                </div>


              </div>

              {insightsLoading && (
                <div className="py-8 text-center text-sm text-[var(--text-secondary)]">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                  Analyzing your recent check-ins...
                </div>
              )}

              {!insightsLoading && insightsError && (
                <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] text-sm text-[var(--text-secondary)]">
                  {insightsError}
                </div>
              )}

              {!insightsLoading && moodInsights && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">
                        Most frequent mood
                      </p>
                      <p className="text-lg font-extrabold text-[var(--text-primary)] mt-1">
                        {moodInsights.mostFrequentMood || 'Not available'}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">
                        Check-ins analyzed
                      </p>
                      <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
                        {moodInsights.recordsAnalyzed}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">
                        Reflections analyzed
                      </p>
                      <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
                        {moodInsights.writtenReflectionsAnalyzed}
                      </p>
                    </div>
                  </div>

                  {/* Mood distribution */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      Mood distribution
                    </h4>

                    {Object.keys(moodInsights.moodDistribution || {}).length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">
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
                              <span className="font-semibold text-[var(--text-primary)]">
                                {mood}
                              </span>
                              <span className="text-[var(--text-secondary)]">{count}</span>
                            </div>

                            <div className="h-2.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#829477] transition-all"
                                style={{
                                  width: `${(count / maxCount) * 100}%`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Sentiment analysis */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] space-y-2">
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      Reflection sentiment
                    </h4>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {moodInsights.sentimentSummary}
                    </p>

                    {moodInsights.averageTextSentiment !== null && (
                      <p className="text-[11px] text-[#829477] font-semibold">
                        Average text sentiment: {moodInsights.averageTextSentiment}
                      </p>
                    )}
                  </div>

                  {/* Recurring themes */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      Recurring themes in your reflections
                    </h4>

                    {moodInsights.themeAnalysis?.recurringThemes?.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {moodInsights.themeAnalysis.recurringThemes.map((item) => (
                          <span
                            key={item.theme}
                            className="px-3 py-2 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-chai)] text-xs font-semibold text-[var(--text-primary)]"
                          >
                            {item.theme.replaceAll('_', ' ')} · {item.mentions}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Not enough recurring themes identified yet. Keep adding reflections.
                      </p>
                    )}
                  </div>

                  <p className="text-[10px] text-[var(--text-secondary)] border-t border-[var(--border-chai)] pt-3 leading-relaxed">
                    {moodInsights.message}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB: LEARN & ARTICLES ================= */}
        {activeTab === 'learn' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                  Big questions. Gentle answers.
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                  Science-informed, compassionate guides without fear-mongering or judgment.
                </p>
              </div>

              {tunedTopics.length > 0 && (
                <button
                  onClick={() => {
                    setTunedTopics([]);
                    localStorage.removeItem('baikology_tuned_topics');
                  }}
                  className="px-3.5 py-2 rounded-full text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-card)] border border-[var(--border-chai)] hover:border-[#829477] transition-colors w-fit cursor-pointer"
                >
                  Clear topic tuning
                </button>
              )}
            </div>

            {/* Tuned Feed Banner */}
            {tunedTopics.length > 0 && (
              <div className="p-4 sm:p-5 rounded-[22px] bg-[var(--bg-card)] border border-[#829477]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#829477]/15 border border-[#829477]/30 flex items-center justify-center text-base shrink-0">
                    ✨
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <span>Feed Tuned to Your Recent Questions</span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#829477]/20 text-[var(--text-primary)] border border-[#829477]/35">
                        Personalized
                      </span>
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Prioritizing articles matching your recent inquiries about{' '}
                      <span className="font-semibold text-[var(--text-primary)]">
                        {tunedTopics.join(', ')}
                      </span>.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {tunedTopics.map((top) => (
                    <span
                      key={top}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-chai)]"
                    >
                      #{top}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {/* AI CHAT + CURATED ARTICLES WORKSPACE */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">

              {/* LEFT: Embedded AI Health Chat */}
              <div className="min-w-0">
                <MainHealthChatbot
                  userName={preferredName}
                  cyclePhase={cycleAnalysis?.phaseName}
                  lifeStage={user?.lifeStage}
                  embedded={true}
                  onOpenArticle={(article) => setActiveArticleModal(article)}
                  onTopicsUpdated={(topics) => setTunedTopics(topics)}

                />
              </div>

              {/* RIGHT: Curated Article Library */}
              <div className="min-w-0 space-y-5">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                    Explore curated health guides
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Browse reliable educational resources selected for your wellness journey.
                  </p>
                </div>
                {/* Category Filter Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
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
                      className={`px-4 py-2 rounded-full text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] whitespace-nowrap transition-all cursor-pointer ${articleCategoryFilter === tab.id
                          ? 'bg-[#354B3B] text-[#F7F1E6] shadow-xs'
                          : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-chai)] hover:border-[#829477] hover:text-[var(--text-primary)]'
                        }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Articles Grid */}
               
{/* Articles Grid - Internal Scroll */}
<div className="max-h-[420px] overflow-y-auto pr-2 pb-2
  scrollbar-thin scrollbar-thumb-[#829477]/50
  scrollbar-track-transparent">

  <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-2 gap-5">
    {getTunedArticles(tunedTopics)
      .filter((art) => {
        const matchesLifeStage =
          !userLifeStage ||
          !art.lifeStages ||
          art.lifeStages.includes(userLifeStage);

        const matchesCategory =
          articleCategoryFilter === 'all' ||
          art.category === articleCategoryFilter;

        return matchesLifeStage && matchesCategory;
      })
      .map((art) => (
        <div
          key={art.id}
          onClick={() => setActiveArticleModal(art)}
          className="bg-[var(--bg-card)] p-5 sm:p-6 rounded-[24px] border border-[var(--border-chai)] hover:border-[#829477] space-y-3.5 shadow-xs hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[10px] font-bold uppercase tracking-wider p-2.5 rounded-full ${art.badgeColor}`}>
                {art.categoryLabel}
              </span>
              <span className="text-xs text-[var(--text-secondary)] font-medium">
                {art.readTime}
              </span>
            </div>

            <h4 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif] group-hover:text-[#829477] transition-colors leading-snug">
              {art.title}
            </h4>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              {art.summary}
            </p>

           
{art.keyTakeaways && art.keyTakeaways[0] && (
  <div className="relative bg-[var(--bg-canvas)] 
    border border-[var(--border-chai)]/80
    rounded-2xl p-3.5
    shadow-[0_2px_8px_rgba(80,65,45,0.04)]
    transition-all duration-300">

    <div className="flex items-center gap-2 mb-2">
      <span className="w-6 h-6 rounded-full bg-[var(--bg-card)] 
        border border-[var(--border-chai)] 
        flex items-center justify-center text-xs shrink-0">
        💡
      </span>

      <span className="text-[10px] font-bold uppercase tracking-wider 
        text-[var(--text-secondary)]">
        Key takeaway
      </span>
    </div>

    <p className="text-[11px] leading-relaxed 
      text-[var(--text-primary)] line-clamp-3">
      {art.keyTakeaways[0]}
    </p>
  </div>
)}

          </div>

          <div className="pt-2.5 border-t border-[var(--border-chai)]/60 flex items-center justify-between text-xs font-bold text-[#829477]">
            <span>Read full guide</span>
            <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
          </div>
        </div>
      ))}
  </div>
</div>

              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: SETTINGS & QUESTIONNAIRE DETAILS (Screen 13) ================= */}
        {activeTab === 'settings' && (
          <div className="w-full space-y-6 animate-in fade-in duration-200">
            {/* Top Header Card */}
            <div className="bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] soft-shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                  Profile &amp; Preferences
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                  All your cycle preferences stored privately in your space.
                </p>
              </div>
              <button
                onClick={() => navigate('/onboarding')}
                className="px-4 py-2.5 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] transition-colors inline-flex items-center gap-1.5 w-fit cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#E6C879]" />
                <span>Retake questionnaire</span>
              </button>
            </div>

            {/* Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
              {/* Bento Card: Account Information */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                      Account Information
                    </h4>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#829477]/15 text-[var(--text-primary)] border border-[#829477]/30">
                      Active
                    </span>
                  </div>
                  <div className="space-y-2.5 text-sm">
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                      <span className="text-[11px] text-[var(--text-secondary)] block">Preferred Name</span>
                      <span className="font-bold text-[var(--text-primary)]">{preferredName}</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                      <span className="text-[11px] text-[var(--text-secondary)] block">Email Address</span>
                      <span className="font-bold text-[var(--text-primary)] break-all">{user?.email}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-chai)]/70 flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Member since {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'recently'}
                  </span>
                  <button
                    onClick={handleLogout}
                    className="px-4 py-1.5 rounded-full border border-[#C77F62]/45 text-[#C77F62] hover:bg-[#C77F62]/15 text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    Sign out
                  </button>
                </div>
              </div>

              {/* 1. Period Details */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Section 01
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  1. Understanding your period
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Menstruating: <span className="font-semibold text-[var(--text-primary)]">{startedMenstruating}</span></div>
                  {ageFirstPeriod && <div>First period age: <span className="font-semibold text-[var(--text-primary)]">{ageFirstPeriod}</span></div>}
                  {lastPeriodDate && <div>Last period date: <span className="font-semibold text-[var(--text-primary)]">{lastPeriodDate}</span></div>}
                  <div>Duration: <span className="font-semibold text-[var(--text-primary)]">{periodDuration}</span></div>
                  <div>Cycle description: <span className="font-semibold text-[var(--text-primary)]">{cycleRegularity}</span></div>
                </div>
              </div>

              {/* 2. Flow Details */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Section 02
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  2. Menstrual flow
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Typical flow: <span className="font-semibold text-[var(--text-primary)]">{flowIntensity}</span></div>
                  <div>Heaviest on: <span className="font-semibold text-[var(--text-primary)]">{heaviestDays}</span></div>
                  {q.spottingBetween && <div>Spotting between periods: <span className="font-semibold text-[var(--text-primary)]">{q.spottingBetween}</span></div>}
                  {q.bloodClots && <div>Blood clots: <span className="font-semibold text-[var(--text-primary)]">{q.bloodClots}</span></div>}
                </div>
              </div>

              {/* 3. Period Symptoms */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Section 03
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  3. Symptoms &amp; Cramps
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Cramp intensity: <span className="font-semibold text-[var(--text-primary)]">{crampIntensity}</span></div>
                  {q.crampTiming && <div>Cramp timing: <span className="font-semibold text-[var(--text-primary)]">{q.crampTiming}</span></div>}
                  {q.dailyDisruption && <div>Daily life interference: <span className="font-semibold text-[var(--text-primary)]">{q.dailyDisruption}</span></div>}
                </div>
                {periodSymptoms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {periodSymptoms.map((sym) => (
                      <span key={sym} className="px-2.5 py-0.5 rounded-full bg-[#C77F62]/20 border border-[#C77F62]/35 text-[var(--text-primary)] font-medium">
                        {sym}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Mood & Emotions */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Section 04
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  4. Mood &amp; Emotional changes
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Mood shifts around period: <span className="font-semibold text-[var(--text-primary)]">{q.moodChangesAroundPeriod || 'Not specified'}</span></div>
                  {q.moodChangeTiming && <div>Shift timing: <span className="font-semibold text-[var(--text-primary)]">{q.moodChangeTiming}</span></div>}
                </div>
                {emotionalChanges.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {emotionalChanges.map((item) => (
                      <span key={item} className="px-2.5 py-0.5 rounded-full bg-[#B9A8C9]/25 border border-[#B9A8C9]/45 text-[var(--text-primary)] font-medium">
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Lifestyle */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Section 05
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  5. Lifestyle &amp; cycle patterns
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Sleep: <span className="font-semibold text-[var(--text-primary)]">{sleepPattern}</span></div>
                  <div>Activity: <span className="font-semibold text-[var(--text-primary)]">{physicalActivity}</span></div>
                  {q.appetiteChanges && <div>Appetite: <span className="font-semibold text-[var(--text-primary)]">{q.appetiteChanges}</span></div>}
                  {q.skinChanges && <div>Skin: <span className="font-semibold text-[var(--text-primary)]">{q.skinChanges}</span></div>}
                </div>
              </div>

              {/* 6. Health Background */}
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Section 06
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  6. Health Background
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Hormonal contraception/meds: <span className="font-semibold text-[var(--text-primary)]">{hormonalMedication}</span></div>
                  <div>Recent 6-month cycle shifts: <span className="font-semibold text-[var(--text-primary)]">{q.cycleChangedRecently || 'Not sure'}</span></div>
                </div>
                {diagnosedConditions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {diagnosedConditions.map((cond) => (
                      <span key={cond} className="px-2.5 py-0.5 rounded-full bg-[#E6C879]/30 border border-[#E6C879]/50 text-[var(--text-primary)] font-medium">
                        {cond}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 7. Body Needs & Reminders (Wide Bento Card) */}
              <div className="md:col-span-2 bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs flex flex-col justify-between">
                <div className="space-y-3">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                    Section 07
                  </span>
                  <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                    7. What your body needs
                  </h5>
                  {goalsBaikologyHelp.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[var(--text-secondary)]">Focus goals:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {goalsBaikologyHelp.map((g) => (
                          <span key={g} className="px-2.5 py-0.5 rounded-full bg-[#829477]/20 border border-[#829477]/40 text-[var(--text-primary)] font-medium">
                            {g}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {remindersPreference.length > 0 && (
                    <div className="text-[var(--text-secondary)] pt-1">
                      Reminders: <span className="font-semibold text-[var(--text-primary)]">{remindersPreference.join(', ')}</span>
                    </div>
                  )}
                </div>
                {q.anythingElse && (
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] text-[var(--text-secondary)] italic">
                    &ldquo;{q.anythingElse}&rdquo;
                  </div>
                )}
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
                Tap an emotion to log it on your calendar.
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
      {activeTab !== 'learn' && (
        <MainHealthChatbot
          userName={preferredName}
          cyclePhase={cycleAnalysis?.phaseName}
          lifeStage={userLifeStage}
          onOpenArticle={(article) => setActiveArticleModal(article)}
          onTopicsUpdated={(topics) => setTunedTopics(topics)}
        />
      )}
    </div>
  );
}

