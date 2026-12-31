// Everything that touches Android. In a browser each call falls back to something harmless.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';

export const isNative = Capacitor.isNativePlatform();
const KEY = 'squares-app-v1', CHANNEL = 'reminders';
const quiet = p => p.catch(e => console.warn(e));

export async function load() {
  try {
    const raw = isNative ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { console.warn(e); return null; }
}
let chain = Promise.resolve();
export function save(state) {
  const value = JSON.stringify(state);
  if (isNative) chain = chain.then(() => quiet(Preferences.set({ key: KEY, value })));
  else try { localStorage.setItem(KEY, value); } catch { /* private window: keep going without it */ }
}

/**
 * One small vocabulary of touches, light to strong:
 * tap (any press, slider step or picker step), soft (progress, undo), firm (a habit done, something saved),
 * heavy (something deleted), warn (about to delete), win (everything done today).
 */
const FEEL = {
  tap: [() => Haptics.vibrate({ duration: 12 }), 10], soft: [() => Haptics.impact({ style: ImpactStyle.Light }), 22], firm: [() => Haptics.impact({ style: ImpactStyle.Medium }), 38],
  heavy: [() => Haptics.impact({ style: ImpactStyle.Heavy }), 60], warn: [() => Haptics.notification({ type: NotificationType.Warning }), [30, 70, 30]], win: [() => Haptics.notification({ type: NotificationType.Success }), [35, 60, 20, 60, 45]]
};
const ORDER = Object.keys(FEEL); let want = -1, last = 0;
/** Several calls from one press become a single touch: the strongest of them. */
export const buzz = (on, kind) => {
  if (!on) return;
  if (want < 0) setTimeout(() => {
    const k = ORDER[want], now = Date.now(); want = -1;
    if (k === 'tap' && now - last < 45) return;
    last = now;
    if (isNative) quiet(FEEL[k][0]()); else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(FEEL[k][1]);
  }, 0);
  want = Math.max(want, ORDER.indexOf(kind));
};
/** Dark icons over a bright header, light icons over the dark screens. */
export const barIcons = dark => { if (isNative) quiet(SystemBars.setStyle({ style: dark ? SystemBarsStyle.Light : SystemBarsStyle.Dark })); };

export async function canNotify() {
  if (!isNative) return 'preview';
  try { return (await LocalNotifications.checkPermissions()).display === 'granted' ? 'yes' : 'no'; } catch { return 'no'; }
}
export async function askNotify() {
  if (!isNative) return 'preview';
  try { return (await LocalNotifications.requestPermissions()).display === 'granted' ? 'yes' : 'no'; } catch { return 'no'; }
}
let busy = Promise.resolve();
/** Replaces every pending alarm with a fresh plan, so finished habits don't nag. */
export function setReminders(plan) {
  if (!isNative) return;
  busy = busy.then(async () => {
    try {
      const { notifications: old } = await LocalNotifications.getPending();
      if (old.length) await LocalNotifications.cancel({ notifications: old.map(n => ({ id: n.id })) });
      if (!plan.length || (await canNotify()) !== 'yes') return;
      await LocalNotifications.createChannel({ id: CHANNEL, name: 'Reminders', description: 'Habit reminders you set', importance: 4 });
      await LocalNotifications.schedule({
        notifications: plan.map(r => ({
          id: r.id, title: r.title, body: r.body, channelId: CHANNEL, autoCancel: true,
          isExactNotification: false, schedule: { at: r.at, allowWhileIdle: true }
        }))
      });
    } catch (e) { console.warn(e); }
  });
}

export async function shareImage(dataUrl, name, title) {
  const { uri } = await Filesystem.writeFile({ path: name, data: dataUrl.split(',')[1], directory: Directory.Cache });
  await Share.share({ title, files: [uri] }).catch(() => {}); // closing the share sheet also rejects
}
export async function shareText(text, name, title) {
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title, files: [uri] }).catch(() => {});
}

export function listen({ onBack, onResume }) {
  if (isNative) {
    App.addListener('backButton', () => { if (!onBack()) App.minimizeApp(); });
    App.addListener('resume', onResume);
    LocalNotifications.addListener('localNotificationActionPerformed', onResume);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onResume(); });
}
