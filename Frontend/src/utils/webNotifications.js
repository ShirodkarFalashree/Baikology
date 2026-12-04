/**
 * Baikology Web Notifications Utility
 *
 * Uses the browser Notification API (falling back to Service Worker showNotification
 * on mobile browsers where Notification constructor is restricted) to deliver
 * privacy-safe, lock-screen-friendly web notifications.
 */

function getSeenStorageKey(userId = 'default') {
  return `baikology_seen_web_notifs_${userId || 'default'}`;
}

export function isWebNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getWebNotificationPermission() {
  if (!isWebNotificationSupported()) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestWebNotificationPermission() {
  if (!isWebNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch (err) {
    console.warn('Notification permission request failed:', err);
    return Notification.permission;
  }
}

function getSeenIds(userId) {
  try {
    const raw = localStorage.getItem(getSeenStorageKey(userId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function markIdsSeen(ids = [], userId) {
  try {
    const existing = getSeenIds(userId);
    const merged = Array.from(new Set([...existing, ...ids])).slice(-100);
    localStorage.setItem(getSeenStorageKey(userId), JSON.stringify(merged));
  } catch {
    // ignore storage quota issues
  }
}

/**
 * Triggers a single browser/OS notification and returns diagnostic details.
 */
export async function showWebNotificationDetailed({
  title,
  body,
  tag,
  onClick,
  requireInteraction = false,
}) {
  if (!isWebNotificationSupported()) {
    return { ok: false, method: 'none', permission: 'unsupported', reason: 'Notification API not supported in this browser.' };
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      method: 'none',
      permission: Notification.permission,
      reason: `Notification permission is "${Notification.permission}".`,
    };
  }

  const options = {
    body: body || '',
    icon: '/pwa-192x192.png',
    requireInteraction,
  };
  if (tag) {
    options.tag = tag;
  }

  try {
    const result = await new Promise((resolve) => {
      let settled = false;
      const notif = new Notification(title || 'Baikology', options);

      notif.onshow = () => {
        if (!settled) {
          settled = true;
          resolve({ ok: true, method: 'Notification', permission: Notification.permission });
        }
      };

      notif.onerror = () => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, method: 'Notification', permission: Notification.permission, reason: 'Browser Notification onerror fired.' });
        }
      };

      if (typeof onClick === 'function') {
        notif.onclick = () => {
          window.focus();
          onClick();
          notif.close();
        };
      }

      // Some browsers don't fire onshow synchronously; resolve after 600ms if no error occurred
      setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: true, method: 'Notification', permission: Notification.permission });
        }
      }, 600);
    });

    if (result.ok) {
      return result;
    }
  } catch (err) {
    // Fall through to ServiceWorkerRegistration.showNotification (e.g. Android Chrome)
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title || 'Baikology', {
          ...options,
          badge: '/pwa-192x192.png',
        });
        return { ok: true, method: 'ServiceWorker', permission: Notification.permission };
      }
    }
  } catch (swErr) {
    return {
      ok: false,
      method: 'ServiceWorker',
      permission: Notification.permission,
      reason: swErr?.message || 'ServiceWorker showNotification failed.',
    };
  }

  return {
    ok: false,
    method: 'none',
    permission: Notification.permission,
    reason: 'Browser blocked or failed to display the notification.',
  };
}

/**
 * Triggers a single browser/OS notification if permission is granted.
 */
export async function showWebNotification(params) {
  const res = await showWebNotificationDetailed(params);
  return res.ok;
}

/**
 * Checks a list of backend notifications and fires browser notifications
 * for any unread items not yet shown for this user.
 * Only marks items as seen when permission is granted and delivery succeeds.
 */
export async function notifyUnseenWebNotifications(notifications = [], onClick, userId = 'default') {
  if (!Array.isArray(notifications) || notifications.length === 0) return [];

  const seenSet = new Set(getSeenIds(userId));
  const unseenUnread = notifications.filter(
    (n) => n && n._id && !n.readAt && !seenSet.has(n._id)
  );

  if (unseenUnread.length === 0) return [];

  if (isWebNotificationSupported() && Notification.permission === 'granted') {
    const firedIds = [];
    for (const item of unseenUnread.slice(0, 3)) {
      const ok = await showWebNotification({
        title: item.title || 'BaiBond Update',
        body: item.message,
        tag: `baibond-${item._id}`,
        onClick,
      });
      if (ok) {
        firedIds.push(item._id);
      }
    }
    if (firedIds.length > 0) {
      markIdsSeen(firedIds, userId);
    }
  }

  return unseenUnread;
}
