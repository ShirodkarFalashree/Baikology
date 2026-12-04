const PartnerConnection = require('../models/PartnerConnection');
const PartnerNotification = require('../models/PartnerNotification');
const BaiBondInsight = require('../models/BaiBondInsight');

const SAME_INTENT_COOLDOWN_MS = 15 * 60 * 1000; // 15 min cooldown for the same intent
const DISTINCT_INTENT_COOLDOWN_MS = 15 * 1000; // 15 sec anti-burst for distinct new insights
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 min duplicate suppression for identical fingerprint
const MIN_CONFIDENCE_THRESHOLD = 0.70;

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
 * Checks if a message is a joke, hypothetical, or past experience rather than a genuine current desire/state
 */
function detectNonActionableNature(text = '') {
  const lower = text.toLowerCase();
  if (
    lower.includes('just kidding') ||
    lower.includes('jk') ||
    lower.includes('joking') ||
    lower.includes('lol') && lower.includes('not really')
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
  return 'genuine_current';
}

/**
 * Local structured insight extractor fallback (used when Groq is unavailable/offline)
 */
function analyzeInsightLocally(userMessage = '') {
  const raw = (userMessage || '').trim();
  const text = raw.toLowerCase();

  if (raw.length < 12) {
    return {
      hasActionableInsight: false,
      statementNature: 'ambiguous',
      insightType: 'none',
      detectedIntent: 'Too brief',
      item: null,
      confidence: 0.2,
    };
  }

  const nature = detectNonActionableNature(text);
  if (nature !== 'genuine_current') {
    return {
      hasActionableInsight: false,
      statementNature: nature,
      insightType: 'none',
      detectedIntent: `Non-actionable (${nature})`,
      item: null,
      confidence: 0.3,
    };
  }

  // 1. Explicit wishes (e.g., "I wish someone would bring me flowers")
  if (
    text.includes('wish someone') ||
    text.includes('i wish i had') ||
    text.includes('would make me so happy') ||
    text.includes('really want someone to')
  ) {
    if (text.includes('flower') || text.includes('bouquet') || text.includes('roses')) {
      return {
        hasActionableInsight: true,
        statementNature: 'genuine_current',
        insightType: 'explicit_wish',
        detectedIntent: 'Explicit wish',
        item: 'flowers',
        confidence: 0.92,
        emotionalContext: 'Hoping for a sweet romantic gesture',
        suggestedAction: 'Surprise her with a small bouquet of flowers.',
        partnerTitle: 'Sweet Care Idea',
        partnerNotification: '🌷 Someone might be waiting for flowers! Maybe surprise her with a little bouquet.',
      };
    }
  }

  // 2. Food / Drink / Snack Cravings
  const cravingMatch = text.match(
    /(?:craving|really want|dying for|in the mood for|want to eat|want some)\s+([a-z\s]{3,32}?)(?:[.,!?]| right now| today| tonight| so bad| that would|$)/i
  );
  if (cravingMatch && cravingMatch[1]) {
    const item = cravingMatch[1].trim();
    if (item && !['to cry', 'to sleep', 'attention', 'space', 'a hug'].includes(item)) {
      return {
        hasActionableInsight: true,
        statementNature: 'genuine_current',
        insightType: 'craving',
        detectedIntent: 'Food or treat craving',
        item,
        confidence: 0.9,
        emotionalContext: 'Seeking happiness / comfort',
        suggestedAction: `Surprise her with ${item}.`,
        partnerTitle: 'Craving Alert',
        partnerNotification: `🥡 Your girl is craving ${item}! Maybe surprise her with her favourite treat.`,
      };
    }
  }

  // Common craving keywords fallback
  const knownCravings = [
    'chinese food', 'ice cream', 'chocolate', 'pizza', 'momos', 'boba',
    'iced coffee', 'brownies', 'pasta', 'sushi', 'biryani', 'pani puri', 'fries',
  ];
  if (text.includes('crav') || text.includes('snack') || text.includes('hungry for')) {
    const matched = knownCravings.find((k) => text.includes(k));
    if (matched) {
      return {
        hasActionableInsight: true,
        statementNature: 'genuine_current',
        insightType: 'craving',
        detectedIntent: 'Food craving',
        item: matched,
        confidence: 0.88,
        emotionalContext: 'Seeking happiness / comfort',
        suggestedAction: `Surprise her with ${matched}.`,
        partnerTitle: 'Craving Alert',
        partnerNotification: `🥡 Your girl is craving ${matched}! Maybe surprise her with her favourite meal.`,
      };
    }
  }

  // 3. Lonely / Needs attention
  if (
    text.includes('feeling lonely') ||
    text.includes('feel so alone') ||
    text.includes('nobody understands') ||
    text.includes('no one understands') ||
    text.includes('miss him')
  ) {
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'need',
      detectedIntent: 'Needs emotional reassurance & attention',
      item: null,
      confidence: 0.88,
      emotionalContext: 'Feeling lonely',
      suggestedAction: 'Check in warmly and spend quality time together.',
      partnerTitle: 'Emotional Wellbeing Hint',
      partnerNotification: '❤️ She might appreciate some extra attention today. Check in and spend some quality time together.',
    };
  }

  // 4. Work / Frustrated / Tiring / Overwhelmed
  if (
    text.includes('work was so frustrating') ||
    text.includes('exhausted') ||
    text.includes('overwhelmed') ||
    text.includes('irritating') ||
    text.includes('tiring day') ||
    text.includes('bad day at work')
  ) {
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      detectedIntent: 'Frustrated or tired',
      item: null,
      confidence: 0.85,
      emotionalContext: 'Seeking comfort & calm listening',
      suggestedAction: 'Offer her comfort, listen without solving, and give her a relaxing evening.',
      partnerTitle: 'Care Suggestion',
      partnerNotification: '☕ She seems to have had a tiring day. Maybe offer her some comfort and listen.',
    };
  }

  // 5. Happy / Excited
  if (
    text.includes('really happy') ||
    text.includes('so happy') ||
    text.includes('got the job') ||
    text.includes('amazing news') ||
    text.includes('best day')
  ) {
    return {
      hasActionableInsight: true,
      statementNature: 'genuine_current',
      insightType: 'emotional_state',
      detectedIntent: 'Celebrating good energy',
      item: null,
      confidence: 0.84,
      emotionalContext: 'Positive & excited',
      suggestedAction: 'Celebrate the little things together and ask how her day went.',
      partnerTitle: 'Bright Mood Update',
      partnerNotification: "✨ She's having a good day! Celebrate the little things together.",
    };
  }

  return {
    hasActionableInsight: false,
    statementNature: 'ambiguous',
    insightType: 'none',
    detectedIntent: 'No clear actionable insight',
    item: null,
    confidence: 0.35,
  };
}

/**
 * Structured Background AI Intelligence Layer (runs separately from Dear Diary reply).
 * Extracts emotional states, cravings, preferences, needs, and explicit wishes.
 */
async function analyzeDiaryConversationInsight(userMessage = '', chatHistory = []) {
  const trimmed = (userMessage || '').trim();
  if (trimmed.length < 12) {
    return {
      hasActionableInsight: false,
      statementNature: 'ambiguous',
      insightType: 'none',
      detectedIntent: 'Too short',
      item: null,
      confidence: 0.1,
    };
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return analyzeInsightLocally(trimmed);
  }

  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
  const systemPrompt = `You are Baikology's background BaiBond intelligence layer.
Analyze the girl's diary message and extract actionable, privacy-safe partner insights ONLY when clearly warranted.

CATEGORIES TO EXTRACT:
1. "emotional_state": Happy, sad, frustrated, lonely, stressed, excited, overwhelmed.
2. "craving": Food, drinks, snacks, or treats she genuinely desires right now (e.g., "Chinese food", "iced coffee").
3. "preference": Things she expresses she likes, enjoys, or wants.
4. "need": Emotional support, attention, comfort, space, encouragement.
5. "explicit_wish": Things she explicitly wishes for that would make her happy (e.g., "flowers").

CRITICAL FILTERING RULES:
- Distinguish genuine current feelings/cravings/needs/wishes from hypothetical statements ("imagine if...", "what if..."), jokes ("lol jk", "just kidding"), sarcasm, or past experiences ("last year..."). If it is hypothetical, a joke, a past experience, or completely neutral/ambiguous ("hey", "ok", "what should I do"), set "hasActionableInsight": false and "confidence" <= 0.4.
- Clear emotional statements like "I am so stressed about tomorrow", "Work was so frustrating today", "I've been feeling lonely lately", or "I'm really happy today!" ARE genuine current emotional states and SHOULD have "hasActionableInsight": true with confidence >= 0.80.
- NEVER expose her raw diary quote, names of people, private medical symptoms, or sensitive details in "partnerNotification".
- NEVER make medical/psychological diagnoses or assume menstruation caused the mood.
- Write "partnerNotification" as a warm, short, actionable message with 1 natural emoji (e.g., "🥡 Your girl is craving Chinese food! Maybe surprise her with her favourite meal.").

Respond ONLY with valid JSON:
{
  "hasActionableInsight": boolean,
  "statementNature": "genuine_current" | "hypothetical" | "joke" | "past_experience" | "ambiguous",
  "insightType": "emotional_state" | "craving" | "preference" | "need" | "explicit_wish" | "none",
  "detectedIntent": "short label e.g. Food craving",
  "item": "specific item like Chinese food or flowers, or null",
  "confidence": number between 0 and 1,
  "emotionalContext": "short context e.g. Seeking happiness / comfort",
  "suggestedAction": "actionable partner suggestion",
  "partnerTitle": "Craving Alert" | "Emotional Wellbeing Hint" | "Care Suggestion" | "Sweet Care Idea" | "Bright Mood Update",
  "partnerNotification": "privacy-safe partner notification text"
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
          temperature: 0.2,
          max_tokens: 300,
          response_format: { type: 'json_object' },
        }),
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return analyzeInsightLocally(trimmed);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent) {
      return analyzeInsightLocally(trimmed);
    }

    const parsed = JSON.parse(rawContent);
    if (!parsed || typeof parsed.hasActionableInsight !== 'boolean') {
      return analyzeInsightLocally(trimmed);
    }

    return parsed;
  } catch (err) {
    return analyzeInsightLocally(trimmed);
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

    const analysis = await analyzeDiaryConversationInsight(userMessage, chatHistory);

    if (
      !analysis?.hasActionableInsight ||
      analysis.statementNature !== 'genuine_current' ||
      analysis.insightType === 'none' ||
      typeof analysis.confidence !== 'number' ||
      analysis.confidence < MIN_CONFIDENCE_THRESHOLD
    ) {
      return null;
    }

    const fingerprint = `${analysis.insightType}:${(analysis.item || analysis.detectedIntent || 'general')
      .toLowerCase()
      .trim()}`;

    // Duplicate detection within 24h window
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

    // Only notify partner if she has an active connection AND explicitly enabled AI hints
    let canNotifyPartner = Boolean(connection && connection.permissions?.shareAIHints);
    const currentEmotionKey = analysis.item || analysis.detectedIntent || analysis.insightType;

    if (canNotifyPartner && connection.lastHintSentAt) {
      const elapsed = Date.now() - new Date(connection.lastHintSentAt).getTime();
      const isSameIntent = connection.lastHintEmotion === currentEmotionKey;
      const requiredCooldown = isSameIntent ? SAME_INTENT_COOLDOWN_MS : DISTINCT_INTENT_COOLDOWN_MS;

      if (elapsed < requiredCooldown) {
        canNotifyPartner = false;
      }
    }

    let notification = null;
    if (canNotifyPartner) {
      const notifType =
        analysis.insightType === 'emotional_state' || analysis.insightType === 'need'
          ? 'emotional_wellbeing_hint'
          : 'care_suggestion';

      notification = await PartnerNotification.create({
        recipientId: connection.partnerId,
        connectionId: connection._id,
        type: notifType,
        title: analysis.partnerTitle || 'Care Suggestion',
        message: analysis.partnerNotification,
        suggestedAction: analysis.suggestedAction || '',
      });

      await PartnerConnection.findByIdAndUpdate(connection._id, {
        $set: {
          lastHintSentAt: new Date(),
          lastHintEmotion: analysis.detectedIntent || analysis.insightType,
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
      suggestedAction: analysis.suggestedAction || '',
      partnerTitle: analysis.partnerTitle || 'Care Suggestion',
      partnerNotification: analysis.partnerNotification,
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
function getHintPreviews() {
  return [
    {
      scenario: 'When you mention a food craving (e.g. Chinese food)',
      title: 'Craving Alert',
      message: '🥡 Your girl is craving Chinese food! Maybe surprise her with her favourite meal.',
      suggestedAction: 'Surprise her with Chinese food.',
    },
    {
      scenario: 'When you express a wish (e.g. wishing for flowers)',
      title: 'Sweet Care Idea',
      message: '🌷 Someone might be waiting for flowers! Maybe surprise her with a little bouquet.',
      suggestedAction: 'Bring her a small bouquet of flowers.',
    },
    {
      scenario: 'When you feel lonely or overwhelmed',
      title: 'Emotional Wellbeing Hint',
      message: '❤️ She might appreciate some extra attention today. Check in and spend some quality time together.',
      suggestedAction: 'Listen warmly without rushing to solve everything.',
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
        message: `Her next cycle is expected in about ${cycleInfo.daysUntilNextPeriod} day${
          cycleInfo.daysUntilNextPeriod === 1 ? '' : 's'
        }. Extra care and comfort can help.`,
        suggestedAction: 'Keep things cozy and surprise her with her favourite snack.',
      });
    } else if (connection.permissions?.shareCycle && cycleInfo.phaseName) {
      const prevPhase = (connection.lastCycleNotifiedKey || '').split(':')[1];
      if (prevPhase && prevPhase !== cycleInfo.phase) {
        await PartnerNotification.create({
          recipientId: connection.partnerId,
          connectionId: connection._id,
          type: 'cycle_phase_update',
          title: 'Cycle Phase Update',
          message: `She is entering her ${cycleInfo.phaseName}. ${cycleInfo.simpleExplanation}`,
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
  analyzeDiaryConversationInsight,
  classifyDiaryEmotionForPartner: analyzeDiaryConversationInsight,
  processDearDiaryForBaiBond,
  getHintPreviews,
  getPartnerSupportSuggestions,
  syncCycleNotificationsForPartner,
};
