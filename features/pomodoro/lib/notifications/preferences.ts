import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/shared/lib/logger';

// Notification options chosen in Settings. Kept on the device (like the theme cache), not in
// the profile: notification permission is per device too.
export interface PomodoroNotificationPrefs {
  /** Notify when a countdown session ends while the app is in the background. */
  enabled: boolean;
  /** Play the alarm sound with the notification. */
  sound: boolean;
  /** Show a ticking notification while a session is running (Android). */
  timer: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: PomodoroNotificationPrefs = {
  enabled: true,
  sound: true,
  timer: true,
};

export const NOTIFICATION_PREFS_STORAGE_KEY = 'flowtodo.notificationPrefs';

interface Snapshot {
  prefs: PomodoroNotificationPrefs;
  /** False until the stored value has been read. */
  loaded: boolean;
}

let snapshot: Snapshot = { prefs: DEFAULT_NOTIFICATION_PREFS, loaded: false };
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function emit(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function parse(raw: string | null): PomodoroNotificationPrefs {
  if (!raw) return DEFAULT_NOTIFICATION_PREFS;
  try {
    const value = JSON.parse(raw) as Partial<PomodoroNotificationPrefs> | null;
    return {
      enabled:
        typeof value?.enabled === 'boolean' ? value.enabled : DEFAULT_NOTIFICATION_PREFS.enabled,
      sound: typeof value?.sound === 'boolean' ? value.sound : DEFAULT_NOTIFICATION_PREFS.sound,
      timer: typeof value?.timer === 'boolean' ? value.timer : DEFAULT_NOTIFICATION_PREFS.timer,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

/** Reads the stored options once; later calls return the same promise. */
export function loadNotificationPrefs(): Promise<void> {
  loading ??= Promise.resolve()
    .then(() => AsyncStorage.getItem(NOTIFICATION_PREFS_STORAGE_KEY))
    .then(
      (raw) => parse(raw ?? null),
      (err) => {
        logger.warn('Failed to read notification options:', (err as Error)?.message ?? err);
        return DEFAULT_NOTIFICATION_PREFS;
      }
    )
    .then((prefs) => {
      // A change made before the read finished wins over the stored value.
      if (!snapshot.loaded) emit({ prefs, loaded: true });
    });
  return loading;
}

export function getNotificationPrefs(): Snapshot {
  return snapshot;
}

export function setNotificationPrefs(patch: Partial<PomodoroNotificationPrefs>): void {
  const prefs = { ...snapshot.prefs, ...patch };
  emit({ prefs, loaded: true });
  Promise.resolve()
    .then(() => AsyncStorage.setItem(NOTIFICATION_PREFS_STORAGE_KEY, JSON.stringify(prefs)))
    .catch((err) => {
      logger.warn('Failed to save notification options:', (err as Error)?.message ?? err);
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadNotificationPrefs();
  return () => {
    listeners.delete(listener);
  };
}

/** Current notification options; `loaded` is false until they have been read from storage. */
export function useNotificationPrefs(): Snapshot {
  return useSyncExternalStore(subscribe, getNotificationPrefs, getNotificationPrefs);
}

/** Test helper: forget the cached value. */
export function resetNotificationPrefsForTests(): void {
  snapshot = { prefs: DEFAULT_NOTIFICATION_PREFS, loaded: false };
  loading = null;
}
