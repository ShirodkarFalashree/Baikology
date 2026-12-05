import React, { useState, useEffect, useCallback } from 'react';
import {
  Heart,
  ShieldCheck,
  Copy,
  Check,
  UserPlus,
  UserMinus,
  Sparkles,
  Eye,
  Lock,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  BellRing,
} from 'lucide-react';
import {
  getWebNotificationPermission,
  requestWebNotificationPermission,
  showWebNotification,
} from '../utils/webNotifications';
import {
  getGirlBaiBondStatus,
  acceptPartnerRequest,
  rejectPartnerRequest,
  disconnectBaiBond,
  updateBaiBondPermissions,
  getBaiBondInsights,
  revokeBaiBondInsight,
} from '../api/auth';

export default function BaiBondSettingsPanel({ onPendingCountChange }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [connectionCode, setConnectionCode] = useState('');
  const [activeConnection, setActiveConnection] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [hintPreviews, setHintPreviews] = useState([]);
  const [insights, setInsights] = useState([]);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() => getWebNotificationPermission());

  const token = localStorage.getItem('baikology_token');

  const fetchStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    const [res, insightsRes] = await Promise.all([
      getGirlBaiBondStatus(token),
      getBaiBondInsights(token),
    ]);
    setLoading(false);

    if (!res.success) {
      setError(res.message || 'Unable to load BaiBond settings.');
      return;
    }

    setConnectionCode(res.data?.connectionCode || '');
    setActiveConnection(res.data?.activeConnection || null);
    const pending = res.data?.pendingRequests || [];
    setPendingRequests(pending);
    setHintPreviews(res.data?.hintPreviews || []);
    if (insightsRes.success) {
      setInsights(insightsRes.data?.insights || []);
    }
    if (onPendingCountChange) {
      onPendingCountChange(pending.length);
    }
  }, [token, onPendingCountChange]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleCopyCode = () => {
    if (!connectionCode) return;
    navigator.clipboard?.writeText(connectionCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAccept = async (connectionId) => {
    setActionLoading(true);
    setError('');
    setStatusMessage('');
    const res = await acceptPartnerRequest(connectionId, token);
    setActionLoading(false);

    if (!res.success) {
      setError(res.message || 'Could not accept request.');
      return;
    }

    setStatusMessage(res.data?.message || 'Partner connected! All sharing permissions start OFF.');
    await fetchStatus();
  };

  const handleReject = async (connectionId) => {
    setActionLoading(true);
    setError('');
    const res = await rejectPartnerRequest(connectionId, token);
    setActionLoading(false);

    if (!res.success) {
      setError(res.message || 'Could not decline request.');
      return;
    }

    setStatusMessage('Connection request declined.');
    await fetchStatus();
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect your partner? All sharing will stop immediately.')) return;
    setActionLoading(true);
    setError('');
    const res = await disconnectBaiBond(token);
    setActionLoading(false);

    if (!res.success) {
      setError(res.message || 'Could not disconnect partner.');
      return;
    }

    setStatusMessage('Partner disconnected. Sharing has stopped immediately.');
    await fetchStatus();
  };

  const handleTogglePermission = async (key) => {
    if (!activeConnection) return;
    const currentVal = Boolean(activeConnection.permissions?.[key]);
    const nextVal = !currentVal;

    // Optimistic update
    setActiveConnection((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: nextVal,
      },
    }));

    const res = await updateBaiBondPermissions({ [key]: nextVal }, token);
    if (!res.success) {
      // Revert on failure
      setActiveConnection((prev) => ({
        ...prev,
        permissions: {
          ...prev.permissions,
          [key]: currentVal,
        },
      }));
      setError(res.message || 'Failed to update permission.');
    }
  };

  const handleRevokeInsight = async (insightId) => {
    setActionLoading(true);
    setError('');
    const res = await revokeBaiBondInsight(insightId, token);
    setActionLoading(false);

    if (!res.success) {
      setError(res.message || 'Failed to revoke insight.');
      return;
    }

    setInsights((prev) =>
      prev.map((ins) => (ins._id === insightId ? { ...ins, status: 'revoked' } : ins))
    );
    setStatusMessage('Insight revoked and removed from your partner’s feed.');
  };

  const handleEnableWebNotifications = async () => {
    const res = await requestWebNotificationPermission();
    setNotifPermission(res);
    if (res === 'granted') {
      await showWebNotification({
        title: 'BaiBond Notifications Enabled 🌸',
        body: 'You will get browser alerts when a partner sends a connection request.',
        tag: 'baibond-girl-welcome',
      });
    }
  };

  if (loading) {
    return (
      <div className="bg-[var(--bg-card)] rounded-[28px] p-8 border border-[var(--border-chai)] flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
        <Loader2 className="w-5 h-5 animate-spin text-[#829477]" />
        <span>Loading BaiBond settings...</span>
      </div>
    );
  }

  const permissionItems = [
    {
      key: 'shareCycle',
      title: 'Share menstrual cycle phase',
      desc: 'Lets your partner see your current phase (e.g., Follicular, Luteal) and a simple, gentle explanation.',
    },
    {
      key: 'sharePeriodDate',
      title: 'Share expected period date',
      desc: 'Lets your partner see when your next cycle is expected so they can offer extra care.',
    },
    {
      key: 'shareMood',
      title: 'Share mood insights',
      desc: 'Shares only your general mood label (e.g., Calm, Low) — never your personal notes.',
    },
    {
      key: 'shareAIHints',
      title: 'Share AI-generated emotional hints',
      desc: 'Sends short, privacy-safe care suggestions from Dear Diary. Your actual chat messages are NEVER shared.',
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-[var(--bg-card)] rounded-[28px] p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#829477]/15 text-[var(--text-primary)] text-[11px] font-bold border border-[#829477]/35 font-['Plus_Jakarta_Sans',sans-serif]">
            <Heart className="w-3.5 h-3.5 text-[#C95B7E]" />
            <span>BaiBond • Consent-First Partner Care</span>
          </div>
          <h3 className="text-2xl font-semibold text-[var(--text-primary)] font-['Fraunces',serif]">
            Your BaiBond Space 💜
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
            You are always in complete control. Every sharing permission starts OFF until you turn it on, and your private Dear Diary messages and personal notes are never visible to anyone else.
          </p>
        </div>

        {/* Shareable Connection Code */}
        <div className="bg-[var(--bg-canvas)] rounded-2xl p-4 border border-[var(--border-chai)] shadow-xs shrink-0 space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block">
            Your BaiBond Code
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-extrabold text-[var(--text-primary)] tracking-wider">
              {connectionCode || 'BAI-XXXXXX'}
            </span>
            <button
              onClick={handleCopyCode}
              className="p-1.5 rounded-xl bg-[#829477]/15 hover:bg-[#829477]/25 text-[#354B3B] transition-colors"
              title="Copy connection code"
            >
              {copied ? <Check className="w-4 h-4 text-[#2C6336]" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <span className="text-[10px] text-[var(--text-secondary)] block">
            Share this code or your email with your partner
          </span>
        </div>
      </div>

      {/* Alerts */}
      {notifPermission === 'default' && (
        <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-card)] border border-[var(--border-chai)] flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4 text-[#829477]" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                Enable Web Notifications
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                Get instant browser alerts when a partner sends you a connection request.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleEnableWebNotifications}
            className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold transition-colors shrink-0 w-fit"
          >
            Enable Notifications 🔔
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-[#FDF4F6] border border-[#F2C4D4] text-xs text-[#8C2C4E] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="p-4 rounded-2xl bg-[#829477]/15 border border-[#829477]/35 text-xs text-[var(--text-primary)] flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Pending Connection Requests */}
      {pendingRequests.length > 0 && (
        <div className="bg-[var(--bg-card)] rounded-[26px] p-6 border-2 border-[var(--border-chai)] shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#829477]" />
            <h4 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif]">
              Pending Connection Request{pendingRequests.length > 1 ? 's' : ''}
            </h4>
          </div>

          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-sm text-[var(--text-primary)]">
                    {req.partner.name} wants to connect with you
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">{req.partner.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleAccept(req.id)}
                    disabled={actionLoading}
                    className="px-4 py-2 rounded-full bg-[#354B3B] hover:bg-[#2a3c2f] text-[#F7F1E6] text-xs font-bold transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    onClick={() => handleReject(req.id)}
                    disabled={actionLoading}
                    className="px-4 py-2 rounded-full bg-[var(--bg-card)] hover:bg-[#C77F62]/15 text-[#C77F62] border border-[#C77F62]/40 text-xs font-bold transition-colors flex items-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Decline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Connection & Sharing Permissions */}
      {activeConnection ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Partner Card */}
          <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-[26px] p-6 border border-[var(--border-chai)] shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#829477]/20 text-[var(--text-primary)] border border-[#829477]/35">
                Connected
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                {activeConnection.connectedAt
                  ? `Since ${new Date(activeConnection.connectedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}`
                  : ''}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#C77F62]/25 to-[#B9A8C9]/30 flex items-center justify-center text-xl shadow-xs">
                💜
              </div>
              <div>
                <h4 className="font-semibold text-lg text-[var(--text-primary)] font-['Fraunces',serif]">
                  {activeConnection.partner?.name}
                </h4>
                <p className="text-xs text-[var(--text-secondary)]">{activeConnection.partner?.email}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] text-xs text-[var(--text-secondary)] flex items-start gap-2">
              <Lock className="w-4 h-4 text-[#829477] shrink-0 mt-0.5" />
              <span>
                Your private Dear Diary chats, symptoms, and personal mood notes are strictly locked and never shared.
              </span>
            </div>

            <button
              onClick={handleDisconnect}
              disabled={actionLoading}
              className="w-full py-2.5 px-4 rounded-full bg-[#C77F62]/15 hover:bg-[#C77F62]/25 text-[var(--text-primary)] border border-[#C77F62]/40 text-xs font-bold transition-colors flex items-center justify-center gap-2"
            >
              <UserMinus className="w-4 h-4" />
              <span>Disconnect partner</span>
            </button>
          </div>

          {/* Right: Independent Sharing Controls */}
          <div className="lg:col-span-7 bg-[var(--bg-card)] rounded-[26px] p-6 border border-[var(--border-chai)] shadow-xs space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif]">
                  Sharing Permissions
                </h4>
                <p className="text-xs text-[var(--text-secondary)]">
                  Toggle each item independently. Changes take effect immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview((prev) => !prev)}
                className="px-3 py-1.5 rounded-full bg-[var(--bg-canvas)] hover:border-[#829477] text-[var(--text-primary)] text-xs font-bold border border-[var(--border-chai)] flex items-center gap-1.5 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showPreview ? 'Hide hint preview' : 'Preview AI hint'}</span>
              </button>
            </div>

            <div className="space-y-3">
              {permissionItems.map((item) => {
                const enabled = Boolean(activeConnection.permissions?.[item.key]);
                return (
                  <div
                    key={item.key}
                    className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] flex items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        {item.desc}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => handleTogglePermission(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                        enabled ? 'bg-[#354B3B]' : 'bg-[var(--border-chai)]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Preview AI Hint Section */}
            {showPreview && (
              <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center gap-2 text-xs font-bold text-[#829477]">
                  <Sparkles className="w-4 h-4" />
                  <span>Preview: What your partner sees if AI Emotional Hints are enabled</span>
                </div>
                <div className="space-y-2">
                  {hintPreviews.map((hint, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-chai)] space-y-1"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        {hint.scenario}
                      </div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        &ldquo;{hint.message}&rdquo;
                      </div>
                      <div className="text-[11px] text-[#829477]">
                        Suggested action: {hint.suggestedAction}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-[26px] p-6 sm:p-8 border border-[var(--border-chai)] shadow-xs text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#B9A8C9]/20 text-[var(--text-primary)] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h4 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif]">
            No active partner connected yet
          </h4>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            If your partner registers on Baikology as a Partner using your BaiBond code (<strong>{connectionCode}</strong>) or your email, their request will appear right here for your approval.
          </p>
        </div>
      )}
      {/* Review & Revoke AI Insights */}
      {insights.length > 0 && (
        <div className="bg-[var(--bg-card)] rounded-[26px] p-6 border border-[var(--border-chai)] shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 className="font-semibold text-base text-[var(--text-primary)] font-['Fraunces',serif] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#829477]" />
                <span>Review Shared AI Insights</span>
              </h4>
              <p className="text-xs text-[var(--text-secondary)]">
                Insights detected from Dear Diary. You can revoke any shared insight to remove it from your partner&apos;s view immediately.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {insights.map((ins) => (
              <div
                key={ins._id}
                className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-chai)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#B9A8C9]/25 text-[var(--text-primary)]">
                      {ins.insightType.replace('_', ' ')}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        ins.status === 'shared'
                          ? 'bg-[#829477]/20 text-[var(--text-primary)] border border-[#829477]/35'
                          : ins.status === 'revoked'
                          ? 'bg-[#FDF4F6] text-[#8C2C4E]'
                          : 'bg-[#B9A8C9]/20 text-[var(--text-primary)]'
                      }`}
                    >
                      {ins.status === 'shared'
                        ? 'Shared with Partner'
                        : ins.status === 'revoked'
                        ? 'Revoked'
                        : 'Held Private'}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {new Date(ins.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {ins.partnerNotification}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Intent: {ins.detectedIntent} {ins.item ? `• Item: ${ins.item}` : ''}
                  </div>
                </div>

                {ins.status === 'shared' && (
                  <button
                    type="button"
                    onClick={() => handleRevokeInsight(ins._id)}
                    disabled={actionLoading}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--bg-card)] hover:bg-[#C77F62]/15 text-[#C77F62] border border-[#C77F62]/40 text-xs font-bold transition-colors shrink-0 w-fit"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
