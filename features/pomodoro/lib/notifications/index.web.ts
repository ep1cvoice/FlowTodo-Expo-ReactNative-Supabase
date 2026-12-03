import { strings } from '@/shared/lib/strings';
import { logger } from '@/shared/lib/logger';
import type {
  NotificationPermissionState,
  PomodoroNotificationOptions,
} from '@/features/pomodoro/lib/notifications/types';

// Browsers cannot schedule local notifications, so a page timer fires it. A single (not
// chained) timeout in a hidden tab is only throttled to about one second, so it stays on
// time while the tab is in the background. iOS suspends the page entirely, so there the
// notification only appears once the PWA is reopened.
const TAG = 'pomodoro-end';
const TEST_TAG = 'pomodoro-test';
const ICON = '/apple-touch-icon.png';

let timer: ReturnType<typeof setTimeout> | null = null;

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

async function serviceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  // `ready` never settles when no worker is registered (localhost), so only ask when one is.
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.active ? registration : null;
}

async function display(title: string, options: NotificationOptions): Promise<void> {
  const registration = await serviceWorker();
  // Mobile browsers only allow notifications created through a service worker.
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}

async function show(sound: boolean): Promise<void> {
  if (!supported() || Notification.permission !== 'granted') return;
  // A page the user is looking at shows the in-app alarm instead. A visible but unfocused
  // window (another app on top on desktop) still gets the notification.
  if (document.visibilityState === 'visible' && document.hasFocus()) return;
  try {
    await display(strings.pomodoro.notificationTitle, {
      body: strings.pomodoro.notificationBody,
      tag: TAG,
      icon: ICON,
      requireInteraction: true,
      silent: !sound,
    });
  } catch (err) {
    logger.warn('Failed to show pomodoro notification:', (err as Error)?.message ?? err);
  }
}

export async function getPomodoroNotificationPermission(): Promise<NotificationPermissionState> {
  return supported() ? Notification.permission : 'unsupported';
}

export async function requestPomodoroNotificationPermission(): Promise<NotificationPermissionState> {
  if (!supported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    // Chrome stops showing the prompt after it was dismissed a few times; it then resolves
    // with 'default' right away.
    return await Notification.requestPermission();
  } catch (err) {
    logger.warn('Failed to request notification permission:', (err as Error)?.message ?? err);
    return Notification.permission;
  }
}

export async function schedulePomodoroEndNotification(
  fireAt: number,
  { sound = true }: PomodoroNotificationOptions = {}
): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = setTimeout(
    () => {
      timer = null;
      void show(sound);
    },
    Math.max(0, fireAt - Date.now())
  );
}

export async function cancelPomodoroEndNotification(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

export async function dismissPomodoroEndNotification(): Promise<void> {
  try {
    const registration = await serviceWorker();
    const shown = (await registration?.getNotifications({ tag: TAG })) ?? [];
    for (const notification of shown) notification.close();
  } catch (err) {
    logger.warn('Failed to close pomodoro notification:', (err as Error)?.message ?? err);
  }
}

export async function sendTestNotification({
  sound = true,
}: PomodoroNotificationOptions = {}): Promise<NotificationPermissionState> {
  const state = await getPomodoroNotificationPermission();
  if (state !== 'granted') return state;
  // Shown even while the page is focused: the user just asked for it.
  try {
    await display(strings.pomodoro.notificationTestTitle, {
      body: strings.pomodoro.notificationTestBody,
      tag: TEST_TAG,
      icon: ICON,
      silent: !sound,
    });
  } catch (err) {
    logger.warn('Failed to show test notification:', (err as Error)?.message ?? err);
  }
  return state;
}

// Browsers have no alarm permission: the page timer is as exact as the browser allows.
export async function getExactAlarmPermission(): Promise<NotificationPermissionState> {
  return 'granted';
}

export async function requestExactAlarmPermission(): Promise<NotificationPermissionState> {
  return 'granted';
}
