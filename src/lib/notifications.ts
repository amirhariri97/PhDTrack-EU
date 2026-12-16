import { AppSettings, Position } from '../types/phd';
import { isTauriRuntime, saveSettings } from './db';
import { getPositionsNeedingNotification, toIsoDate } from './urgency';

async function sendNativeNotification(title: string, body: string): Promise<boolean> {
  if (isTauriRuntime()) {
    try {
      const notif = await import('@tauri-apps/plugin-notification');
      let granted = await notif.isPermissionGranted();
      if (!granted) {
        const perm = await notif.requestPermission();
        granted = perm === 'granted';
      }
      if (!granted) return false;
      notif.sendNotification({ title, body });
      return true;
    } catch {
      return false;
    }
  }

  // Browser Web Notification API fallback
  if (typeof Notification !== 'undefined') {
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
      return true;
    }
  }
  return false;
}

export async function sendTestNotification(): Promise<boolean> {
  return sendNativeNotification(
    'PhDTrack EU — Reminder Test',
    'Desktop deadline notifications are working!'
  );
}

export async function checkAndNotifyDeadlines(
  positions: Position[],
  settings: AppSettings,
  today: Date = new Date()
): Promise<number> {
  if (!settings.notificationsEnabled) return 0;

  const todayIso = toIsoDate(today);
  if (settings.lastNotifiedDate === todayIso) {
    return 0;
  }

  const due = getPositionsNeedingNotification(
    positions,
    settings.notifyThresholds,
    today
  );

  if (due.length === 0) return 0;

  if (due.length === 1) {
    const { position, daysLeft } = due[0];
    const when =
      daysLeft === 0
        ? 'today'
        : daysLeft === 1
          ? 'tomorrow'
          : `in ${daysLeft} days`;
    await sendNativeNotification(
      `PhD Deadline ${when}: ${position.university}`,
      `${position.title} (${position.country})`
    );
  } else {
    const summary = due
      .slice(0, 3)
      .map(({ position, daysLeft }) => {
        const d = daysLeft === 0 ? 'today' : `${daysLeft}d`;
        return `• ${position.university} (${d})`;
      })
      .join('\n');
    const extra = due.length > 3 ? `\n+${due.length - 3} more` : '';
    await sendNativeNotification(
      `${due.length} Upcoming PhD Deadlines`,
      `${summary}${extra}`
    );
  }

  await saveSettings({ lastNotifiedDate: todayIso });
  return due.length;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  if (isTauriRuntime()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(normalized);
      return;
    } catch {
      // fall through
    }
  }
  window.open(normalized, '_blank', 'noopener,noreferrer');
}
