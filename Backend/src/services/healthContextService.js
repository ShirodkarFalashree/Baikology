
const MoodLog = require('../models/MoodLog');
const { analyzeMoodLogs } = require('./moodAnalyticsService');


const MOOD_RELATED_TERMS = [
  'mood', 'sad', 'sadness', 'anxious', 'anxiety',
  'stress', 'stressed', 'emotional', 'crying',
  'irritable', 'irritability', 'overwhelmed',
  'mental health', 'feeling low', 'feelings',
];

const CYCLE_RELATED_TERMS = [
  'period', 'menstrual', 'menstruation', 'cycle',
  'pms', 'cramps', 'bleeding', 'irregular period',
];

const PREGNANCY_RELATED_TERMS = [
  'pregnancy', 'pregnant', 'trimester', 'prenatal',
  'baby', 'fetus', 'gestation', 'pregnancy symptoms',
];

const DIARY_RELATED_TERMS = [
  'diary', 'journal', 'reflection', 'feelings',
  'emotion', 'mood', 'stress', 'mental health',
];

function matchesTerms(message, terms) {
  const text = (message || '').toLowerCase();
  return terms.some((term) => text.includes(term));
}
function getTrackingAssessment(dates = []) {
  const validDates = [...new Set(
    dates
      .filter(Boolean)
      .map((date) => {
        const parsed = new Date(date);
        return Number.isNaN(parsed.getTime())
          ? null
          : parsed.toISOString().slice(0, 10);
      })
      .filter(Boolean)
  )].sort();

  const recordedDays = validDates.length;

  if (recordedDays === 0) {
    return {
      recordedDays: 0,
      trackingSpanDays: 0,
      coveragePercent: 0,
      status: 'insufficient_data',
      allowPatternAnalysis: false,
    };
  }

  const firstDate = new Date(`${validDates[0]}T00:00:00Z`);
  const lastDate = new Date(`${validDates[recordedDays - 1]}T00:00:00Z`);

  const trackingSpanDays =
    Math.round((lastDate - firstDate) / 86400000) + 1;

  const coveragePercent = Math.round(
    (recordedDays / trackingSpanDays) * 100
  );

  let status = 'insufficient_data';
  let allowPatternAnalysis = false;

  if (recordedDays >= 14 && coveragePercent >= 50) {
    status = 'meaningful_tracking_history';
    allowPatternAnalysis = true;
  } else if (recordedDays >= 7 && coveragePercent >= 40) {
    status = 'short_term_tracking_history';
    allowPatternAnalysis = true;
  } else if (recordedDays >= 3) {
    status = 'preliminary_observations';
  }

  return {
    recordedDays,
    trackingSpanDays,
    coveragePercent,
    status,
    allowPatternAnalysis,
  };
}
function getRecentDiaryEntries(messages = [], limit = 5) {
  return messages
    .filter((entry) =>
      entry.sender === 'user' &&
      typeof entry.text === 'string' &&
      entry.text.trim()
    )
    .sort(
      (a, b) =>
        new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
    )
    .slice(0, limit)
    .map((entry) => ({
      date: entry.timestamp || null,
      reflection: entry.text.trim().slice(0, 500),
      recordedMood: entry.moodContext || null,
    }));
}

function getRecentWellnessLogs(profile, limit = 7) {
  return (profile?.wellnessLogs || [])
    .filter((log) => log && log.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((log) => ({
      date: log.date,
      sleepHours: log.sleepHours,
      energyLevel: log.energyLevel,
    }));
}

async function buildPersonalHealthContext(user, userMessage) {
  if (!user?._id) return null;

  const message = (userMessage || '').toLowerCase();

  const context = {
    profile: {
      lifeStage: user.lifeStage || null,
      age: user.age || null,
    },
    mood: null,
    diary: null,
    menstrualHealth: null,
    pregnancy: null,
  };

  const needsMood = matchesTerms(message, MOOD_RELATED_TERMS);
  const needsCycle = matchesTerms(message, CYCLE_RELATED_TERMS);
  const needsPregnancy = matchesTerms(message, PREGNANCY_RELATED_TERMS);
  const needsDiary = matchesTerms(message, DIARY_RELATED_TERMS);

  const needsPersonalHistory =
    needsMood || needsCycle || needsPregnancy || needsDiary;

  if (!needsPersonalHistory) {
    return context;
  }

  const moodLogs = await MoodLog.find({ user: user._id })
    .sort({ date: -1 })
    .limit(30)
    .lean();

  // Match the existing application's legacy fallback behaviour.
  const effectiveMoodLogs =
    moodLogs.length > 0
      ? moodLogs
      : (user.moodLogs || []).slice(-30);

  if (needsMood && effectiveMoodLogs.length > 0) {
  const trackingAssessment = getTrackingAssessment(
    effectiveMoodLogs.map((log) => log.date)
  );

  context.mood = {
    trackingAssessment,

    analytics: trackingAssessment.allowPatternAnalysis
      ? analyzeMoodLogs(effectiveMoodLogs)
      : null,

    recentCheckIns: effectiveMoodLogs.slice(0, 7).map((log) => ({
      date: log.date,
      mood: log.label,
      note: (log.note || '').slice(0, 300),
    })),
  };
}

  if (needsDiary) {
  const diaryEntries = getRecentDiaryEntries(
    user.diaryMessages || [],
    30
  );

  context.diary = {
    trackingAssessment: getTrackingAssessment(
      diaryEntries.map((entry) => entry.date)
    ),
    recentUserReflections: diaryEntries.slice(0, 5),
  };
}

  if (needsCycle) {
    const questionnaire = user.questionnaire || {};

    context.menstrualHealth = {
      startedMenstruating: questionnaire.startedMenstruating || null,
      lastPeriodDate: questionnaire.lastPeriodDate || null,
      cycleRegularity: questionnaire.cycleRegularity || null,
      periodDuration: questionnaire.periodDuration || null,
      periodSymptoms: questionnaire.periodSymptoms || [],
      moodChanges: questionnaire.moodChanges || [],
      diagnosedConditions: questionnaire.diagnosedConditions || [],
      hormonalMedication: questionnaire.hormonalMedication || null,
    };
  }

  if (needsPregnancy && user.pregnancyProfile?.isCompleted) {
    context.pregnancy = {
      profileCompleted: true,
      wellnessHistory: getRecentWellnessLogs(user.pregnancyProfile),
    };
  }

  return context;
}

module.exports = { buildPersonalHealthContext };
