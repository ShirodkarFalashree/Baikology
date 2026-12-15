/**
 * Baikology Authentication API Client
 *
 * Connected to Node.js / Express backend at http://localhost:5000/api/v1/auth/*
 * Adheres strictly to privacy principles: never logs or exposes credentials.
 */

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  'http://localhost:5000'
).replace(/\/+$/, '');
/**
 * Helper to handle fetch requests with timeout and friendly connection error handling
 */
async function apiRequest(endpoint, bodyData, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 8000;
const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const method = options.method || (bodyData ? 'POST' : 'GET');
  const token = options.token || localStorage.getItem('baikology_token');

  const headers = {
    'Accept': 'application/json',
  };

  if (bodyData) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: bodyData ? JSON.stringify(bodyData) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const contentType = response.headers.get('content-type');
    let data = null;
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    }

    if (!response.ok) {
      if (response.status === 404) {
        return {
          success: false,
          isBackendUnavailable: true,
          message:
            'The API endpoint is currently not reachable. Please ensure the backend is running.',
        };
      }

      return {
        success: false,
        message: data?.detail || data?.message || `Server responded with status ${response.status}.`,
        errors: data?.errors,
      };
    }

    return {
      success: true,
      data,
    };
  } catch (err) {
    clearTimeout(timeoutId);

    return {
      success: false,
      isBackendUnavailable: true,
      message:
        'Could not connect to the authentication server at ' +
        API_BASE_URL +
        '. Please make sure the backend server is running.',
    };
  }
}

/**
 * Sign in existing user
 */
export async function loginUser({ email, password, rememberMe = false }) {
  return await apiRequest('/api/v1/auth/login', {
    email,
    password,
    remember_me: rememberMe,
  });
}

/**
 * Register a new user (Girl or Partner)
 */
export async function registerUser({ name, email, password, role = 'girl', age = null, girlIdentifier = '' }) {
  return await apiRequest('/api/v1/auth/register', {
    name,
    email,
    password,
    role,
    age,
    girlIdentifier,
  });
}

/**
 * Request password recovery link
 */
export async function forgotPassword({ email }) {
  return await apiRequest('/api/v1/auth/forgot-password', {
    email,
  });
}

/**
 * Reset password using token from email link
 */
export async function resetPassword({ token, newPassword }) {
  return await apiRequest('/api/v1/auth/reset-password', {
    token,
    newPassword,
  });
}

/**
 * Get authenticated user profile (verifies session against backend DB)
 */
export async function getCurrentUser(token) {
  return await apiRequest('/api/v1/auth/me', null, { method: 'GET', token });
}

/**
 * Save onboarding questionnaire responses to user profile in backend DB
 */
export async function saveQuestionnaire(questionnaireData, token) {
  return await apiRequest('/api/v1/auth/questionnaire', questionnaireData, {
    method: 'POST',
    token,
  });
}

/**
 * Update actual period start date to shift cycle phases & persist to backend DB
 */
export async function updatePeriodStartDate(lastPeriodDate, token) {
  return await apiRequest('/api/v1/auth/period-start', { lastPeriodDate }, {
    method: 'POST',
    token,
  });
}

/**
 * Log daily mood check-in to user profile in backend DB
 */
export async function logMoodCheckIn(moodData, token) {
  return await apiRequest('/api/v1/auth/mood', moodData, {
    method: 'POST',
    token,
  });
}

/**
 * Fetch all daily mood check-ins for authenticated user
 */
export async function getMoodLogs(token) {
  return await apiRequest('/api/v1/auth/mood', null, {
    method: 'GET',
    token,
  });
}



/**
 * Fetch Dear Diary chat messages from user profile
 */
export async function getDiaryMessages(token) {
  return await apiRequest('/api/v1/auth/diary', null, {
    method: 'GET',
    token,
  });
}

/**
 * Save a Dear Diary chat message to user profile in backend DB
 */
export async function saveDiaryMessage(messageData, token) {
  return await apiRequest('/api/v1/auth/diary', messageData, {
    method: 'POST',
    token,
  });
}

/**
 * Clear Dear Diary chat history from user profile
 */
export async function clearDiaryMessages(token) {
  return await apiRequest('/api/v1/auth/diary', null, {
    method: 'DELETE',
    token,
  });
}

/**
 * Send chat message to AI Dear Diary Companion (Groq Powered)
 */
export async function sendDiaryChatMessage(
  { text, currentMood, previousMood, cycleAnalysis },
  token
) {
  return await apiRequest(
    '/api/v1/auth/diary/chat',
    { text, currentMood, previousMood, cycleAnalysis },
    {
      method: 'POST',
      token,
    }
  );
}

/**
 * Fetch AI-generated mood insights
 */
export async function getMoodInsights(token) {
  return await apiRequest('/api/v1/ai/mood-insights', null, {
    method: 'GET',
    token,
  });
}


/* ========== MAIN HEALTH ASSISTANT APIs ========== */

export async function sendHealthChatMessage({ text, userContext }, token) {
  return await apiRequest(
    '/api/v1/health-assistant/chat',
    { text, userContext },
    { method: 'POST', token }
  );
}

export async function getHealthMessages(token) {
  return await apiRequest('/api/v1/health-assistant/messages', null, {
    method: 'GET',
    token,
  });
}

export async function clearHealthMessages(token) {
  return await apiRequest('/api/v1/health-assistant/messages', null, {
    method: 'DELETE',
    token,
  });
}

export async function updateTunedTopics(topics, token) {
  return await apiRequest(
    '/api/v1/health-assistant/tuned-topics',
    { topics },
    { method: 'POST', token }
  );
}

/* ========== PREGNANCY CARE APIs ========== */

export async function getPregnancyProfile(token) {
  return await apiRequest('/api/v1/auth/pregnancy-profile', null, {
    method: 'GET',
    token,
  });
}

export async function savePregnancyProfile(pregnancyData, token) {
  return await apiRequest('/api/v1/auth/pregnancy-profile', pregnancyData, {
    method: 'POST',
    token,
  });
}

export async function savePregnancyWellness(data, token) {
  return await apiRequest('/api/v1/auth/pregnancy-wellness', data, {
    method: 'POST',
    token,
  });
}

export async function getPregnancyWellness(token) {
  return await apiRequest('/api/v1/auth/pregnancy-wellness', null, {
    method: 'GET',
    token,
  });
}
/* ========== PREGNANCY AI ASSISTANT APIs ========== */

export async function sendPregnancyChatMessage({ text }, token) {
  return await apiRequest(
    '/api/v1/pregnancy-assistant/chat',
    { text },
    { method: 'POST', token, timeoutMs: 85000 }
  );
}

export async function getPregnancyChatMessages(token) {
  return await apiRequest(
    '/api/v1/pregnancy-assistant/messages',
    null,
    { method: 'GET', token }
  );
}

export async function clearPregnancyChatMessages(token) {
  return await apiRequest(
    '/api/v1/pregnancy-assistant/messages',
    null,
    { method: 'DELETE', token }
  );
}

/* ========== BAIBOND PARTNER & SHARING APIs ========== */

export async function getGirlBaiBondStatus(token) {
  return await apiRequest('/api/v1/baibond/status', null, {
    method: 'GET',
    token,
  });
}

export async function sendPartnerRequest(identifier, token) {
  return await apiRequest('/api/v1/baibond/request', { identifier }, {
    method: 'POST',
    token,
  });
}

export async function acceptPartnerRequest(connectionId, token) {
  return await apiRequest(`/api/v1/baibond/accept/${connectionId}`, {}, {
    method: 'POST',
    token,
  });
}

export async function rejectPartnerRequest(connectionId, token) {
  return await apiRequest(`/api/v1/baibond/reject/${connectionId}`, {}, {
    method: 'POST',
    token,
  });
}

export async function disconnectBaiBond(token) {
  return await apiRequest('/api/v1/baibond/disconnect', {}, {
    method: 'POST',
    token,
  });
}

export async function updateBaiBondPermissions(permissions, token) {
  return await apiRequest('/api/v1/baibond/permissions', permissions, {
    method: 'PUT',
    token,
  });
}

export async function getPartnerDashboardData(token) {
  return await apiRequest('/api/v1/baibond/partner-dashboard', null, {
    method: 'GET',
    token,
  });
}

export async function getBaiBondNotifications(token) {
  return await apiRequest('/api/v1/baibond/notifications', null, {
    method: 'GET',
    token,
  });
}

export async function markBaiBondNotificationRead(notificationId, token) {
  return await apiRequest(`/api/v1/baibond/notifications/${notificationId}/read`, {}, {
    method: 'PATCH',
    token,
  });
}

export async function markAllBaiBondNotificationsRead(token) {
  return await apiRequest('/api/v1/baibond/notifications/read-all', {}, {
    method: 'PATCH',
    token,
  });
}

export async function getBaiBondInsights(token) {
  return await apiRequest('/api/v1/baibond/insights', null, {
    method: 'GET',
    token,
  });
}

export async function revokeBaiBondInsight(insightId, token) {
  return await apiRequest(`/api/v1/baibond/insights/${insightId}/revoke`, {}, {
    method: 'POST',
    token,
  });
}
/**
 * Sign in or register using Google
 */
export async function googleLogin(credential) {
  return await apiRequest('/api/v1/auth/google', {
    credential,
  });
}
/**
 * Complete Google registration profile
 */
export async function completeGoogleProfile({ name, age }, token) {
  return await apiRequest(
    '/api/v1/auth/google/complete-profile',
    { name, age },
    {
      method: 'PATCH',
      token,
    }
  );
}

/* ========== ADMIN APIs ========== */

export async function getAdminOverview(token) {
  return await apiRequest('/api/v1/admin/overview', null, {
    method: 'GET',
    token,
  });
}
