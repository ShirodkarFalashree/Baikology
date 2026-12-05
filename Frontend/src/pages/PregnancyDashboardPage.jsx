
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home,
  Baby,
  Smile,
  BookOpen,
  Heart,
  Settings,
  LogOut,
  Plus,
  Bell,
  ArrowRight,
  Moon,
  Sun,
  Sparkles,
  Edit3,
  Loader2,
  Calendar,
} from 'lucide-react';
import {
  getCurrentUser,
  getPregnancyProfile,
  logMoodCheckIn,
  getMoodInsights,
  getBaiBondNotifications,
  markAllBaiBondNotificationsRead,
} from '../api/auth';
import { notifyUnseenWebNotifications } from '../utils/webNotifications';
import { getLifeStageImage } from '../utils/lifeStageImage';
import { useTheme } from '../context/ThemeContext';
import DearDiaryChatbot from '../components/DearDiaryChatbot';
import ArticleReaderModal from '../components/ArticleReaderModal';
import BaiBondSettingsPanel from '../components/BaiBondSettingsPanel';
import { getTunedArticles } from '../data/wellnessArticles';


const babyDevelopment = {
  4: {
    size: 'Poppy seed',
    length: 'About 2 mm',
    weight: 'Too small for a meaningful everyday estimate',
    measurement: 'Early embryo measurement',
    development: 'The embryo implants and early structures begin forming. The brain, spinal cord and heart-related tissue start developing.',
    mother: 'You may notice a missed period, tiredness, breast tenderness or nausea. Some people have no symptoms yet.',
  },
  8: {
    size: 'Raspberry',
    length: 'About 1.6 cm',
    weight: 'Not routinely estimated',
    measurement: 'Crown to rump',
    development: 'Arms, legs, fingers and toes are developing. Early facial features and the structures of major organs are forming.',
    mother: 'Nausea, tiredness, frequent urination and breast tenderness may occur.',
  },
  12: {
    size: 'Plum',
    length: 'About 5.5–6 cm',
    weight: 'About 14 g',
    measurement: 'Crown to rump',
    development: 'The face is becoming more defined. Fingernails are forming, kidneys are developing and the baby can make small movements.',
    mother: 'Nausea may begin to improve, although this varies. Your abdomen may start changing.',
  },
  16: {
    size: 'Avocado',
    length: 'About 11–12 cm',
    weight: 'About 100 g',
    measurement: 'Crown to rump',
    development: 'Bones are hardening, movements are becoming more coordinated and hearing is beginning to develop.',
    mother: 'You may notice changes in your appetite, energy and body shape.',
  },
  20: {
    size: 'Banana',
    length: 'About 25 cm',
    weight: 'About 300 g',
    measurement: 'Head to heel',
    development: 'The baby is moving more actively. Hearing develops, and soft hair called lanugo begins covering the body.',
    mother: 'Some people begin noticing movements around this stage. The anatomy scan is commonly offered around this period.',
  },
  24: {
    size: 'Corn on the cob',
    length: 'About 30 cm',
    weight: 'About 600 g',
    measurement: 'Head to heel',
    development: 'The baby develops stronger movements. Fingerprints are forming, and the lungs and brain continue developing.',
    mother: 'You may notice more distinct kicks and changes in your sleep or comfort.',
  },
  28: {
    size: 'Eggplant',
    length: 'About 38 cm',
    weight: 'About 1 kg',
    measurement: 'Head to heel',
    development: 'The eyes can open and close. The brain is developing rapidly, and the lungs are producing substances important for breathing after birth.',
    mother: 'You may notice stronger movements, back discomfort or difficulty finding a comfortable sleeping position.',
  },
  32: {
    size: 'Squash',
    length: 'About 43 cm',
    weight: 'About 1.7–1.9 kg',
    measurement: 'Head to heel',
    development: 'The baby can stretch, kick and make grasping movements. The brain and nervous system continue maturing, while the baby gains weight.',
    mother: 'Your abdomen may feel heavier. Rest and comfortable movement become increasingly important.',
  },
  36: {
    size: 'Romaine lettuce',
    length: 'About 46–47 cm',
    weight: 'About 2.6–2.8 kg',
    measurement: 'Head to heel',
    development: 'The baby continues gaining fat. The brain and lungs are maturing, and many babies move into a head-down position.',
    mother: 'You may experience increased pelvic pressure and more frequent practice contractions.',
  },
  40: {
    size: 'Pumpkin',
    length: 'About 50–51 cm',
    weight: 'About 3.4 kg',
    measurement: 'Head to heel',
    development: 'The baby is around the estimated due-date stage. The brain and lungs continue developing, and the body is prepared for life outside the womb.',
    mother: 'Labour may begin around this time, but babies do not necessarily arrive on their estimated due date.',
  },
};

function getBabyDevelopment(week) {
  const milestones = Object.keys(babyDevelopment)
    .map(Number)
    .sort((a, b) => a - b);

  const milestoneWeek = milestones
    .filter((item) => item <= week)
    .pop();

  if (!milestoneWeek) {
    return {
      milestoneWeek: null,
      size: 'Too early for a fruit comparison',
      length: 'Not available',
      weight: 'Not available',
      measurement: '',
      development: 'Pregnancy dating starts from the first day of your last menstrual period. Early development begins after fertilisation.',
      mother: 'You may not notice any pregnancy symptoms yet.',
    };
  }

  return {
    milestoneWeek,
    ...babyDevelopment[milestoneWeek],
  };
}


function dateFromString(value) {
  if (!value) return null;
  const date = new Date(`${value.split('T')[0]}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getPregnancyDates(profile) {
  const dueDate = dateFromString(profile?.dueDate);
  let lmp = dateFromString(profile?.lastMenstrualPeriod);

  if (!lmp && dueDate) {
    lmp = new Date(dueDate);
    lmp.setUTCDate(lmp.getUTCDate() - 280);
  }

  if (!dueDate && lmp) {
    const calculated = new Date(lmp);
    calculated.setUTCDate(calculated.getUTCDate() + 280);
    return { lmp, dueDate: calculated };
  }

  return { lmp, dueDate };
}

function getWeekInfo(lmp) {
  if (!lmp) return { week: null, days: null };

  const today = new Date();
  const todayUTC = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const difference = Math.floor((todayUTC - lmp.getTime()) / 86400000);

  if (difference < 0) return { week: 0, days: 0 };

  return {
    week: Math.floor(difference / 7) + 1,
    days: difference % 7,
  };
}

function getTrimester(week) {
  if (week <= 13) return 'First Trimester';
  if (week <= 27) return 'Second Trimester';
  return 'Third Trimester';
}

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
  const dayOfWeek = now.getDay();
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

export default function PregnancyDashboardPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('home');

  const [todayMood, setTodayMood] = useState({
    label: 'Calm',
    desc: 'Peaceful & grounded',
    emoji: '😌',
    color: '#DDF3DE',
    textColor: '#2C6336',
  });
  const [previousMood, setPreviousMood] = useState(null);
  const [moodNote, setMoodNote] = useState('');
  const [moodLogs, setMoodLogs] = useState([]);
  const [isMoodPickerOpen, setIsMoodPickerOpen] = useState(false);

  const [moodInsights, setMoodInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState('');

  const [activeArticleModal, setActiveArticleModal] = useState(null);
  const [articleCategoryFilter, setArticleCategoryFilter] = useState('pregnancy');
  const [tunedTopics, setTunedTopics] = useState(() => {
    try {
      const cached = localStorage.getItem('baikology_tuned_topics');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [baibondUnreadCount, setBaibondUnreadCount] = useState(0);
  const [baibondLiveBanner, setBaibondLiveBanner] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      const token = localStorage.getItem('baikology_token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const [userRes, pregRes] = await Promise.all([
          getCurrentUser(token),
          getPregnancyProfile(token),
        ]);

        if (userRes.success && userRes.data?.user) {
          const userData = userRes.data.user;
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

          const todayStr = formatLocalDate(new Date());
          const foundToday = userMoods.find((m) => m.date === todayStr);
          if (foundToday) {
            setTodayMood(foundToday);
            setMoodNote(foundToday.note || '');
          }
        }

        if (!pregRes.success) {
          setError(pregRes.message || 'Unable to load your pregnancy profile.');
          setLoading(false);
          return;
        }

        const pregnancyData = pregRes.data?.data ?? pregRes.data;
        if (!pregnancyData?.isCompleted) {
          navigate('/pregnancy-onboarding');
          return;
        }

        setProfile(pregnancyData);
      } catch (err) {
        console.error('Failed to load pregnancy dashboard:', err);
        setError('Unable to load your pregnancy dashboard right now.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [navigate]);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;

    const loadMoodInsights = async () => {
      const token = localStorage.getItem('baikology_token');
      if (!token) return;
      setInsightsLoading(true);
      setInsightsError('');
      try {
        const response = await getMoodInsights(token);
        if (cancelled) return;
        if (response.success && response.data) {
          setMoodInsights(response?.data?.data || response?.data || null);
        } else {
          setInsightsError(response.message || 'Unable to load mood insights.');
        }
      } catch {
        if (!cancelled) setInsightsError('Mood insights are temporarily unavailable.');
      } finally {
        if (!cancelled) setInsightsLoading(false);
      }
    };

    loadMoodInsights();
    return () => {
      cancelled = true;
    };
  }, [loading]);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;

    const checkNotifications = async () => {
      const token = localStorage.getItem('baikology_token');
      if (!token) return;
      const res = await getBaiBondNotifications(token);
      if (cancelled || !res.success) return;
      const list = res.data?.notifications || [];
      setBaibondUnreadCount(res.data?.unreadCount || 0);
      const newlyShown = await notifyUnseenWebNotifications(
        list,
        () => setActiveTab('baibond'),
        user?.id
      );
      if (newlyShown.length > 0) {
        setBaibondLiveBanner(newlyShown[0]);
      }
    };

    checkNotifications();
    const intervalId = setInterval(checkNotifications, 10000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [loading, user?.id]);

  const handleSaveMood = async (moodObj, noteText = '', targetDate = null) => {
    const todayLocal = formatLocalDate(new Date());
    const dateKey = targetDate || todayLocal;
    const isToday = dateKey === todayLocal;

    if (isToday && todayMood && todayMood.label !== moodObj.label) {
      setPreviousMood(todayMood);
    }

    const token = localStorage.getItem('baikology_token');
    const finalNote = noteText !== '' ? noteText : isToday ? moodNote : '';

    if (isToday) {
      setTodayMood(moodObj);
    }

    setMoodLogs((prev) => {
      const filtered = prev.filter((m) => m.date !== dateKey);
      return [
        ...filtered,
        {
          date: dateKey,
          emoji: moodObj.emoji,
          label: moodObj.label,
          desc: moodObj.desc,
          color: moodObj.color,
          textColor: moodObj.textColor,
          note: finalNote,
        },
      ];
    });

    if (token) {
      const res = await logMoodCheckIn(
        {
          date: dateKey,
          emoji: moodObj.emoji,
          label: moodObj.label,
          desc: moodObj.desc,
          color: moodObj.color,
          textColor: moodObj.textColor,
          note: finalNote,
        },
        token
      );
      if (res.success && Array.isArray(res.data?.moodLogs)) {
        setMoodLogs(res.data.moodLogs);
      }

      const insightsRes = await getMoodInsights(token);
      if (insightsRes.success && insightsRes.data) {
        setMoodInsights(insightsRes?.data?.data || insightsRes?.data || null);
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('baikology_token');
    localStorage.removeItem('baikology_user');
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif]">
        Loading your pregnancy journey...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)] text-[var(--text-primary)] font-['Nunito_Sans',sans-serif] p-6">
        <p className="text-[#C77F62] font-semibold">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] px-5 py-2.5 text-[#F7F1E6] text-xs font-bold cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  const { lmp, dueDate } = getPregnancyDates(profile);
  const { week, days } = getWeekInfo(lmp);

  const safeWeek = Math.min(week || 1, 42);
  const stageImage = getLifeStageImage({ pregnancyWeek: safeWeek });
  const babyInfo = getBabyDevelopment(safeWeek);
  const trimester = getTrimester(safeWeek);
  const daysRemaining = dueDate
    ? Math.ceil((dueDate.getTime() - Date.now()) / 86400000)
    : null;

  const formattedDueDate = dueDate
    ? dueDate.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Not available';

  const progress = Math.min((safeWeek / 40) * 100, 100);
  const userName = user?.name || user?.questionnaire?.preferredName || 'lovely';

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

  const pregCycleStub = {
    cycleDay: safeWeek,
    phaseName: `${trimester} · Week ${safeWeek}`,
    phaseDescription: babyInfo.development,
    nextPeriodDateFormatted: formattedDueDate,
    daysUntilNextPeriod: daysRemaining ?? 0,
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-['Nunito_Sans',sans-serif] flex flex-col md:flex-row selection:bg-[#E6C879]/40 transition-colors duration-300">
      {/* ================= LEFT NAVIGATION SIDEBAR ================= */}
      <aside
        className={`w-full md:w-72 border-b md:border-b-0 md:border-r p-5 flex flex-col justify-between shrink-0 md:sticky md:top-0 md:h-screen transition-colors duration-300 ${
          isDark
            ? 'bg-[#18231D] border-[#455448] text-[#F7F1E6]'
            : 'bg-[#354B3B] border-[#2A3C2F] text-[#F7F1E6]'
        }`}
      >
        <div className="space-y-6">
          <Link to="/" className="flex items-center gap-3 px-1">
            <img
              src="/baikology_logo_no_bg.png"
              alt="Baikology logo"
              className="w-10 h-10 object-contain shrink-0"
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

          <nav className="space-y-1.5 pt-2">
            <button
              onClick={() => setActiveTab('home')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'home'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Home className="w-4 h-4 text-[#E6C879]" />
              <span>Home</span>
            </button>

            <button
              onClick={() => setActiveTab('pregnancy')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'pregnancy'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Baby className="w-4 h-4 text-[#E6C879]" />
              <span>My Pregnancy</span>
            </button>

            <button
              onClick={() => setActiveTab('mood')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'mood'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Smile className="w-4 h-4 text-[#B9A8C9]" />
              <span>Mood Check-in</span>
            </button>

            <button
              onClick={() => setActiveTab('learn')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'learn'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#829477]" />
              <span>Learn &amp; Articles</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('baibond');
                if (baibondUnreadCount > 0) {
                  const token = localStorage.getItem('baikology_token');
                  if (token) markAllBaiBondNotificationsRead(token);
                  setBaibondUnreadCount(0);
                  setBaibondLiveBanner(null);
                }
              }}
              className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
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
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#F7F1E6]/18 text-[#F7F1E6] shadow-xs'
                  : 'text-[#C4CBBE] hover:bg-[#F7F1E6]/10 hover:text-[#F7F1E6]'
              }`}
            >
              <Settings className="w-4 h-4 text-[#C4CBBE]" />
              <span>Profile &amp; Preferences</span>
            </button>
          </nav>
        </div>

        {/* Bottom User Card */}
        <div className="pt-6 border-t border-[#F7F1E6]/15 space-y-3">
          <div className="p-3 rounded-2xl bg-[#F7F1E6]/10 border border-[#F7F1E6]/15 text-xs flex items-center gap-3">
            <img
              src={stageImage.src}
              alt={stageImage.alt}
              className="w-11 h-11 rounded-xl object-contain bg-[#F7F1E6]/15 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-bold text-[#F7F1E6]">You&apos;re doing great, {userName}! ♡</p>
              <p className="text-[11px] text-[#C4CBBE] mt-0.5 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full py-2.5 px-4 rounded-2xl bg-[#F7F1E6]/10 hover:bg-[#C77F62]/30 text-[#F7F1E6] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
              setActiveTab('baibond');
              setBaibondLiveBanner(null);
            }}
            className="cursor-pointer p-4 rounded-2xl bg-[#354B3B] text-[#F7F1E6] shadow-md flex items-center justify-between gap-3 border border-[#829477]/40"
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

        {/* Top Greeting Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {todayHeadingDate}
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
              {timeGreeting}, {userName}! 🌸
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Let&apos;s take a moment to check in with yourself and baby today.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Ghar Cream (Light)' : 'Switch to Forest Night (Dark)'}
              className={`px-3 py-2 rounded-full border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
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
              className="rounded-full border border-[var(--border-chai)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[#829477] transition-colors cursor-pointer"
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

        {/* ================= TAB: HOME ================= */}
        {activeTab === 'home' && (() => {
          const weekDays = getCurrentWeekDays(moodLogs, todayMood);
          return (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 1. Top Hero Row */}
              <div className="rounded-[28px] bg-[var(--bg-card)]/70 border border-[var(--border-chai)] p-6 sm:p-8 relative overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-4 flex justify-center">
                    <div className="relative w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72 flex items-center justify-center">
                      <div
                        className="absolute inset-4 bg-gradient-to-br from-[#B9A8C9]/30 via-[#C77F62]/18 to-[#829477]/22 pointer-events-none"
                        style={{ borderRadius: '62% 38% 54% 46% / 44% 58% 42% 56%' }}
                        aria-hidden="true"
                      />
                      <img
                        src={stageImage.src}
                        alt={stageImage.alt}
                        className="relative z-10 w-full h-full object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.14)]"
                      />
                      <div className="absolute bottom-2 right-2 z-20 px-3 py-1 rounded-full bg-[var(--bg-card)]/95 border border-[var(--border-chai)] shadow-xs flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-primary)]">
                        <span className="w-2 h-2 rounded-full bg-[#B9A8C9]" />
                        <span>Week {safeWeek}</span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-3 text-center lg:text-left">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                        {timeGreeting}, {userName}! ☀️
                      </h2>
                      <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B9A8C9]/20 border border-[#B9A8C9]/35 text-xs font-semibold text-[var(--text-primary)]">
                        <span>✨ {trimester}</span>
                        <span>·</span>
                        <span className="font-bold">{stageImage.label}</span>
                      </div>
                    </div>

                    <div className="rounded-[22px] bg-[#C77F62]/10 border border-[#C77F62]/25 p-5 text-left space-y-3">
                      <div>
                        <h3 className="text-base font-bold text-[var(--text-primary)] font-['Fraunces',serif]">
                          Week {safeWeek}: Baby is the size of a {babyInfo.size.toLowerCase()}!
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed mt-1">
                          {babyInfo.development}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          onClick={() => setActiveTab('pregnancy')}
                          className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-semibold transition-all shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Explore Pregnancy</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#E6C879]" />
                        </button>
                        <span className="text-[11px] text-[var(--text-secondary)] font-semibold bg-[var(--bg-card)]/80 px-3 py-1.5 rounded-full border border-[var(--border-chai)]">
                          Due: {formattedDueDate}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-3 hidden lg:flex flex-col items-end justify-center text-right pr-2 space-y-2">
                    <p className="font-['Fraunces',serif] italic text-xl leading-relaxed text-[var(--text-secondary)]">
                      Soft heart.
                      <br />
                      Strong mind.
                      <br />
                      Healthy you. ♡
                    </p>
                    <span className="text-xs font-semibold text-[#829477] tracking-wide">
                      🌿 {Math.round(progress)}% along
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Middle Row: Your Mood Today + Mood Calendar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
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
                      onClick={() => setActiveTab('mood')}
                      className="text-xs font-bold text-[#354B3B] dark:text-[#E6C879] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Mood Check-in</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-[var(--bg-card)] rounded-[26px] p-6 border border-[var(--border-chai)] shadow-xs flex flex-col justify-between space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#829477]" />
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        Mood Calendar
                      </span>
                    </div>
                    <button
                      onClick={() => setActiveTab('mood')}
                      className="text-xs font-bold text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] flex items-center gap-1 cursor-pointer"
                    >
                      <span>View All</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-center py-2">
                    {weekDays.map((day) => (
                      <div key={day.dateKey} className="flex flex-col items-center gap-2.5">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {day.label}
                        </span>
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                            day.isToday
                              ? 'bg-[#354B3B] text-[#F7F1E6] shadow-xs'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {day.dayNumber}
                        </div>
                        <div
                          title={day.moodLabel ? `${day.label}: ${day.moodLabel}` : 'No mood logged'}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-base border border-[var(--border-chai)]/60"
                          style={{ backgroundColor: day.color || 'transparent' }}
                        >
                          {day.emoji || <span className="w-1.5 h-1.5 rounded-full bg-[var(--border-chai)]" />}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-chai)]/60 text-xs text-[var(--text-secondary)] flex items-center justify-between">
                    <span>This week&apos;s emotional rhythm</span>
                    <span className="text-[11px] bg-[#829477]/15 text-[var(--text-primary)] font-semibold px-2.5 py-0.5 rounded-md border border-[#829477]/30">
                      🔒 Saved to database
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Bottom Row: Explore Baikology + Well-Being Card */}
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
                      onClick={() => setActiveTab('pregnancy')}
                      className="text-left bg-[var(--bg-card)] rounded-[22px] p-5 border border-[var(--border-chai)] hover:border-[#C77F62] transition-all group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#C77F62]/15 border border-[#C77F62]/30 flex items-center justify-center">
                          <Baby className="w-5 h-5 text-[#C77F62]" />
                        </div>
                        <div>
                          <h4 className="font-bold text-base text-[var(--text-primary)]">Pregnancy Tracker</h4>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            Weekly baby growth &amp; maternal care
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] group-hover:text-[#C77F62]">
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </button>

                    <button
                      onClick={() => setActiveTab('mood')}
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
                      onClick={() => setActiveTab('mood')}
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

                <div className="lg:col-span-4 rounded-[24px] p-6 bg-[#354B3B] text-[#F7F1E6] border border-[#2A3C2F] flex flex-col justify-between gap-5">
                  <div className="space-y-2">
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
                    onClick={() => navigate('/pregnancy-guide')}
                    className="self-start px-4 py-2.5 rounded-full bg-[#F7F1E6] hover:bg-[#EFE6D5] text-[#493C35] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Explore Resources</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 4 Quick Stat Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[var(--bg-card)] p-4 sm:p-5 rounded-2xl border border-[var(--border-chai)] shadow-xs">
                  <div className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Current week
                  </div>
                  <div className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-1">
                    Week {safeWeek}
                  </div>
                  <div className="text-[11px] text-[#829477] font-medium mt-0.5">
                    {trimester}
                  </div>
                </div>

                <div className="bg-[var(--bg-card)] p-4 sm:p-5 rounded-2xl border border-[var(--border-chai)] shadow-xs">
                  <div className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Due date
                  </div>
                  <div className="text-base sm:text-lg font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-1 truncate">
                    {formattedDueDate}
                  </div>
                  <div className="text-[11px] text-[#C77F62] font-medium mt-0.5">
                    {daysRemaining !== null && daysRemaining > 0 ? `${daysRemaining} days left` : 'Estimated'}
                  </div>
                </div>

                <div className="bg-[var(--bg-card)] p-4 sm:p-5 rounded-2xl border border-[var(--border-chai)] shadow-xs">
                  <div className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Progress
                  </div>
                  <div className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-1">
                    {Math.round(progress)}%
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] font-medium mt-0.5">
                    40-week estimate
                  </div>
                </div>

                <div className="bg-[var(--bg-card)] p-4 sm:p-5 rounded-2xl border border-[var(--border-chai)] shadow-xs">
                  <div className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Baby size
                  </div>
                  <div className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-1 truncate">
                    {babyInfo.size}
                  </div>
                  <div className="text-[11px] text-[#829477] font-medium mt-0.5 truncate">
                    {babyInfo.length}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================= TAB: MY PREGNANCY (PREGNANCY TRACKER) ================= */}
        {activeTab === 'pregnancy' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="bg-[var(--bg-card)] rounded-[28px] border border-[var(--border-chai)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                  My Pregnancy Tracker
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                  Week {safeWeek} · {trimester} · {stageImage.label}
                </p>
              </div>
              <button
                onClick={() => navigate('/pregnancy-edit')}
                className="rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] px-4 py-2 text-xs font-bold text-[#F7F1E6] font-['Plus_Jakarta_Sans',sans-serif] inline-flex items-center gap-1.5 transition-colors cursor-pointer w-fit"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#E6C879]" />
                <span>Edit Pregnancy Details</span>
              </button>
            </div>

            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-[var(--bg-card)] rounded-[24px] border border-[var(--border-chai)] p-6 shadow-xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] font-['Plus_Jakarta_Sans',sans-serif]">
                  Your pregnancy
                </p>
                <h2 className="text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-3">
                  Week {safeWeek}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-2">
                  {days} {days === 1 ? 'day' : 'days'} into this week
                </p>
                <span className="inline-block text-xs font-bold text-[#829477] mt-4">
                  {trimester}
                </span>
              </div>

              <div className="bg-[var(--bg-card)] rounded-[24px] border border-[var(--border-chai)] p-6 shadow-xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] font-['Plus_Jakarta_Sans',sans-serif]">
                  Estimated due date
                </p>
                <h2 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-4">
                  {formattedDueDate}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-3">
                  {daysRemaining === null
                    ? 'Due date unavailable'
                    : daysRemaining > 0
                      ? `${daysRemaining} days remaining`
                      : daysRemaining === 0
                        ? 'Estimated due date is today'
                        : 'Estimated due date has passed'}
                </p>
              </div>

              <div className="bg-[var(--bg-card)] rounded-[24px] border border-[var(--border-chai)] p-6 shadow-xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] font-['Plus_Jakarta_Sans',sans-serif]">
                  Pregnancy progress
                </p>
                <h2 className="text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-3">
                  {Math.round(progress)}%
                </h2>
                <div className="w-full h-3 bg-[var(--bg-canvas)] border border-[var(--border-chai)]/60 rounded-full mt-5 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#829477] via-[#354B3B] to-[#E6C879] rounded-full transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-3">
                  Based on an estimated 40-week pregnancy
                </p>
              </div>
            </section>

            <section className="bg-[var(--bg-card)] rounded-[28px] border border-[var(--border-chai)] p-6 sm:p-8 space-y-6 shadow-xs">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  This Week&apos;s Baby Development
                </p>
                <h2 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-2">
                  Week {safeWeek}: Your little one is growing!
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1.5">
                  {babyInfo.milestoneWeek
                    ? `Development details around week ${babyInfo.milestoneWeek}`
                    : 'Early pregnancy development'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[var(--bg-canvas)] border border-[var(--border-chai)] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Approximate size</p>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-2">
                    {babyInfo.size}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-2">Fruit comparison</p>
                </div>

                <div className="bg-[var(--bg-canvas)] border border-[var(--border-chai)] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Approximate length</p>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-2">
                    {babyInfo.length}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-2">{babyInfo.measurement}</p>
                </div>

                <div className="bg-[var(--bg-canvas)] border border-[var(--border-chai)] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Approximate weight</p>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] mt-2">
                    {babyInfo.weight}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-2">General developmental estimate</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-lg font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                  What&apos;s happening with your baby?
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-7">
                  {babyInfo.development}
                </p>
              </div>

              <div className="bg-[#C77F62]/12 border border-[#C77F62]/30 rounded-2xl p-5">
                <h3 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif]">
                  What you may experience
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-7 mt-1.5">
                  {babyInfo.mother}
                </p>
              </div>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-[var(--bg-card)] rounded-[24px] border border-[var(--border-chai)] p-6 flex flex-col justify-between gap-4 shadow-xs">
                <div>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                    Your wellness matters
                  </h3>
                  <p className="text-[var(--text-secondary)] text-sm mt-2">
                    Keep track of how you feel, your sleep and your energy.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/pregnancy-wellness')}
                  className="self-start px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Explore wellness</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#E6C879]" />
                </button>
              </div>

              <div className="bg-[#354B3B] text-[#F7F1E6] rounded-[24px] border border-[#2A3C2F] p-6 flex flex-col justify-between gap-4 shadow-xs">
                <div>
                  <h3 className="text-xl font-semibold font-['Fraunces',serif]">
                    Pregnancy health guide
                  </h3>
                  <p className="text-[#C4CBBE] text-sm mt-2">
                    Explore educational guidance on nutrition, common symptoms and prenatal care.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/pregnancy-guide')}
                  className="self-start px-4 py-2 rounded-full bg-[#F7F1E6] hover:bg-[#EFE6D5] text-[#493C35] text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Explore health guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB: MOOD CHECK-IN & DEAR DIARY ================= */}
        {activeTab === 'mood' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs space-y-5 flex flex-col justify-between">
                <div className="space-y-5">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] bg-[#829477]/15 border border-[#829477]/30 px-3 py-1 rounded-full inline-block">
                      Gentle Mood Check-in
                    </span>
                    <h3 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] pt-1">
                      How are you feeling today?
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Saved securely to your database profile and tracked directly on your calendar.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {moodOptions.map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => setTodayMood(opt)}
                        className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                          todayMood.label === opt.label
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
                      Optional Private Thought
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
                  onClick={() => handleSaveMood(todayMood, moodNote)}
                  className="w-full py-3.5 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] font-bold text-sm shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Save to database &amp; mark on calendar</span>
                  <span className="text-[#E6C879]">✓</span>
                </button>
              </div>

              <div className="lg:col-span-7">
                <DearDiaryChatbot
                  userName={userName}
                  todayMood={todayMood}
                  previousMood={previousMood}
                  cycleAnalysis={pregCycleStub}
                  onOpenMoodPicker={() => setIsMoodPickerOpen(true)}
                />
              </div>
            </div>

            {/* Mood Insights */}
            <div className="bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs space-y-5">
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
                <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-[#B9A8C9]/20 border border-[#B9A8C9]/40 text-[var(--text-primary)]">
                  AI ANALYSIS · 7 DAYS
                </span>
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
                  Science-informed, compassionate guides for pregnancy and women&apos;s health.
                </p>
              </div>
              <button
                onClick={() => navigate('/pregnancy-guide')}
                className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold inline-flex items-center gap-1.5 w-fit cursor-pointer"
              >
                <span>Open Pregnancy Health Guide</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E6C879]" />
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all', label: 'All Guides' },
                { id: 'pregnancy', label: 'Pregnancy & Testing' },
                { id: 'nutrition', label: 'Nutrition & Seeds' },
                { id: 'hormonal_health', label: 'Hormones & Skin' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setArticleCategoryFilter(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] whitespace-nowrap transition-all cursor-pointer ${
                    articleCategoryFilter === tab.id
                      ? 'bg-[#354B3B] text-[#F7F1E6] shadow-xs'
                      : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-chai)] hover:border-[#829477] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {getTunedArticles(tunedTopics)
                .filter((art) =>
                  articleCategoryFilter === 'all' ? true : art.category === articleCategoryFilter
                )
                .map((art) => (
                  <div
                    key={art.id}
                    onClick={() => setActiveArticleModal(art)}
                    className="bg-[var(--bg-card)] p-5 sm:p-6 rounded-[24px] border border-[var(--border-chai)] hover:border-[#829477] space-y-3.5 shadow-xs hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${art.badgeColor}`}>
                          {art.categoryLabel}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] font-medium">{art.readTime}</span>
                      </div>
                      <h4 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif] group-hover:text-[#829477] transition-colors leading-snug">
                        {art.title}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                        {art.summary}
                      </p>
                    </div>
                    <div className="pt-2.5 border-t border-[var(--border-chai)]/60 flex items-center justify-between text-xs font-bold text-[#829477]">
                      <span>Read full guide</span>
                      <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ================= TAB: BAIBOND PARTNER ================= */}
        {activeTab === 'baibond' && (
          <BaiBondSettingsPanel
            onPendingCountChange={(cnt) => setBaibondUnreadCount(cnt)}
          />
        )}

        {/* ================= TAB: PROFILE & PREFERENCES ================= */}
        {activeTab === 'settings' && (
          <div className="w-full space-y-6 animate-in fade-in duration-200">
            <div className="bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] soft-shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                  Profile &amp; Preferences
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                  Your account and pregnancy profile stored securely in Baikology.
                </p>
              </div>
              <button
                onClick={() => navigate('/pregnancy-edit')}
                className="px-4 py-2.5 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] transition-colors inline-flex items-center gap-1.5 w-fit cursor-pointer shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#E6C879]" />
                <span>Edit Pregnancy Details</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                    Account Information
                  </h4>
                  <div className="space-y-2.5 text-sm">
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                      <span className="text-[11px] text-[var(--text-secondary)] block">Preferred Name</span>
                      <span className="font-bold text-[var(--text-primary)]">{userName}</span>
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

              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Pregnancy Timeline
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  Dates &amp; Trimester
                </h5>
                <div className="text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div>Current Week: <span className="font-semibold text-[var(--text-primary)]">Week {safeWeek} ({days} days)</span></div>
                  <div>Trimester: <span className="font-semibold text-[var(--text-primary)]">{trimester}</span></div>
                  <div>Estimated Due Date: <span className="font-semibold text-[var(--text-primary)]">{formattedDueDate}</span></div>
                  <div>First Pregnancy: <span className="font-semibold text-[var(--text-primary)]">{profile?.isFirstPregnancy || 'Not specified'}</span></div>
                </div>
              </div>

              <div className="bg-[var(--bg-card)] rounded-[24px] p-6 border border-[var(--border-chai)] shadow-xs space-y-3 text-xs">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                  Personal Notes
                </span>
                <h5 className="font-semibold text-[var(--text-primary)] text-base font-['Fraunces',serif]">
                  Pregnancy Profile Notes
                </h5>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {profile?.notes ? profile.notes : 'No personal notes added yet.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Instant Mood Picker Modal */}
      {isMoodPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#403344]/40 backdrop-blur-xs">
          <div className="bg-[var(--bg-card)] rounded-[28px] p-6 max-w-sm w-full border border-[var(--border-chai)] shadow-lg space-y-4">
            <div className="text-center space-y-1">
              <h3 className="text-xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
                How are you feeling right now?
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Tap an emotion to save to your database and display on your calendar.
              </p>
            </div>
            <div className="space-y-2">
              {moodOptions.map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => {
                    handleSaveMood(opt);
                    setIsMoodPickerOpen(false);
                  }}
                  className="w-full p-3.5 rounded-2xl flex items-center gap-3.5 border hover:scale-[1.01] transition-all cursor-pointer text-left"
                  style={{
                    backgroundColor: opt.color,
                    borderColor: opt.textColor + '40',
                    color: opt.textColor,
                  }}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <div>
                    <div className="font-bold text-sm">{opt.label}</div>
                    <div className="text-xs opacity-90">{opt.desc}</div>
                  </div>
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsMoodPickerOpen(false)}
              className="w-full py-2.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Article Reader Modal */}
      {activeArticleModal && (
        <ArticleReaderModal
          article={activeArticleModal}
          onClose={() => setActiveArticleModal(null)}
        />
      )}
    </div>
  );
}
