import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  Shield,
  Lock,
  Loader2,
  CheckCircle2,
  Moon,
  Sun,
  Send,
  SkipForward,
  RotateCcw,
} from 'lucide-react';
import { getCurrentUser, saveQuestionnaire } from '../api/auth';
import { useTheme } from '../context/ThemeContext';


const CHAT_QUESTIONS = [
  {
    id: 'startedMenstruating',
    section: 'Understanding your period',
    type: 'single',
    prompt: 'Hey lovely! Have your periods started yet?',
    options: ['Yes', 'No', 'Prefer not to say'],
    required: true,
    reply: (val) =>
      val === 'No'
        ? "That's perfectly okay! We'll create a gentle, educational space for you."
        : "Thank you for sharing! 💗",
  },
  {
    id: 'lastPeriodDate',
    section: 'Understanding your period',
    type: 'date',
    prompt: 'When did your last period start?',
    placeholder: 'Select a date',
    required: false,
    reply: (val) =>
      val
        ? `Got it! I've marked ${val} for your cycle tracking.`
        : "No worries! You can add this whenever you're ready.",
    condition: {
      field: 'startedMenstruating',
      value: 'Yes',
    },
  },
  {
    id: 'cycleRegularity',
    section: 'Understanding your period',
    type: 'single',
    prompt: 'How regular are your periods?',
    options: [
      'Regular',
      'Slightly irregular',
      'Very irregular',
      'Not sure',
    ],
    required: false,
    reply: () => "Got it! Every cycle has its own rhythm.",
    condition: {
      field: 'startedMenstruating',
      value: 'Yes',
    },
  },
  {
    id: 'periodDuration',
    section: 'Understanding your period',
    type: 'single',
    prompt: 'How many days does your period usually last?',
    options: [
      '1–2 days',
      '3–4 days',
      '5–6 days',
      '7+ days',
      'It varies',
      'Not sure',
    ],
    required: false,
    reply: () => 'Thank you! That helps us understand your cycle better.',
    condition: {
      field: 'startedMenstruating',
      value: 'Yes',
    },
  },
  {
    id: 'flowIntensity',
    section: 'Your menstrual flow',
    type: 'single',
    prompt: 'How would you describe your menstrual flow?',
    options: [
      'Light',
      'Moderate',
      'Heavy',
      'Varies every cycle',
      'Not sure',
    ],
    required: false,
    reply: () => 'Noted! We will keep this in mind.',
    condition: {
      field: 'startedMenstruating',
      value: 'Yes',
    },
  },
  {
    id: 'periodSymptoms',
    section: 'Your body & symptoms',
    type: 'multi',
    prompt: 'What symptoms do you usually experience around your period?',
    options: [
      'Cramps',
      'Lower back pain',
      'Headaches',
      'Bloating',
      'Breast tenderness',
      'Nausea',
      'Acne or breakouts',
      'Fatigue',
      'Mood swings',
      'None of these',
    ],
    required: false,
    reply: () =>
      "Thank you for sharing! We'll help you understand your body's patterns.",
    condition: {
      field: 'startedMenstruating',
      value: 'Yes',
    },
  },
  {
    id: 'moodChanges',
    section: 'Mood & emotions',
    type: 'multi',
    prompt: 'How does your mood usually change around your cycle?',
    options: [
      'No major changes',
      'Irritability',
      'Sadness or crying easily',
      'Anxiety',
      'Low energy',
      'Feeling overwhelmed',
      'Mood swings',
      'Trouble focusing',
      'Not sure',
    ],
    required: false,
    reply: () =>
      "Your feelings matter too. We'll make space for all of them. 💛",
  },
  {
    id: 'diagnosedConditions',
    section: 'Your health background',
    type: 'multi',
    prompt: 'Have you been diagnosed with any of these health conditions?',
    options: [
      'PCOS / PCOD',
      'Endometriosis',
      'Thyroid disorder',
      'Fibroids',
      'Adenomyosis',
      'Other',
      'None',
      'Prefer not to say',
    ],
    required: false,
    reply: () =>
      'Thank you for trusting us with this information. Your privacy matters.',
  },
  {
    id: 'hormonalMedication',
    section: 'Your health background',
    type: 'single',
    prompt: 'Are you currently taking hormonal medication or birth control?',
    options: [
      'Yes',
      'No',
      'Prefer not to say',
    ],
    required: false,
    reply: () => 'Got it! This helps us personalize your health information.',
  },
  {
    id: 'goalsBaikologyHelp',
    section: 'Your Baikology journey',
    type: 'multi',
    prompt: 'What would you love Baikology to help you understand?',
    options: [
      'My cycle phases',
      'Period predictions',
      'My symptoms and patterns',
      'Mood and emotional wellness',
      'Hormonal health education',
      'Lifestyle and cycle connections',
    ],
    required: true,
    reply: () =>
      "Lovely! We're excited to make your Baikology experience meaningful. 💗",
  },
];


export default function QuestionnairePage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const chatEndRef = useRef(null);

  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // 'welcome' | 'chat' | 'complete'
  const [stage, setStage] = useState('welcome');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [multiSelected, setMultiSelected] = useState([]);

  const [formData, setFormData] = useState({
    startedMenstruating: '',
    lastPeriodDate: '',
    cycleRegularity: '',
    periodDuration: '',
    flowIntensity: '',
    periodSymptoms: [],
    moodChanges: [],
    diagnosedConditions: [],
    hormonalMedication: '',
    goalsBaikologyHelp: [],
  });

  const isQuestionApplicable = (q, data) => {
    if (!q?.condition) return true;
    return data[q.condition.field] === q.condition.value;
  };

  useEffect(() => {
    async function verifyUserFromDB() {
      const token = localStorage.getItem('baikology_token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const result = await getCurrentUser(token);
        if (result.success && result.data?.user) {
          const user = result.data.user;
          setCurrentUser(user);

          if (user.questionnaire) {
            setFormData((prev) => ({
              ...prev,
              ...user.questionnaire,
            }));
          }
        } else {
          localStorage.removeItem('baikology_token');
          localStorage.removeItem('baikology_user');
          navigate('/login');
        }
      } catch (err) {
        console.error('Error fetching user from DB:', err);
      } finally {
        setIsLoadingUser(false);
      }
    }

    verifyUserFromDB();
  }, [navigate]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, questionIndex]);

  const startChat = () => {
    const firstQ = CHAT_QUESTIONS[0];
    setStage('chat');
    setQuestionIndex(0);
    setMultiSelected([]);
    setTextInput('');
    setDateInput(formData.lastPeriodDate || '');
    setMessages([
      {
        id: 'intro-1',
        sender: 'bot',
        text: `Hi ${currentUser?.name || 'lovely'}! Think of this as a cozy coffee chat — no clinical forms, just quick taps so I can personalize Baikology for you.`,
      },
      {
        id: `q-${firstQ.id}`,
        sender: 'bot',
        text: firstQ.prompt,
      },
    ]);
  };

  const handleSubmitQuestionnaire = async (finalData) => {
    setIsSubmitting(true);
    setSubmitError('');

    const token = localStorage.getItem('baikology_token');
    const result = await saveQuestionnaire(finalData, token);

    setIsSubmitting(false);

    if (result.success && result.data?.user) {
      localStorage.setItem('baikology_user', JSON.stringify(result.data.user));
      setCurrentUser(result.data.user);
      setStage('complete');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setSubmitError(
        result.message || 'We could not save your responses right now. Please check your connection and try again.'
      );
    }
  };

  const advanceQuestion = (userDisplayText, fieldValue, updatedFormData) => {
    const currentQ = CHAT_QUESTIONS[questionIndex];
    const reactionText = currentQ.reply ? currentQ.reply(fieldValue) : 'Got it!';

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${currentQ.id}-${Date.now()}`,
        sender: 'user',
        text: userDisplayText,
      },
    ]);

    setTextInput('');
    setMultiSelected([]);

    let nextIdx = questionIndex + 1;
    while (
      nextIdx < CHAT_QUESTIONS.length &&
      !isQuestionApplicable(CHAT_QUESTIONS[nextIdx], updatedFormData)
    ) {
      nextIdx += 1;
    }

    if (nextIdx >= CHAT_QUESTIONS.length) {
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          { id: `r-final`, sender: 'bot', text: reactionText },
        ]);
        handleSubmitQuestionnaire(updatedFormData);
      }, 450);
      return;
    }

    const nextQ = CHAT_QUESTIONS[nextIdx];
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        { id: `r-${currentQ.id}-${Date.now()}`, sender: 'bot', text: reactionText },
        { id: `q-${nextQ.id}-${Date.now()}`, sender: 'bot', text: nextQ.prompt },
      ]);
      setQuestionIndex(nextIdx);
      if (nextQ.type === 'multi') {
        setMultiSelected(Array.isArray(updatedFormData[nextQ.id]) ? updatedFormData[nextQ.id] : []);
      } else if (nextQ.type === 'date') {
        setDateInput(updatedFormData[nextQ.id] || '');
      }
    }, 450);
  };

  const handleSingleAnswer = (value) => {
    if (isTyping || isSubmitting) return;
    const currentQ = CHAT_QUESTIONS[questionIndex];
    const updated = { ...formData, [currentQ.id]: value };
    setFormData(updated);
    advanceQuestion(value, value, updated);
  };

  const handleMultiSubmit = () => {
    if (isTyping || isSubmitting) return;
    const currentQ = CHAT_QUESTIONS[questionIndex];
    const chosen = multiSelected.length > 0 ? multiSelected : ['None / Skipped'];
    const updated = { ...formData, [currentQ.id]: multiSelected };
    setFormData(updated);
    advanceQuestion(chosen.join(', '), multiSelected, updated);
  };

  const handleDateSubmit = (skip = false) => {
    if (isTyping || isSubmitting) return;
    const currentQ = CHAT_QUESTIONS[questionIndex];
    const val = skip ? '' : dateInput;
    const updated = { ...formData, [currentQ.id]: val };
    setFormData(updated);
    advanceQuestion(val || 'Not sure / Skip for now', val, updated);
  };

  const handleTextSubmit = (e, skip = false) => {
    if (e) e.preventDefault();
    if (isTyping || isSubmitting) return;
    const currentQ = CHAT_QUESTIONS[questionIndex];
    const trimmed = skip ? '' : textInput.trim();

    if (currentQ.type === 'single' && trimmed) {
      handleSingleAnswer(trimmed);
      return;
    }

    const updated = { ...formData, [currentQ.id]: trimmed };
    setFormData(updated);
    advanceQuestion(trimmed || 'All good, nothing else to add!', trimmed, updated);
  };

  const handleSkip = () => {
    if (isTyping || isSubmitting) return;
    const currentQ = CHAT_QUESTIONS[questionIndex];
    if (currentQ.type === 'date') {
      handleDateSubmit(true);
    } else if (currentQ.type === 'text') {
      handleTextSubmit(null, true);
    } else if (currentQ.type === 'multi') {
      const updated = { ...formData, [currentQ.id]: [] };
      setFormData(updated);
      advanceQuestion('Skip this one', [], updated);
    } else {
      const updated = { ...formData, [currentQ.id]: formData[currentQ.id] || '' };
      setFormData(updated);
      advanceQuestion('Skip this one', '', updated);
    }
  };

  const handleBackOne = () => {
    if (questionIndex === 0 || isTyping || isSubmitting) return;
    let prevIdx = questionIndex - 1;
    while (prevIdx > 0 && !isQuestionApplicable(CHAT_QUESTIONS[prevIdx], formData)) {
      prevIdx -= 1;
    }
    const prevQ = CHAT_QUESTIONS[prevIdx];
    setQuestionIndex(prevIdx);
    setMessages((prev) => [
      ...prev,
      {
        id: `back-${Date.now()}`,
        sender: 'bot',
        text: `Sure thing! Let's revisit: ${prevQ.prompt}`,
      },
    ]);
    if (prevQ.type === 'multi') {
      setMultiSelected(Array.isArray(formData[prevQ.id]) ? formData[prevQ.id] : []);
    } else if (prevQ.type === 'date') {
      setDateInput(formData[prevQ.id] || '');
    }
  };

  if (isLoadingUser) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center p-4 transition-colors duration-300">
        <div className="w-14 h-14 rounded-full bg-[#829477]/20 border border-[#829477]/40 flex items-center justify-center animate-spin mb-4">
          <Sparkles className="w-7 h-7 text-[#354B3B] dark:text-[#E6C879]" />
        </div>
        <p className="text-[var(--text-primary)] font-medium font-['Nunito_Sans',sans-serif] text-base">
          Preparing your gentle space...
        </p>
      </div>
    );
  }

  const activeQuestion = CHAT_QUESTIONS[questionIndex];
  const applicableQuestions = CHAT_QUESTIONS.filter((q) =>
    isQuestionApplicable(q, formData)
  );
  const currentApplicablePos = Math.max(
    applicableQuestions.findIndex((q) => q.id === activeQuestion?.id) + 1,
    1
  );
  const progressPct = Math.round(
    (currentApplicablePos / Math.max(applicableQuestions.length, 1)) * 100
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-['Nunito_Sans',sans-serif] flex flex-col selection:bg-[#E6C879]/40 transition-colors duration-300">
      {/* Top Header Bar */}
      <header className="w-full bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-chai)] sticky top-0 z-30 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <img
            src="/baikology_logo_no_bg.png"
            alt="Baikology logo"
            className="w-9 h-9 object-contain group-hover:scale-105 transition-transform duration-200"
          />
          <div className="flex flex-col">
            <span className="font-semibold text-xl tracking-tight text-[var(--text-primary)] font-['Fraunces',serif]">
              Baikology
            </span>
            <span className="hidden sm:inline-block text-[10px] tracking-wide text-[var(--text-secondary)] font-medium -mt-1">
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

          {currentUser?.isOnboardingCompleted && stage !== 'complete' && (
            <button
              onClick={() => navigate('/dashboard')}
              className="text-xs font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] bg-[var(--bg-card)] border border-[var(--border-chai)] hover:border-[#829477] px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
            >
              Go to Dashboard &rarr;
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 flex flex-col justify-center">
        {/* ================= WELCOME SCREEN ================= */}
        {stage === 'welcome' && (
          <div className="max-w-5xl w-full mx-auto bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-10 border border-[var(--border-chai)] soft-shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-in fade-in zoom-in-95 duration-200">
            <div className="lg:col-span-5 hidden lg:flex justify-center">
              <div className="relative w-full max-w-sm flex items-center justify-center">
                <div
                  className="absolute inset-4 bg-gradient-to-br from-[#E6C879]/25 via-[#C77F62]/15 to-[#829477]/20 pointer-events-none"
                  style={{ borderRadius: '60% 40% 52% 48% / 46% 56% 44% 54%' }}
                  aria-hidden="true"
                />
                <img
                  src="/joyful_duo.png"
                  alt="Baikology wellness companions"
                  className="relative z-10 w-full h-auto block object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.1)]"
                />
              </div>
            </div>

            <div className="lg:col-span-7 text-center lg:text-left space-y-6">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#829477]/15 border border-[#829477]/30 text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#829477]" />
                  Friendly Cycle Chat
                </span>
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight leading-tight">
                  Let&apos;s get to know your rhythm
                </h1>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl mx-auto lg:mx-0">
                  No boring forms here — just a quick, friendly chat so I can tailor your cycle calendar, mood insights, and wellness guides around you.
                </p>
              </div>

              <div className="bg-[var(--bg-canvas)] rounded-2xl p-4 text-xs text-[var(--text-secondary)] border border-[var(--border-chai)] flex items-center gap-3 text-left">
                <Shield className="w-5 h-5 text-[#829477] shrink-0" />
                <span>
                  <strong className="text-[var(--text-primary)]">Your comfort comes first:</strong> Tap quick replies, type your own answer, or skip anything you don&apos;t feel like sharing.
                </span>
              </div>

              <button
                onClick={startChat}
                className="w-full sm:w-auto min-w-[240px] px-8 py-3.5 rounded-[16px] bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-base shadow-sm hover:shadow-md transition-all inline-flex items-center justify-center gap-2 group cursor-pointer"
              >
                <span>Start chatting</span>
                <ArrowRight className="w-5 h-5 text-[#E6C879] group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        )}

        {/* ================= CONVERSATIONAL CHAT ASSESSMENT ================= */}
        {stage === 'chat' && activeQuestion && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left Companion Sidebar */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-[var(--bg-card)] rounded-[24px] p-5 sm:p-6 border border-[var(--border-chai)] soft-shadow-lg space-y-5">
              <div className="flex items-center gap-3.5">
                <img
                  src="/joyful_duo.png"
                  alt="Baikology companion"
                  className="w-16 h-16 object-contain shrink-0"
                />
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#829477] font-['Plus_Jakarta_Sans',sans-serif]">
                    {activeQuestion.section}
                  </span>
                  <h2 className="text-lg font-semibold text-[var(--text-primary)] font-['Fraunces',serif] leading-snug">
                    Getting to know you
                  </h2>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-secondary)] uppercase tracking-wider">
                  <span>Chat Progress</span>
                  <span>{progressPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-[var(--border-chai)]/40 rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full bg-gradient-to-r from-[#829477] via-[#354B3B] to-[#E6C879] rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleBackOne}
                  disabled={questionIndex === 0 || isTyping || isSubmitting}
                  className="flex-1 py-2 px-3 rounded-xl border border-[var(--border-chai)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)] hover:border-[#829477] disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={isTyping || isSubmitting || activeQuestion.required}
                  className="flex-1 py-2 px-3 rounded-xl border border-[var(--border-chai)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#829477] disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>
              </div>

              <button
                type="button"
                onClick={startChat}
                className="w-full py-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restart chat</span>
              </button>

              <div className="hidden lg:flex items-start gap-2.5 p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] text-[11px] text-[var(--text-secondary)] leading-relaxed">
                <Lock className="w-4 h-4 text-[#829477] shrink-0 mt-0.5" />
                <span>Everything you share stays private to your account and can be updated anytime.</span>
              </div>
            </aside>

            {/* Right Interactive Chat Box */}
            <section className="lg:col-span-8 bg-[var(--bg-card)] rounded-[28px] border border-[var(--border-chai)] soft-shadow-lg flex flex-col h-[620px] overflow-hidden">
              {/* Chat Header */}
              <div className="px-6 py-4 border-b border-[var(--border-chai)]/70 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#829477]/15 border border-[#829477]/30 p-1.5 flex items-center justify-center">
                    <img
                      src="/baikology_logo_no_bg.png"
                      alt="Baikology"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif]">
                      Baikology Friend
                    </h3>
                    <p className="text-[11px] text-[#829477] font-semibold">
                      ● Online · Listening gently
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#829477]/15 border border-[#829477]/30 text-[var(--text-primary)] font-['Plus_Jakarta_Sans',sans-serif]">
                  {activeQuestion.section}
                </span>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3.5">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 items-end ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-200`}
                    >
                      {!isUser && (
                        <div className="w-7 h-7 rounded-xl bg-[#829477]/15 border border-[#829477]/30 p-1 flex items-center justify-center shrink-0">
                          <img
                            src="/baikology_logo_no_bg.png"
                            alt="Baikology"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                      <div
                        className={`max-w-[82%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#354B3B] text-[#F7F1E6] rounded-br-xs shadow-xs font-medium'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-chai)] rounded-bl-xs'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })}

                {isTyping && (
                  <div className="flex gap-2.5 items-end justify-start">
                    <div className="w-7 h-7 rounded-xl bg-[#829477]/15 border border-[#829477]/30 p-1 flex items-center justify-center shrink-0">
                      <img
                        src="/baikology_logo_no_bg.png"
                        alt="Baikology"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="bg-[var(--bg-canvas)] border border-[var(--border-chai)] rounded-2xl rounded-bl-xs px-4 py-3 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#829477] animate-bounce" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#829477] animate-bounce [animation-delay:0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#829477] animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                )}

                {isSubmitting && (
                  <div className="flex items-center justify-center gap-2 py-3 text-xs font-semibold text-[#829477]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving your personal Baikology space...</span>
                  </div>
                )}

                {submitError && (
                  <div className="p-3.5 rounded-2xl bg-[#C77F62]/15 border border-[#C77F62]/40 text-xs text-[var(--text-primary)] flex items-center justify-between gap-3">
                    <span>{submitError}</span>
                    <button
                      type="button"
                      onClick={() => handleSubmitQuestionnaire(formData)}
                      className="px-3 py-1.5 rounded-full bg-[#354B3B] text-[#F7F1E6] font-bold shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Interactive Reply Dock */}
              {!isTyping && !isSubmitting && (
                <div className="p-4 sm:p-5 border-t border-[var(--border-chai)]/70 bg-[var(--bg-canvas)]/60 space-y-3 shrink-0">
                  {activeQuestion.type === 'single' && (
                    <div className="flex flex-wrap gap-2">
                      {activeQuestion.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleSingleAnswer(opt)}
                          className="px-3.5 py-2 rounded-full bg-[var(--bg-card)] hover:bg-[#354B3B] hover:text-[#F7F1E6] border border-[var(--border-chai)] hover:border-[#354B3B] text-xs font-semibold text-[var(--text-primary)] transition-all cursor-pointer shadow-2xs"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeQuestion.type === 'multi' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto pr-1">
                        {activeQuestion.options.map((opt) => {
                          const selected = multiSelected.includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setMultiSelected((prev) =>
                                  prev.includes(opt)
                                    ? prev.filter((item) => item !== opt)
                                    : [...prev, opt]
                                )
                              }
                              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                                selected
                                  ? 'bg-[#354B3B] border-[#354B3B] text-[#F7F1E6] shadow-xs'
                                  : 'bg-[var(--bg-card)] border-[var(--border-chai)] text-[var(--text-primary)] hover:border-[#829477]'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3 text-[#E6C879]" />}
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleMultiSubmit}
                          className="px-5 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <span>Send selected ({multiSelected.length})</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#E6C879]" />
                        </button>
                      </div>
                    </div>
                  )}

                  {activeQuestion.type === 'date' && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="date"
                        value={dateInput}
                        onChange={(e) => setDateInput(e.target.value)}
                        className="px-4 py-2 rounded-xl border border-[var(--border-chai)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#829477]"
                      />
                      <button
                        type="button"
                        onClick={() => handleDateSubmit(false)}
                        className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Send date</span>
                        <Send className="w-3.5 h-3.5 text-[#E6C879]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDateSubmit(true)}
                        className="px-4 py-2 rounded-full border border-[var(--border-chai)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Not sure, skip
                      </button>
                    </div>
                  )}

                  {(activeQuestion.type === 'text' || activeQuestion.type === 'single') && (
                    <form onSubmit={(e) => handleTextSubmit(e, false)} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder={
                          activeQuestion.type === 'text'
                            ? 'Type a quick note or hit Finish...'
                            : 'Or type your own answer here...'
                        }
                        className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl border border-[var(--border-chai)] bg-[var(--bg-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:ring-2 focus:ring-[#829477]"
                      />
                      {activeQuestion.type === 'text' ? (
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-2xl bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <span>Finish &amp; save</span>
                          <Sparkles className="w-3.5 h-3.5 text-[#E6C879]" />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={!textInput.trim()}
                          className="w-10 h-10 rounded-2xl bg-[#354B3B] hover:bg-[#2a3c2f] disabled:opacity-40 text-[#F7F1E6] flex items-center justify-center cursor-pointer shrink-0"
                          title="Send reply"
                        >
                          <Send className="w-4 h-4 text-[#E6C879]" />
                        </button>
                      )}
                    </form>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================= COMPLETION / CELEBRATION SCREEN ================= */}
        {stage === 'complete' && (
          <div className="max-w-4xl w-full mx-auto bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-12 border border-[var(--border-chai)] soft-shadow-lg text-center space-y-8 animate-in fade-in zoom-in-95 duration-300">
            <div className="relative mx-auto w-28 h-28 rounded-full bg-[#829477]/15 border border-[#829477]/30 flex items-center justify-center p-5 shadow-sm">
              <img
                src="/baikology_logo_no_bg.png"
                alt="Baikology"
                className="w-full h-full object-contain"
              />
              <div className="absolute -top-1 -right-1 bg-[var(--bg-card)] border border-[var(--border-chai)] p-1.5 rounded-full shadow-xs text-base">
                ✨
              </div>
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#829477]/15 border border-[#829477]/30 text-xs font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] uppercase tracking-wider">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#829477]" />
                Cycle profile saved
              </span>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight">
                You&apos;re all set!<br />Welcome to Baikology.
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-secondary)]">
                Thank you for chatting with us. Your private dashboard is now customized around your cycle and body needs.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-lg mx-auto text-left">
              <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                <div className="text-lg mb-1">🌿</div>
                <div className="text-xs font-bold text-[var(--text-primary)]">Your journey</div>
                <div className="text-[11px] text-[var(--text-secondary)]">At your natural tempo</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                <div className="text-lg mb-1">🔒</div>
                <div className="text-xs font-bold text-[var(--text-primary)]">Your privacy</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Secure &amp; never sold</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                <div className="text-lg mb-1">💬</div>
                <div className="text-xs font-bold text-[var(--text-primary)]">Your questions</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Clear &amp; science-grounded</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)]">
                <div className="text-lg mb-1">✨</div>
                <div className="text-xs font-bold text-[var(--text-primary)]">Your pace</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Zero streak pressure</div>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full sm:w-auto min-w-[260px] px-8 py-4 rounded-[16px] bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-base shadow-sm hover:shadow-md transition-all inline-flex items-center justify-center gap-2 group cursor-pointer"
              >
                <span>Enter Baikology</span>
                <ArrowRight className="w-5 h-5 text-[#E6C879] group-hover:translate-x-1.5 transition-transform" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
