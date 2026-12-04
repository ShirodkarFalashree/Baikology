import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  Bell,
  Calendar,
  Sparkles,
  LogOut,
  RefreshCw,
  CheckCheck,
  Check,
  Clock,
  Lock,
  Send,
  UserMinus,
  Loader2,
  AlertCircle,
  Flower2,
  BellRing,
  X,
  Moon,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  getCurrentUser,
  getPartnerDashboardData,
  getBaiBondNotifications,
  markBaiBondNotificationRead,
  markAllBaiBondNotificationsRead,
  sendPartnerRequest,
  disconnectBaiBond,
} from '../api/auth';
import {
  getWebNotificationPermission,
  requestWebNotificationPermission,
  notifyUnseenWebNotifications,
  showWebNotification,
  showWebNotificationDetailed,
} from '../utils/webNotifications';

export default function PartnerDashboardPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeView, setActiveView] = useState('overview'); // 'overview' | 'notifications'
  const [connectInput, setConnectInput] = useState('');
  const [connectError, setConnectError] = useState('');
  const [connectLoading, setConnectLoading] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() => getWebNotificationPermission());
  const [liveToast, setLiveToast] = useState(null);
  const [testResultBanner, setTestResultBanner] = useState(null);

  const token = localStorage.getItem('baikology_token');

  const loadPartnerData = useCallback(async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    const meRes = await getCurrentUser(token);
    if (!meRes.success || !meRes.data?.user) {
      localStorage.removeItem('baikology_token');
      localStorage.removeItem('baikology_user');
      navigate('/login');
      return;
    }

    const me = meRes.data.user;
    if (me.role !== 'partner') {
      navigate('/dashboard', { replace: true });
      return;
    }

    setUser(me);
    localStorage.setItem('baikology_user', JSON.stringify(me));

    const [dashRes, notifRes] = await Promise.all([
      getPartnerDashboardData(token),
      getBaiBondNotifications(token),
    ]);

    if (dashRes.success) {
      setDashboard(dashRes.data);
    }
    if (notifRes.success) {
      const list = notifRes.data?.notifications || [];
      setNotifications(list);
      setUnreadCount(notifRes.data?.unreadCount || 0);
      notifyUnseenWebNotifications(list, () => setActiveView('notifications'), me.id);
    }

    setLoading(false);
  }, [token, navigate]);

  const refreshPartnerDataSilently = useCallback(async () => {
    if (!token) return;
    const [dashRes, notifRes] = await Promise.all([
      getPartnerDashboardData(token),
      getBaiBondNotifications(token),
    ]);
    if (dashRes.success) {
      setDashboard(dashRes.data);
    }
    if (notifRes.success) {
      const list = notifRes.data?.notifications || [];
      setNotifications(list);
      setUnreadCount(notifRes.data?.unreadCount || 0);
      const newlyShown = await notifyUnseenWebNotifications(
        list,
        () => setActiveView('notifications'),
        user?.id
      );
      if (newlyShown.length > 0) {
        setLiveToast(newlyShown[0]);
        setTimeout(() => setLiveToast(null), 6000);
      }
    }
  }, [token, user?.id]);

  const handleEnableWebNotifications = async () => {
    const result = await requestWebNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      await showWebNotification({
        title: 'BaiBond Web Notifications Active 🌸',
        body: 'You will now receive gentle, privacy-safe updates here.',
        tag: 'baibond-welcome',
      });
      if (notifications.length > 0) {
        await notifyUnseenWebNotifications(
          notifications,
          () => setActiveView('notifications'),
          user?.id
        );
      }
    }
  };

  useEffect(() => {
    loadPartnerData();
  }, [loadPartnerData]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      refreshPartnerDataSilently();
    }, 6000);

    const handleFocus = () => refreshPartnerDataSilently();
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshPartnerDataSilently]);

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (!connectInput.trim()) {
      setConnectError('Please enter her BaiBond code or registered email.');
      return;
    }

    setConnectLoading(true);
    setConnectError('');
    const res = await sendPartnerRequest(connectInput.trim(), token);
    setConnectLoading(false);

    if (!res.success) {
      setConnectError(res.message || 'Unable to send connection request.');
      return;
    }

    setConnectInput('');
    await loadPartnerData();
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect from BaiBond? You will stop receiving shared updates.')) return;
    await disconnectBaiBond(token);
    await loadPartnerData();
  };

  const handleMarkRead = async (notifId) => {
    await markBaiBondNotificationRead(notifId, token);
    setNotifications((prev) =>
      prev.map((n) => (n._id === notifId ? { ...n, readAt: new Date().toISOString() } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await markAllBaiBondNotificationsRead(token);
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    setUnreadCount(0);
  };

  const handleLogout = () => {
    localStorage.removeItem('baikology_token');
    localStorage.removeItem('baikology_user');
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDF9F4] flex flex-col items-center justify-center p-4">
        <div className="w-14 h-14 rounded-full bg-[#E9DFFF] flex items-center justify-center animate-spin mb-4">
          <Heart className="w-6 h-6 text-[#756291]" />
        </div>
        <p className="text-sm font-semibold text-[#756291]">Preparing your BaiBond companion space...</p>
      </div>
    );
  }

  const isConnected = Boolean(dashboard?.connected);
  const pendingRequest = dashboard?.pendingRequest || null;
  const girlName = dashboard?.connection?.girlName || 'Her';
  const herCycle = dashboard?.herCycle || {};
  const moodSummary = dashboard?.herEmotionalWellbeing?.moodSummary || { shared: false };
  const aiHints = dashboard?.herEmotionalWellbeing?.aiHints || { shared: false, items: [] };
  const supportSuggestions = dashboard?.supportSuggestions || [];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[#C77F62]/25 transition-colors duration-200">
      {/* Top Navbar */}
      <header
        className={`backdrop-blur-md border-b sticky top-0 z-30 transition-colors ${
          isDark
            ? 'bg-[#18231D]/95 border-[#455448] text-[#F7F1E6]'
            : 'bg-[#354B3B] border-[#2A3C2F] text-[#F7F1E6]'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <Link to="/partner-dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F7F1E6]/15 border border-[#F7F1E6]/20 flex items-center justify-center shadow-xs">
              <Heart className="w-5 h-5 text-[#D99578]" />
            </div>
            <div>
              <span className="font-semibold text-lg sm:text-xl tracking-tight text-[#F7F1E6] font-['Fraunces',serif] block">
                BaiBond
              </span>
              <span className="text-[10px] text-[#C4CBBE] font-medium block -mt-1">
                Partner Care Companion • Baikology
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* View Switcher */}
            <div className="flex items-center bg-[#F7F1E6]/10 p-1 rounded-full border border-[#F7F1E6]/15">
              <button
                onClick={() => setActiveView('overview')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  activeView === 'overview'
                    ? 'bg-[#F7F1E6] text-[#493C35] shadow-xs'
                    : 'text-[#C4CBBE] hover:text-[#F7F1E6]'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveView('notifications')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeView === 'notifications'
                    ? 'bg-[#F7F1E6] text-[#493C35] shadow-xs'
                    : 'text-[#C4CBBE] hover:text-[#F7F1E6]'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#C77F62] text-white text-[10px] font-extrabold">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-full bg-[#F7F1E6]/10 border border-[#F7F1E6]/15 text-[#E6C879] hover:bg-[#F7F1E6]/20 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={loadPartnerData}
              title="Refresh updates"
              className="p-2 rounded-full bg-[#F7F1E6]/10 border border-[#F7F1E6]/15 text-[#F7F1E6] hover:bg-[#F7F1E6]/20 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-full bg-[#F7F1E6]/10 border border-[#F7F1E6]/15 text-[#C4CBBE] hover:text-[#F7F1E6] hover:bg-[#C77F62]/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Live In-App Notification Toast */}
        {liveToast && (
          <div
            onClick={() => {
              setActiveView('notifications');
              setLiveToast(null);
            }}
            className="cursor-pointer p-4 rounded-2xl bg-[#403344] text-white shadow-lg flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-3 duration-200"
          >
            <div className="flex items-center gap-3 min-w-0">
              <BellRing className="w-5 h-5 text-[#F9DDE5] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{liveToast.title}</div>
                <div className="text-xs text-white/85 truncate">{liveToast.message}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLiveToast(null);
              }}
              className="p-1 rounded-full hover:bg-white/15 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Enable Browser Web Notifications Prompt */}
        {notifPermission === 'default' && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FAF5FF] to-[#FFF5F8] border border-[#E9DFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E9DFFF] flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4 text-[#756291]" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-[#403344]">
                  Turn on Web Notifications
                </div>
                <div className="text-[11px] text-[#817583]">
                  Get instant, privacy-safe browser alerts when she shares a mood hint, craving, or cycle update.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleEnableWebNotifications}
              className="px-4 py-2 rounded-full bg-[#756291] hover:bg-[#5e4b78] text-white text-xs font-bold transition-colors shrink-0 w-fit"
            >
              Enable Notifications 🔔
            </button>
          </div>
        )}

        {notifPermission === 'denied' && (
          <div className="p-3.5 rounded-2xl bg-[#FDF4F6] border border-[#F2C4D4] text-xs text-[#8C2C4E] flex items-center justify-between gap-3">
            <span>
              Browser notifications are blocked for this site. Click the site settings icon in your browser address bar and set <strong>Notifications</strong> to <strong>Allow</strong>.
            </span>
          </div>
        )}

        {testResultBanner && (
          <div
            className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
              testResultBanner.ok
                ? 'bg-[#DDF3DE]/60 border-[#BDDFBF] text-[#2C6336]'
                : 'bg-[#FDF4F6] border-[#F2C4D4] text-[#8C2C4E]'
            }`}
          >
            <span>
              {testResultBanner.ok
                ? `✅ Browser accepted & fired the OS notification via ${testResultBanner.method} (permission: ${testResultBanner.permission}). If you still don't see a Windows popup banner, Chrome's Windows notification bridge may need chrome://flags/#enable-system-notifications set to Disabled (uses Chrome's built-in popup instead of Windows Action Center).`
                : `❌ Notification failed (${testResultBanner.reason || 'blocked'}, permission: ${testResultBanner.permission}).`}
            </span>
            <button
              type="button"
              onClick={() => setTestResultBanner(null)}
              className="p-1 rounded-full hover:bg-black/5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
              Hey {user?.name || 'there'} 🌸
            </h1>
            <p className="text-xs sm:text-sm text-[#817583] mt-0.5">
              {isConnected
                ? `Supporting ${girlName} with warmth, empathy, and respect for her privacy.`
                : 'Your caring partner companion space on Baikology.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {notifPermission === 'granted' && (
              <button
                type="button"
                onClick={async () => {
                  const res = await showWebNotificationDetailed({
                    title: 'BaiBond Test Notification 🌸',
                    body: 'If you see this popup, your browser & OS notifications are working!',
                    tag: 'baibond-test-' + Date.now(),
                    requireInteraction: true,
                  });
                  setTestResultBanner(res);
                  setTimeout(() => setTestResultBanner(null), 10000);
                }}
                className="px-3.5 py-2 rounded-full bg-[#FAF5FF] border border-[#E9DFFF] hover:bg-[#E9DFFF] text-xs font-bold text-[#756291] flex items-center gap-1.5 transition-colors"
                title="Send a test browser popup notification"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Test Popup</span>
              </button>
            )}

            {isConnected && (
              <button
                onClick={handleDisconnect}
                className="px-4 py-2 rounded-full bg-white border border-[#E9DFFF] hover:bg-[#FDF4F6] text-xs font-bold text-[#8C2C4E] flex items-center gap-1.5 w-fit transition-colors"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </div>

        {/* ================= VIEW: NOTIFICATIONS CENTRE ================= */}
        {activeView === 'notifications' && (
          <div className="bg-white rounded-[32px] p-6 sm:p-8 border border-[#E9DFFF] shadow-xs space-y-5 animate-in fade-in duration-200">
            <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#F4EEF8] pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif] flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#756291]" />
                  <span>Notification Centre</span>
                </h2>
                <p className="text-xs text-[#817583]">
                  Gentle, privacy-safe reminders and care suggestions.
                </p>
              </div>

              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="px-3.5 py-1.5 rounded-full bg-[#FAF5FF] hover:bg-[#E9DFFF] text-[#756291] text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-xs text-[#817583]">
                <Flower2 className="w-8 h-8 text-[#C7B5E3] mx-auto" />
                <p className="font-semibold text-[#403344]">No notifications yet</p>
                <p>When she shares cycle updates or emotional hints, they will appear here softly.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((notif) => {
                  const isUnread = !notif.readAt;
                  return (
                    <div
                      key={notif._id}
                      className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isUnread
                          ? 'bg-[#FAF5FF] border-[#D1C2F0]'
                          : 'bg-[#FFFAF5] border-[#E9DFFF]/70'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-[#C95B7E]" title="Unread" />
                          )}
                          <span className="font-extrabold text-sm text-[#403344]">
                            {notif.title}
                          </span>
                          <span className="text-[10px] text-[#817583] flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(notif.createdAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C5061] leading-relaxed">{notif.message}</p>
                        {notif.suggestedAction && (
                          <div className="text-[11px] font-semibold text-[#756291] pt-1">
                            💡 Suggested: {notif.suggestedAction}
                          </div>
                        )}
                      </div>

                      {isUnread && (
                        <button
                          onClick={() => handleMarkRead(notif._id)}
                          className="px-3 py-1.5 rounded-full bg-white hover:bg-[#E9DFFF] text-[#756291] border border-[#E9DFFF] text-[11px] font-bold flex items-center gap-1 shrink-0 w-fit transition-colors"
                        >
                          <Check className="w-3 h-3" />
                          <span>Mark read</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= VIEW: OVERVIEW ================= */}
        {activeView === 'overview' && (
          <>
            {!isConnected ? (
              <div className="bg-white rounded-[32px] p-6 sm:p-10 border border-[#E9DFFF] shadow-xs max-w-xl mx-auto text-center space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#F9DDE5] to-[#E9DFFF] flex items-center justify-center mx-auto text-2xl shadow-xs">
                  🌷
                </div>

                {pendingRequest ? (
                  <>
                    <h2 className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                      Waiting for {pendingRequest.girlName} to accept
                    </h2>
                    <p className="text-xs sm:text-sm text-[#817583] leading-relaxed">
                      Your connection request has been sent! Once she accepts in her BaiBond settings and chooses what to share, your companion dashboard will appear here.
                    </p>
                    <button
                      onClick={loadPartnerData}
                      className="px-5 py-2.5 rounded-full bg-[#E9DFFF] hover:bg-[#d8c7fd] text-[#403344] text-xs font-bold transition-colors inline-flex items-center gap-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Check status</span>
                    </button>
                  </>
                ) : (
                  <>
                    <h2 className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                      Connect with your partner
                    </h2>
                    <p className="text-xs sm:text-sm text-[#817583] leading-relaxed">
                      Enter her BaiBond connection code (e.g., <code className="font-mono font-bold">BAI-XXXXXX</code>) or her registered email to send a secure connection request.
                    </p>
                    <form onSubmit={handleSendRequest} className="space-y-3 text-left">
                      <input
                        type="text"
                        value={connectInput}
                        onChange={(e) => {
                          setConnectInput(e.target.value);
                          setConnectError('');
                        }}
                        placeholder="BAI-XXXXXX or her@email.com"
                        className="w-full px-4 py-3 rounded-2xl border border-[#E9DFFF] bg-[#FFFAF5] text-sm focus:outline-none focus:ring-2 focus:ring-[#756291]"
                      />
                      {connectError && (
                        <div className="text-xs text-[#8C2C4E] flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{connectError}</span>
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={connectLoading}
                        className="w-full py-3 rounded-full bg-[#756291] hover:bg-[#5e4b78] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        {connectLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>Send Connection Request</span>
                          </>
                        )}
                      </button>
                    </form>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* Top 2 Cards: Her Cycle + Her Emotional Wellbeing */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Card 1: Her Cycle */}
                  <div className="bg-white rounded-[32px] p-6 sm:p-7 border border-[#E9DFFF] shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-[#756291]" />
                        <h2 className="text-lg font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                          Her Cycle
                        </h2>
                      </div>
                      {herCycle.shareCycle && herCycle.hasCycleData && (
                        <span
                          className="text-[11px] font-bold px-3 py-1 rounded-full"
                          style={{
                            backgroundColor: herCycle.phaseBg || '#E9DFFF',
                            color: herCycle.phaseColor || '#403344',
                          }}
                        >
                          Day {herCycle.cycleDay}
                        </span>
                      )}
                    </div>

                    {!herCycle.shared ? (
                      <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] text-xs text-[#817583] flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-[#756291] shrink-0 mt-0.5" />
                        <span>
                          {girlName} has kept her cycle details private right now. You will see gentle phase updates here if she enables cycle sharing.
                        </span>
                      </div>
                    ) : !herCycle.hasCycleData ? (
                      <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] text-xs text-[#817583]">
                        {herCycle.message || 'Cycle start date has not been logged yet.'}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {herCycle.shareCycle && (
                          <div
                            className="p-4 rounded-2xl border border-[#E9DFFF]/70 space-y-1.5"
                            style={{ backgroundColor: (herCycle.phaseBg || '#F3E8FF') + '60' }}
                          >
                            <div className="text-xs font-bold uppercase tracking-wider text-[#756291]">
                              Current Phase
                            </div>
                            <div className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                              {herCycle.phaseName}
                            </div>
                            <p className="text-xs text-[#5C5061] leading-relaxed">
                              {herCycle.simpleExplanation}
                            </p>
                          </div>
                        )}

                        {herCycle.sharePeriodDate && herCycle.nextPeriodDateFormatted && (
                          <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] flex items-center justify-between">
                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[#817583]">
                                Expected Next Period
                              </div>
                              <div className="text-sm font-extrabold text-[#9F1239] mt-0.5">
                                {herCycle.nextPeriodDateFormatted}
                              </div>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-[#F9DDE5] text-[#9F1239] text-xs font-bold">
                              In ~{herCycle.daysUntilNextPeriod} day{herCycle.daysUntilNextPeriod === 1 ? '' : 's'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card 2: Her Emotional Wellbeing */}
                  <div className="bg-white rounded-[32px] p-6 sm:p-7 border border-[#E9DFFF] shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-[#C95B7E]" />
                        <h2 className="text-lg font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                          Her Emotional Wellbeing
                        </h2>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF5FF] text-[#756291] border border-[#E9DFFF]">
                        Privacy Protected
                      </span>
                    </div>

                    {moodSummary.shared && moodSummary.hasMood && (
                      <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{moodSummary.emoji}</span>
                          <div>
                            <div className="text-xs text-[#817583]">Latest Mood Check-in</div>
                            <div className="text-sm font-extrabold text-[#403344]">
                              {moodSummary.label}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-[#817583]">{moodSummary.date}</span>
                      </div>
                    )}

                    {aiHints.shared ? (
                      aiHints.items.length > 0 ? (
                        <div className="space-y-2.5">
                          {aiHints.items.slice(0, 3).map((hint, idx) => (
                            <div
                              key={hint._id || idx}
                              className="p-4 rounded-2xl bg-gradient-to-r from-[#FAF5FF] to-[#FFF5F8] border border-[#E9DFFF] space-y-1"
                            >
                              <div className="text-[11px] font-bold text-[#756291]">
                                {hint.title}
                              </div>
                              <p className="text-xs font-semibold text-[#403344] leading-relaxed">
                                {hint.message}
                              </p>
                              {hint.suggestedAction && (
                                <p className="text-[11px] text-[#817583] pt-0.5">
                                  💡 {hint.suggestedAction}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] text-xs text-[#817583]">
                          AI emotional hints are enabled. Supportive hints will appear here when she checks in with Dear Diary.
                        </div>
                      )
                    ) : !moodSummary.shared ? (
                      <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] text-xs text-[#817583] flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-[#756291] shrink-0 mt-0.5" />
                        <span>
                          {girlName} has kept mood &amp; AI emotional hints private right now. You can still support her anytime using the thoughtful ideas below.
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Card 3: How You Can Support Her */}
                <div className="bg-white rounded-[32px] p-6 sm:p-8 border border-[#E9DFFF] shadow-xs space-y-5">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#403344] font-['Nunito',sans-serif]">
                      How You Can Support Her 🌷
                    </h2>
                    <p className="text-xs sm:text-sm text-[#817583]">
                      Small, thoughtful gestures tailored to help her feel loved and understood.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {supportSuggestions.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E9DFFF] hover:border-[#756291]/50 transition-all space-y-1.5"
                      >
                        <div className="text-2xl">{item.icon}</div>
                        <h3 className="text-sm font-bold text-[#403344]">{item.title}</h3>
                        <p className="text-xs text-[#817583] leading-relaxed">{item.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
