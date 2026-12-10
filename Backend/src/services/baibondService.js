const PartnerConnection = require('../models/PartnerConnection');
const PartnerNotification = require('../models/PartnerNotification');
const BaiBondInsight = require('../models/BaiBondInsight');
const MoodLog = require('../models/MoodLog');

const SAME_INTENT_COOLDOWN_MS = 15 * 60 * 1000; // 15 min cooldown for the same intent
const DISTINCT_INTENT_COOLDOWN_MS = 15 * 1000; // 15 sec anti-burst for distinct new insights
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 min duplicate suppression for identical fingerprint
const MIN_CONFIDENCE_THRESHOLD = 0.70;

const VALID_INTENT_CODES = new Set([
  'SWEET_CRAVING',
  'FOOD_CRAVING',
  'COMFORT_NEEDED',
  'STRESS',
  'SADNESS',
  'ANXIETY',
  'FATIGUE',
  'PERIOD_DISCOMFORT',
  'PHYSICAL_PAIN',
  'HAPPY',
  'LONELINESS',
]);

/**
 * Resolves a safe display name from an authenticated user object.
 * Returns null if no real name is available (never invents or hardcodes a name).
 */
function resolveUserDisplayName(user) {
  if (!user) return null;
  const raw = (user.name || user.questionnaire?.preferredName || '').trim();
  if (!raw) return null;
  const firstWord = raw.split(/\s+/)[0];
  return firstWord || raw;
}

/**
 * Builds a warm, privacy-safe, personalized partner notification using the user's actual name
 * (or neutral wording if no name is available — never generic "Your girl" / "Your partner").
 */
function buildPersonalizedNotification(intentCode, displayName = null, item = null) {
  const name = displayName && String(displayName).trim() ? String(displayName).trim() : null;

  switch (intentCode) {
    case 'SWEET_CRAVING': {
      const treatHint =
        item && !['something sweet', 'sweet', 'dessert', 'sugar', 'sugary'].includes(item.toLowerCase())
          ? ` Maybe surprise ${name ? 'her' : 'with'} ${item === 'chocolate' ? 'her favourite chocolate' : `some ${item}`}.`
          : ' Maybe surprise her with her favourite treat.';
      return {
        partnerTitle: 'Sweet Craving Alert',
        partnerNotification: name
          ? `${name} is craving something sweet today!${treatHint} 🍫`
          : `There's a sweet tooth craving today! A little chocolate surprise could brighten the day. 🍫`,
        suggestedAction: item ? `Surprise with ${item}.` : 'Bring a favourite sweet treat.',
      };
    }
    case 'FOOD_CRAVING': {
      const food = item || 'a favourite meal';
      return {
        partnerTitle: 'Craving Alert',
        partnerNotification: name
          ? `${name} is craving ${food} today! Maybe surprise her with her favourite treat. 🥡`
          : `A craving for ${food} came up today! A thoughtful meal surprise could make the day. 🥡`,
        suggestedAction: `Surprise with ${food}.`,
      };
    }
    case 'COMFORT_NEEDED':
      return {
        partnerTitle: 'Sweet Care Idea',
        partnerNotification: name
          ? `${name} could use a little extra warmth and comfort today. A small thoughtful gesture might make her smile. 🌷`
          : `A little extra warmth and comfort would mean a lot today. 🌷`,
        suggestedAction: 'Offer warm comfort or a small thoughtful gesture.',
      };
    case 'STRESS':
      return {
        partnerTitle: 'Care Suggestion',
        partnerNotification: name
          ? `${name} seems a little stressed today. Maybe check in on her and remind her to take a breather. 💗`
          : `Today feels a bit stressful. A gentle check-in and reminder to take a breather could help. 💗`,
        suggestedAction: 'Check in warmly and listen without rushing to fix everything.',
      };
    case 'SADNESS':
      return {
        partnerTitle: 'Emotional Wellbeing Hint',
        partnerNotification: name
          ? `${name} could use a little extra love today. A thoughtful message might brighten her day. 🌷`
          : `A little extra love and a thoughtful message could really brighten today. 🌷`,
        suggestedAction: 'Send a warm, reassuring message.',
      };
    case 'ANXIETY':
      return {
        partnerTitle: 'Emotional Wellbeing Hint',
        partnerNotification: name
          ? `${name} might be feeling a little anxious today. A calm, reassuring check-in could mean a lot. 🤍`
          : `A calm, reassuring check-in could mean a lot today. 🤍`,
        suggestedAction: 'Offer calm reassurance and gentle presence.',
      };
    case 'FATIGUE':
      return {
        partnerTitle: 'Care Suggestion',
        partnerNotification: name
          ? `${name} seems low on energy today. Maybe encourage her to rest and take things slowly. 🌸`
          : `Energy seems low today. Encouraging rest and taking things slowly could help. 🌸`,
        suggestedAction: 'Encourage rest and help take something off the plate.',
      };
    case 'PERIOD_DISCOMFORT':
      return {
        partnerTitle: 'Care Suggestion',
        partnerNotification: name
          ? `${name} is experiencing some period discomfort. A little patience, warmth and support could mean a lot. 💗`
          : `Some cycle discomfort came up today. Patience, warmth and support could mean a lot. 💗`,
        suggestedAction: 'Offer warm comfort, tea, or a heating pad.',
      };
    case 'PHYSICAL_PAIN':
      return {
        partnerTitle: 'Care Suggestion',
        partnerNotification: name
          ? `${name} isn't feeling physically at her best today. A little extra care and comfort could help. 🍵`
          : `Not feeling physically at 100% today. A little extra care and comfort could help. 🍵`,
        suggestedAction: 'Check in gently and offer practical comfort.',
      };
    case 'LONELINESS':
      return {
        partnerTitle: 'Emotional Wellbeing Hint',
        partnerNotification: name
          ? `${name} might appreciate some extra attention today. Check in and spend some quality time together. ❤️`
          : `Some extra attention and quality time together would be appreciated today. ❤️`,
        suggestedAction: 'Check in warmly and spend quality time together.',
      };
    case 'HAPPY':
      return {
        partnerTitle: 'Bright Mood Update',
        partnerNotification: name
          ? `${name} is feeling happy today! Celebrate the little moments with her. ✨`
          : `Good energy today! Celebrate the little moments together. ✨`,
        suggestedAction: 'Celebrate the good mood together.',
      };
    default:
      return {
        partnerTitle: 'Care Suggestion',
        partnerNotification: name
          ? `${name} might appreciate a warm check-in today. 💗`
          : `A warm check-in could mean a lot today. 💗`,
        suggestedAction: 'Send a thoughtful check-in.',
      };
  }
}

function parsePeriodDuration(durationStr) {
  if (!durationStr) return 5;
  if (durationStr.includes('1–2') || durationStr.includes('1-2')) return 2;
  if (durationStr.includes('3–4') || durationStr.includes('3-4')) return 4;
  if (durationStr.includes('5–6') || durationStr.includes('5-6')) return 5;
  if (durationStr.includes('7+')) return 7;
  return 5;
}

function parseCycleLength(regularityStr) {
  if (!regularityStr) return 28;
  if (regularityStr.includes('Slightly irregular')) return 29;
  if (regularityStr.includes('Very irregular')) return 30;
  return 28;
}

function formatDate(date) {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
/**
 * Reads only structured mood labels from the last 7 calendar days.
 * Called only when both shareMood and shareAIHints are enabled.
 * Never reads private mood notes.
 */
async function getSharedMoodPattern(girlId) {
  try {
    const today = new Date();
    const endDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');

    const start = new Date(today);
    start.setDate(start.getDate() - 6);

    const startDate = [
      start.getFullYear(),
      String(start.getMonth() + 1).padStart(2, '0'),
      String(start.getDate()).padStart(2, '0'),
    ].join('-');

    const moodLogs = await MoodLog.find({
      user: girlId,
      date: { $gte: startDate, $lte: endDate },
    })
      .select('date label -_id')
      .sort({ date: 1 })
      .lean();

    // Avoid drawing conclusions from insufficient check-ins.
    if (moodLogs.length < 3) {
      return { pattern: 'insufficient_data', entries: moodLogs.length };
    }

    const lowCount = moodLogs.filter((log) =>
      ['Low', 'Overwhelmed'].includes(log.label)
    ).length;

    const happyCount = moodLogs.filter(
      (log) => log.label === 'Happy'
    ).length;

    const threshold = Math.ceil(moodLogs.length * 0.6);

    if (lowCount >= 3 && lowCount >= threshold) {
      return { pattern: 'repeated_low_mood', entries: moodLogs.length };
    }

    if (happyCount >= 3 && happyCount >= threshold) {
      return { pattern: 'consistently_happy', entries: moodLogs.length };
    }

    return { pattern: 'mixed', entries: moodLogs.length };
  } catch (error) {
    console.warn('[BaiBond] Mood pattern lookup failed:', error.message);
    return { pattern: 'unavailable', entries: 0 };
  }
}

/**
 * Reuses Baikology's biological cycle calculation logic on the backend,
 * strictly filtered by the girl's explicit sharing permissions.
 */
function calculateSharedCycleInfo(questionnaire = {}, permissions = {}) {
  const shareCycle = Boolean(permissions?.shareCycle);
  const sharePeriodDate = Boolean(permissions?.sharePeriodDate);

  if (!shareCycle && !sharePeriodDate) {
    return {
      shared: false,
      shareCycle: false,
      sharePeriodDate: false,
    };
  }

  const lastPeriodDateStr = questionnaire?.lastPeriodDate || '';
  if (!lastPeriodDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(lastPeriodDateStr)) {
    return {
      shared: true,
      hasCycleData: false,
      shareCycle,
      sharePeriodDate,
      message: 'She has not logged a period start date yet.',
    };
  }

  const bleedDuration = parsePeriodDuration(questionnaire?.periodDuration);
  const cycleLength = parseCycleLength(questionnaire?.cycleRegularity);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [year, month, day] = lastPeriodDateStr.split('-').map(Number);
  const lastPeriodDate = new Date(year, month - 1, day);
  lastPeriodDate.setHours(0, 0, 0, 0);

  const diffDays = Math.floor((today.getTime() - lastPeriodDate.getTime()) / 86400000);

  let cycleDay = 1;
  let currentCycleStart = new Date(lastPeriodDate);

  if (diffDays >= 0) {
    const cycleIndex = Math.floor(diffDays / cycleLength);
    cycleDay = (diffDays % cycleLength) + 1;
    currentCycleStart = new Date(lastPeriodDate.getTime() + cycleIndex * cycleLength * 86400000);
  }

  const nextPeriodDate = new Date(currentCycleStart.getTime() + cycleLength * 86400000);
  const daysUntilNextPeriod = Math.max(
    1,
    Math.ceil((nextPeriodDate.getTime() - today.getTime()) / 86400000)
  );

  let phase = 'follicular';
  let phaseName = 'Follicular Phase';
  let simpleExplanation =
    'Her energy and mental clarity are gradually rising. It is often a great time for plans, light adventures, and shared projects.';
  let phaseColor = '#2C6336';
  let phaseBg = '#DDF3DE';

  if (cycleDay <= bleedDuration) {
    phase = 'menstrual';
    phaseName = 'Menstrual Phase';
    simpleExplanation =
      'Her body is resting and recharging. Warm comfort, patience, and taking a little extra off her plate go a long way right now.';
    phaseColor = '#9F1239';
    phaseBg = '#F9DDE5';
  } else if (cycleDay >= cycleLength - 16 && cycleDay <= cycleLength - 12) {
    phase = 'ovulatory';
    phaseName = 'Ovulatory Window';
    simpleExplanation =
      'She may feel more expressive, energetic, and social right now. Great time for quality conversation or a fun date.';
    phaseColor = '#826500';
    phaseBg = '#FFF0B8';
  } else if (cycleDay > cycleLength - 12) {
    phase = 'luteal';
    phaseName = 'Luteal Phase';
    simpleExplanation =
      'Her pace naturally slows down as her body winds down the cycle. Cozy evenings, reassurance, and gentle listening are especially appreciated.';
    phaseColor = '#6B21A8';
    phaseBg = '#F3E8FF';
  }

  const result = {
    shared: true,
    hasCycleData: true,
    shareCycle,
    sharePeriodDate,
  };

  if (shareCycle) {
    result.phase = phase;
    result.phaseName = phaseName;
    result.cycleDay = cycleDay;
    result.cycleLength = cycleLength;
    result.simpleExplanation = simpleExplanation;
    result.phaseColor = phaseColor;
    result.phaseBg = phaseBg;
  }

  if (sharePeriodDate) {
    result.nextPeriodDateFormatted = formatDate(nextPeriodDate);
    result.daysUntilNextPeriod = daysUntilNextPeriod;
  }

  return result;
}

/**
 * Checks if a message is a joke, hypothetical, past experience, negated, or third-person statement
 */
function detectNonActionableNature(text = '', displayName = null) {
  const lower = text.toLowerCase().trim();
  if (
    lower.includes('just kidding') ||
    /\bjk\b/.test(lower) ||
    lower.includes('joking') ||
    (lower.includes('lol') && lower.includes('not really'))
  ) {
    return 'joke';
  }
  if (
    lower.includes('imagine if') ||
    lower.includes('what if i') ||
    lower.includes('hypothetically') ||
    lower.includes('in a parallel universe')
  ) {
    return 'hypothetical';
  }
  if (
    lower.includes('last year') ||
    lower.includes('last month') ||
    lower.includes('when i was a kid') ||
    lower.includes('used to crave') ||
    lower.includes('used to love')
  ) {
    return 'past_experience';
  }

  // Negation check (e.g. "I don't want anything sweet", "not craving chocolate", "no desire for cake")
  if (
    /\b(don'?t|do not|didn'?t|did not|not|never|no|hardly|neither|wouldn'?t|cannot|can'?t)\s+(?:really\s+)?(?:want|wanna|crave|craving|need|feel like|feeling|like|in the mood for|have any desire for)\b/i.test(
      lower
    ) ||
    /\bnot\s+(?:feeling\s+)?(?:stressed|sad|anxious|lonely|tired|exhausted|happy|in pain)\b/i.test(lower)
  ) {
    return 'negated';
  }

  // Third-person subject check (e.g. "Shravani is craving something sweet", "My friend wants chocolate")
  // Only block if there is NO first-person pronoun ("I", "I'm", "I've", "me", "my") as the speaker's subject
  const hasFirstPersonSubject = /\b(i|i'?m|i'?ve|i'?d|i'?ll|me|my|myself)\b/i.test(text);
  const thirdPersonStart =
    /^(?:[A-Z][a-z]+|my\s+(?:friend|sister|brother|mom|mother|dad|cousin|roommate|colleague|partner)|she|he|they)\s+(?:is|are|was|were|wants|want|craves|craving|needs|need|feels|feeling|seems|has|had)\b/i.test(
      text.trim()
    );
  if (thirdPersonStart && !hasFirstPersonSubject) {
    return 'third_person';
  }
  // Even if displayName is mentioned in third person without first-person pronouns
  if (displayName && new RegExp(`^${displayName}\\s+(?:is|wants|craves|feels|needs)\\b`, 'i').test(text.trim()) && !hasFirstPersonSubject) {
    return 'third_person';
  }

  return 'genuine_current';
}

/**
 * Semantic rule-based intent extractor fallback (used when Groq is unavailable/offline)
 */
function analyzeInsightLocally(userMessage = '', displayName = null) {
  const raw = (userMessage || '').trim();
  const text = raw.toLowerCase();

  if (raw.length < 10) {
    return {
      hasActionableInsight: false,
      statementNature: 'ambiguous',
      insightType: 'none',
      intentCode: 'NONE',
      detectedIntent: 'Too brief',
      item: null,
      confidence: 0.2,
    };
  }

  const nature = detectNonActionableNature(raw, displayName);
  if (nature !== 'genuine_current') {
    return {
      hasActionableInsight: false,
      statementNature: nature,
      insightType: 'none',
      intentCode: 'NONE',
      detectedIntent: `Non-actionable (${nature})`,
      item: null,
      confidence: 0.25,
    };
  }

  // 1. SWEET_CRAVING (semantic expressions: craving/wanna/want/need/feel like/could go for/wish I had + sweet/chocolate/dessert/ice cream/cake/sugary...)
  const sweetItems = [
    'chocolate', 'ice cream', 'cake', 'brownie', 'brownies', 'dessert', 'cupcake',
    'donut', 'doughnut', 'cookie', 'cookies', 'pastry', 'mithai', 'gulab jamun',
    'rasmalai', 'kheer', 'jalebi', 'sweet', 'sweets', 'sugary', 'candy', 'gelato', 'waffle',
  ];
  const desireSignal =
    /\b(crav(?:e|ing)|wanna|want(?:ing)?|need(?:ing)?|wish i had|could (?:really )?go for|feel like(?: eating| having)?|in the mood for|dying for|hungry for|hankering for|sweet tooth)\b/i.test(
      text
    );
  const matchedSweet = sweetItems.find((s) => new RegExp(`\\b${s.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text));
  if (desireSignal && (matchedSweet || /\bsomething\s+sweet\b|\bsugary\b|\bsweet\s+treat\b/i.test(text))) {
    const sweetItem = matchedSweet || 'something sweet';
    const notif = buildPersonalizedNotification('SWEET_CRAVING', displayName, sweetItem);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'craving',
      intentCode: 'SWEET_CRAVING',
      detectedIntent: 'SWEET_CRAVING',
      item: sweetItem,
      confidence: 0.92,
      emotionalContext: 'Seeking a sweet comfort treat',
      ...notif,
    };
  }

  // 2. FOOD_CRAVING (savory/meal/drink cravings)
  const cravingMatch = text.match(
    /(?:craving|really want|wanna have|wanna eat|could (?:really )?go for|dying for|in the mood for|feel like eating|feel like having|want to eat|want some|hungry for)\s+(?:some\s+)?([a-z\s]{3,32}?)(?:[.,!?]| right now| today| tonight| so bad| that would|$)/i
  );
  if (cravingMatch && cravingMatch[1]) {
    const item = cravingMatch[1].trim();
    if (item && !['to cry', 'to sleep', 'attention', 'space', 'a hug', 'comfort', 'rest'].includes(item)) {
      const notif = buildPersonalizedNotification('FOOD_CRAVING', displayName, item);
      return {
        hasActionableInsight: true,
        statementNature: 'genuine_current',
        insightType: 'craving',
        intentCode: 'FOOD_CRAVING',
        detectedIntent: 'FOOD_CRAVING',
        item,
        confidence: 0.89,
        emotionalContext: 'Seeking comfort food',
        ...notif,
      };
    }
  }

  const knownSavoryCravings = [
    'chinese food', 'pizza', 'momos', 'boba', 'iced coffee', 'coffee',
    'pasta', 'sushi', 'biryani', 'pani puri', 'fries', 'burger', 'noodles', 'chai', 'tea',
  ];
  if (desireSignal) {
    const matched = knownSavoryCravings.find((k) => new RegExp(`\\b${k.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text));
    if (matched) {
      const notif = buildPersonalizedNotification('FOOD_CRAVING', displayName, matched);
      return {
        hasActionableInsight: true,
        statementNature: 'genuine_current',
        insightType: 'craving',
        intentCode: 'FOOD_CRAVING',
        detectedIntent: 'FOOD_CRAVING',
        item: matched,
        confidence: 0.87,
        emotionalContext: 'Seeking comfort food',
        ...notif,
      };
    }
  }

  // 3. PERIOD_DISCOMFORT
  if (/\b(period\s+cramps?|cramps?\s+are|menstrual\s+pain|period\s+pain|bloating|period\s+discomfort|bleeding\s+heavy|pms\s+pain)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('PERIOD_DISCOMFORT', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'need',
      intentCode: 'PERIOD_DISCOMFORT',
      detectedIntent: 'PERIOD_DISCOMFORT',
      item: null,
      confidence: 0.88,
      emotionalContext: 'Experiencing cycle discomfort',
      ...notif,
    };
  }

  // 4. PHYSICAL_PAIN
  if (/\b(headache|migraine|back\s+hurts|backache|body\s+ache|stomach\s+hurts|in\s+pain|sore)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('PHYSICAL_PAIN', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'need',
      intentCode: 'PHYSICAL_PAIN',
      detectedIntent: 'PHYSICAL_PAIN',
      item: null,
      confidence: 0.85,
      emotionalContext: 'Experiencing physical discomfort',
      ...notif,
    };
  }

  // 5. COMFORT_NEEDED / Explicit wish
  if (
    /\b(wish someone|need a hug|want a hug|need comfort|be pampered|bring me flowers|bouquet|roses)\b/i.test(text)
  ) {
    const notif = buildPersonalizedNotification('COMFORT_NEEDED', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'need',
      intentCode: 'COMFORT_NEEDED',
      detectedIntent: 'COMFORT_NEEDED',
      item: text.includes('flower') ? 'flowers' : null,
      confidence: 0.88,
      emotionalContext: 'Seeking warmth and comfort',
      ...notif,
    };
  }

  // 6. LONELINESS
  if (/\b(lonely|feel so alone|feeling alone|nobody understands|no one understands|miss him|miss you)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('LONELINESS', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'need',
      intentCode: 'LONELINESS',
      detectedIntent: 'LONELINESS',
      item: null,
      confidence: 0.88,
      emotionalContext: 'Feeling lonely',
      ...notif,
    };
  }

  // 7. ANXIETY
  if (/\b(anxious|anxiety|panic|panicking|overthinking|nervous|worried sick|spiraling)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('ANXIETY', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      intentCode: 'ANXIETY',
      detectedIntent: 'ANXIETY',
      item: null,
      confidence: 0.86,
      emotionalContext: 'Feeling anxious',
      ...notif,
    };
  }

  // 8. STRESS
  if (/\b(stressed|stressful|overwhelmed|frustrating|burnout|too much on my plate|bad day at work|deadline)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('STRESS', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      intentCode: 'STRESS',
      detectedIntent: 'STRESS',
      item: null,
      confidence: 0.86,
      emotionalContext: 'Feeling stressed or overwhelmed',
      ...notif,
    };
  }

  // 9. SADNESS
  if (/\b(sad|crying|want to cry|tearful|heartbroken|feeling down|miserable|low today|heavy heart)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('SADNESS', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      intentCode: 'SADNESS',
      detectedIntent: 'SADNESS',
      item: null,
      confidence: 0.86,
      emotionalContext: 'Feeling sad or low',
      ...notif,
    };
  }

  // 10. FATIGUE
  if (/\b(exhausted|drained|no energy|so tired|worn out|running on empty|tiring day|fatigued)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('FATIGUE', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      intentCode: 'FATIGUE',
      detectedIntent: 'FATIGUE',
      item: null,
      confidence: 0.85,
      emotionalContext: 'Low on energy',
      ...notif,
    };
  }

  // 11. HAPPY
  if (/\b(really happy|so happy|feeling happy|got the job|amazing news|best day|excited|over the moon|feeling great)\b/i.test(text)) {
    const notif = buildPersonalizedNotification('HAPPY', displayName);
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      intentCode: 'HAPPY',
      detectedIntent: 'HAPPY',
      item: null,
      confidence: 0.85,
      emotionalContext: 'Positive & excited',
      ...notif,
    };
  }

  return {
    hasActionableInsight: false,
    statementNature: 'ambiguous',
    insightType: 'none',
    intentCode: 'NONE',
    detectedIntent: 'No clear actionable insight',
    item: null,
    confidence: 0.35,
  };
}

/**
 * Structured Background AI Intelligence Layer (runs separately from Dear Diary reply).
 * Performs semantic intent classification and formats personalized, privacy-safe notifications.
 */
async function analyzeDiaryConversationInsight(userMessage = '', chatHistory = [], displayName = null) {
  const trimmed = (userMessage || '').trim();
  if (trimmed.length < 10) {
    return {
      hasActionableInsight: false,
      statementNature: 'ambiguous',
      insightType: 'none',
      intentCode: 'NONE',
      detectedIntent: 'Too short',
      item: null,
      confidence: 0.1,
    };
  }

  // Pre-screen non-actionable statements (negations, jokes, hypotheticals, third-person statements)
  const preNature = detectNonActionableNature(trimmed, displayName);
  if (preNature !== 'genuine_current') {
    return {
      hasActionableInsight: false,
      statementNature: preNature,
      insightType: 'none',
      intentCode: 'NONE',
      detectedIntent: `Non-actionable (${preNature})`,
      item: null,
      confidence: 0.2,
    };
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return analyzeInsightLocally(trimmed, displayName);
  }

  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
  const systemPrompt = `You are Baikology's semantic intent classifier for BaiBond.
Understand conversational language, slang, spelling variations, and sentence meaning — NOT just exact keywords.

CANONICAL INTENT CODES:
- "SWEET_CRAVING": Desiring sweets/dessert right now (e.g., "I really wanna have something sweet", "I want chocolate", "could really go for ice cream", "I want cake", "need something sugary").
- "FOOD_CRAVING": Desiring savory food, meals, or drinks right now (e.g., "craving momos", "wanna eat pizza").
- "COMFORT_NEEDED": Seeking warmth, hugs, pampering, or a thoughtful gesture (e.g., "wish someone would bring me flowers").
- "STRESS": Feeling stressed, overwhelmed, pressured, or frustrated.
- "SADNESS": Feeling sad, down, tearful, or heartbroken.
- "ANXIETY": Feeling anxious, nervous, worried, or overthinking.
- "FATIGUE": Feeling exhausted, drained, or low on energy.
- "PERIOD_DISCOMFORT": Experiencing period cramps, bloating, or cycle discomfort.
- "PHYSICAL_PAIN": Experiencing headache, body ache, or physical pain.
- "LONELINESS": Feeling lonely, alone, or needing connection.
- "HAPPY": Feeling happy, excited, or celebrating good news.
- "NONE": Neutral, negated, third-person, hypothetical, joke, or past experience.

CRITICAL CONTEXT RULES:
1. NEGATIONS MUST NOT TRIGGER: "I don't want anything sweet" or "not craving chocolate" -> "hasActionableInsight": false, "intentCode": "NONE", "statementNature": "negated".
2. THIRD-PERSON MUST NOT TRIGGER: "Shravani is craving something sweet" (talking about someone else in third person rather than first person "I/me/my") -> "hasActionableInsight": false, "intentCode": "NONE", "statementNature": "third_person".
3. Do NOT classify every mention of chocolate/food as a craving — check if the speaker actually desires it right now.
4. Distinguish genuine current states from jokes, hypotheticals, or past experiences.

Respond ONLY with valid JSON:
{
  "hasActionableInsight": boolean,
  "statementNature": "genuine_current" | "negated" | "third_person" | "hypothetical" | "joke" | "past_experience" | "ambiguous",
  "insightType": "emotional_state" | "craving" | "preference" | "need" | "explicit_wish" | "none",
  "intentCode": "SWEET_CRAVING" | "FOOD_CRAVING" | "COMFORT_NEEDED" | "STRESS" | "SADNESS" | "ANXIETY" | "FATIGUE" | "PERIOD_DISCOMFORT" | "PHYSICAL_PAIN" | "LONELINESS" | "HAPPY" | "NONE",
  "item": "specific item like chocolate or Chinese food, or null",
  "confidence": number between 0 and 1,
  "emotionalContext": "short privacy-safe summary"
}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    let response;
    try {
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: trimmed.slice(0, 900) },
          ],
          temperature: 0.15,
          max_tokens: 260,
          response_format: { type: 'json_object' },
        }),
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return analyzeInsightLocally(trimmed, displayName);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent) {
      return analyzeInsightLocally(trimmed, displayName);
    }

    const parsed = JSON.parse(rawContent);
    if (!parsed || typeof parsed.hasActionableInsight !== 'boolean') {
      return analyzeInsightLocally(trimmed, displayName);
    }

    const intentCode = VALID_INTENT_CODES.has(parsed.intentCode) ? parsed.intentCode : 'NONE';
    if (!parsed.hasActionableInsight || intentCode === 'NONE' || parsed.statementNature !== 'genuine_current') {
      return {
        ...parsed,
        hasActionableInsight: false,
        intentCode: 'NONE',
        detectedIntent: parsed.detectedIntent || 'No actionable insight',
      };
    }

    const notif = buildPersonalizedNotification(intentCode, displayName, parsed.item || null);
    return {
      ...parsed,
      intentCode,
      detectedIntent: intentCode,
      ...notif,
    };
  } catch (err) {
    return analyzeInsightLocally(trimmed, displayName);
  }
}

/**
 * Background pipeline triggered after a girl chats with Dear Diary.
 * - Does not interrupt or slow down Dear Diary's response.
 * - Applies confidence filtering, duplicate detection (24h), and cooldowns.
 * - Stores insights in BaiBondInsight and sends PartnerNotification only if shareAIHints is ON.
 */
async function processDearDiaryForBaiBond(girlUser, userMessage, chatHistory = []) {
  try {
    if (!girlUser || (girlUser.role && girlUser.role !== 'girl')) return null;

    const displayName = resolveUserDisplayName(girlUser);
    const analysis = await analyzeDiaryConversationInsight(userMessage, chatHistory, displayName);

    if (
      !analysis?.hasActionableInsight ||
      analysis.statementNature !== 'genuine_current' ||
      analysis.insightType === 'none' ||
      typeof analysis.confidence !== 'number' ||
      analysis.confidence < MIN_CONFIDENCE_THRESHOLD
    ) {
      return null;
    }

    const intentKey = (analysis.intentCode || analysis.detectedIntent || analysis.insightType || 'general')
      .toLowerCase()
      .trim();
    const fingerprint = `${analysis.insightType}:${intentKey}`;

    // Duplicate detection within cooldown window
    const duplicateCutoff = new Date(Date.now() - DUPLICATE_WINDOW_MS);
    const existingDuplicate = await BaiBondInsight.findOne({
      girlId: girlUser._id,
      fingerprint,
      createdAt: { $gte: duplicateCutoff },
      status: { $ne: 'revoked' },
    });

    if (existingDuplicate) {
      return null;
    }

    const connection = await PartnerConnection.findOne({
      girlId: girlUser._id,
      status: 'accepted',
    });


    // Only notify when the connection is active and AI hints are explicitly enabled.
    let canNotifyPartner = Boolean(
      connection && connection.permissions?.shareAIHints
    );

    const currentEmotionKey =
      analysis.intentCode ||
      analysis.detectedIntent ||
      analysis.insightType ||
      'general';

    let notificationTitle = analysis.partnerTitle || 'Care Suggestion';
    let notificationMessage = analysis.partnerNotification;
    let suggestedAction = analysis.suggestedAction || '';

    // Use mood history only when BOTH permissions are enabled.
    if (canNotifyPartner && connection.permissions?.shareMood) {
      const moodPattern = await getSharedMoodPattern(girlUser._id);

      // Refine emotional support suggestions only.
      if (
        moodPattern.pattern === 'repeated_low_mood' &&
        ['emotional_state', 'need'].includes(analysis.insightType)
      ) {
        notificationTitle = 'A Little Extra Care';

        notificationMessage =
          'She may appreciate some extra care after a few emotionally demanding days. A gentle check-in could mean a lot.';

        suggestedAction =
          'Check in warmly, listen without judgment, and offer some time to relax.';
      } else if (
        moodPattern.pattern === 'consistently_happy' &&
        analysis.insightType === 'emotional_state'
      ) {
        notificationTitle = 'Keep the Good Moments Going';

        notificationMessage =
          'She has been having some positive days. Celebrate the little things and enjoy some quality time together.';

        suggestedAction =
          'Ask what has been making her happy and celebrate it together.';
      }
    }

    // Preserve the existing cooldown behavior.
    if (canNotifyPartner && connection.lastHintSentAt) {
      const elapsed =
        Date.now() - new Date(connection.lastHintSentAt).getTime();

      const isSameIntent =
        connection.lastHintEmotion === currentEmotionKey;

      const requiredCooldown = isSameIntent
        ? SAME_INTENT_COOLDOWN_MS
        : DISTINCT_INTENT_COOLDOWN_MS;

      if (elapsed < requiredCooldown) {
        canNotifyPartner = false;
      }
    }

    let notification = null;

    if (canNotifyPartner) {
      const notifType =
        analysis.insightType === 'emotional_state' ||
        analysis.insightType === 'need'
          ? 'emotional_wellbeing_hint'
          : 'care_suggestion';

      notification = await PartnerNotification.create({
        recipientId: connection.partnerId,
        connectionId: connection._id,
        type: notifType,
        title: notificationTitle,
        message: notificationMessage,
        suggestedAction,
      });

      await PartnerConnection.findByIdAndUpdate(connection._id, {
        $set: {
          lastHintSentAt: new Date(),
          lastHintEmotion: currentEmotionKey,
        },
      });
    }

    // Store structured insight in MongoDB (girl can review & revoke anytime)
    const insightDoc = await BaiBondInsight.create({
      girlId: girlUser._id,
      connectionId: connection?._id || null,
      partnerId: connection?.partnerId || null,
      insightType: analysis.insightType,
      detectedIntent: analysis.detectedIntent,
      item: analysis.item || null,
      confidence: analysis.confidence,
      emotionalContext: analysis.emotionalContext || '',
      suggestedAction,
      partnerTitle: notificationTitle,
partnerNotification: notificationMessage,
      fingerprint,
      status: notification ? 'shared' : 'held_private',
      notificationId: notification?._id || null,
    });

    return { insight: insightDoc, notification };
  } catch (err) {
    console.warn('[BaiBond] Background insight note:', err.message);
    return null;
  }
}

/**
 * Generates sample preview hints for the girl before she enables sharing
 */
function getHintPreviews(displayName = null) {
  const sweetPreview = buildPersonalizedNotification('SWEET_CRAVING', displayName, 'chocolate');
  const comfortPreview = buildPersonalizedNotification('COMFORT_NEEDED', displayName);
  const stressPreview = buildPersonalizedNotification('STRESS', displayName);
  return [
    {
      scenario: 'When you mention a sweet craving (e.g. chocolate)',
      title: sweetPreview.partnerTitle,
      message: sweetPreview.partnerNotification,
      suggestedAction: sweetPreview.suggestedAction,
    },
    {
      scenario: 'When you express needing comfort or a thoughtful gesture',
      title: comfortPreview.partnerTitle,
      message: comfortPreview.partnerNotification,
      suggestedAction: comfortPreview.suggestedAction,
    },
    {
      scenario: 'When you feel stressed or overwhelmed',
      title: stressPreview.partnerTitle,
      message: stressPreview.partnerNotification,
      suggestedAction: stressPreview.suggestedAction,
    },
  ];
}

/**
 * Generates personalized support suggestions for the Partner Dashboard
 */
function getPartnerSupportSuggestions(cycleInfo = {}) {
  const suggestions = [
    {
      icon: '🌷',
      title: 'Send her flowers',
      text: 'A small unexpected gesture reminds her she is on your mind.',
    },
    {
      icon: '💬',
      title: 'Ask how her day went',
      text: 'Show genuine curiosity about her day without rushing the conversation.',
    },
    {
      icon: '🎧',
      title: 'Listen without trying to solve everything',
      text: 'Sometimes she just wants to be heard and understood, not fixed.',
    },
    {
      icon: '🍫',
      title: 'Surprise her with her favourite snack',
      text: 'A cozy treat she loves is an effortless way to brighten her mood.',
    },
    {
      icon: '🕊️',
      title: 'Give her space if she wants it',
      text: 'Let her know you are available whenever she feels like talking.',
    },
    {
      icon: '🕯️',
      title: 'Plan something relaxing together',
      text: 'A calm walk, a comfort movie, or a quiet dinner with zero pressure.',
    },
  ];

  if (cycleInfo?.shared && cycleInfo.phase === 'menstrual') {
    suggestions.unshift({
      icon: '🍵',
      title: 'Bring warm comfort',
      text: 'Warm tea, a cozy blanket, or taking care of dinner can mean the world today.',
    });
  } else if (cycleInfo?.shared && cycleInfo.phase === 'luteal') {
    suggestions.unshift({
      icon: '🤍',
      title: 'Extra patience & reassurance',
      text: 'Keep plans low-key and offer gentle reassurance without taking small stresses personally.',
    });
  }

  return suggestions.slice(0, 6);
}

/**
 * Syncs cycle phase / upcoming period notifications for partner (deduplicated per day+phase)
 */
async function syncCycleNotificationsForPartner(girlUser, connection) {
  try {
    if (!girlUser || !connection || connection.status !== 'accepted') return;

    const cycleInfo = calculateSharedCycleInfo(girlUser.questionnaire || {}, connection.permissions || {});
    if (!cycleInfo.shared || !cycleInfo.hasCycleData) return;

    const todayKey = new Date().toISOString().split('T')[0];
    const notifyKey = `${todayKey}:${cycleInfo.phase || 'none'}:${cycleInfo.daysUntilNextPeriod || 'none'}`;

    if (connection.lastCycleNotifiedKey === notifyKey) return;

    const displayName = resolveUserDisplayName(girlUser);

    if (
      connection.permissions?.sharePeriodDate &&
      typeof cycleInfo.daysUntilNextPeriod === 'number' &&
      cycleInfo.daysUntilNextPeriod <= 3
    ) {
      await PartnerNotification.create({
        recipientId: connection.partnerId,
        connectionId: connection._id,
        type: 'upcoming_period_reminder',
        title: 'Upcoming Cycle Reminder',
        message: displayName
          ? `${displayName}'s next cycle is expected in about ${cycleInfo.daysUntilNextPeriod} day${
              cycleInfo.daysUntilNextPeriod === 1 ? '' : 's'
            }. Extra care and comfort can help.`
          : `The next cycle is expected in about ${cycleInfo.daysUntilNextPeriod} day${
              cycleInfo.daysUntilNextPeriod === 1 ? '' : 's'
            }. Extra care and comfort can help.`,
        suggestedAction: 'Keep things cozy and surprise with a favourite snack.',
      });
    } else if (connection.permissions?.shareCycle && cycleInfo.phaseName) {
      const prevPhase = (connection.lastCycleNotifiedKey || '').split(':')[1];
      if (prevPhase && prevPhase !== cycleInfo.phase) {
        await PartnerNotification.create({
          recipientId: connection.partnerId,
          connectionId: connection._id,
          type: 'cycle_phase_update',
          title: 'Cycle Phase Update',
          message: displayName
            ? `${displayName} is entering ${cycleInfo.phaseName}. ${cycleInfo.simpleExplanation}`
            : `Entering ${cycleInfo.phaseName}. ${cycleInfo.simpleExplanation}`,
          suggestedAction: 'Check your support guide for gentle ways to show up today.',
        });
      }
    }

    await PartnerConnection.findByIdAndUpdate(connection._id, {
      $set: { lastCycleNotifiedKey: notifyKey },
    });
  } catch (err) {
    console.warn('[BaiBond] Cycle notification sync note:', err.message);
  }
}

module.exports = {
  calculateSharedCycleInfo,
  resolveUserDisplayName,
  buildPersonalizedNotification,
  analyzeInsightLocally,
  analyzeDiaryConversationInsight,
  classifyDiaryEmotionForPartner: analyzeDiaryConversationInsight,
  processDearDiaryForBaiBond,
  getHintPreviews,
  getPartnerSupportSuggestions,
  syncCycleNotificationsForPartner,
};
