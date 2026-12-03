// End-of-session system notification. Implemented per platform:
// - native (index.native.ts): a local notification scheduled with expo-notifications, so it
//   fires even while the app is suspended or killed.
// - web (index.web.ts): the Notification API through the service worker, fired by a timer in
//   the page (browsers have no scheduled local notifications).

import type {
  NotificationPermissionState,
  PomodoroNotificationOptions,
} from '@/features/pomodoro/lib/notifications/types';
export type { NotificationPermissionState, PomodoroNotificationOptions };

export function getPomodoroNotificationPermission(): Promise<NotificationPermissionState>;

/**
 * Asks for notification permission if it can still be asked and resolves with the resulting
 * state. Call from a user gesture (browsers ignore requests outside one).
 */
export function requestPomodoroNotificationPermission(): Promise<NotificationPermissionState>;

/** Schedules the "session finished" notification at `fireAt` (ms epoch), replacing any other. */
export function schedulePomodoroEndNotification(
  fireAt: number,
  options?: PomodoroNotificationOptions
): Promise<void>;

/** Cancels the scheduled notification (one already shown stays). */
export function cancelPomodoroEndNotification(): Promise<void>;

/** Removes the notification if it is already shown. */
export function dismissPomodoroEndNotification(): Promise<void>;

/**
 * Shows a sample notification right away, even while the app is in front. Resolves with the
 * permission state; the notification is only shown when it is `granted`. Does not ask for
 * permission (call `requestPomodoroNotificationPermission` first).
 */
export function sendTestNotification(
  options?: PomodoroNotificationOptions
): Promise<NotificationPermissionState>;

/**
 * Android 12+: whether the end notification can ring at the exact time. Without it Android
 * delivers it at an approximate time (often minutes late). Always `granted` elsewhere.
 */
export function getExactAlarmPermission(): Promise<NotificationPermissionState>;

/**
 * Opens the system screen that allows exact alarms and resolves with the state once the user
 * returns. A pending end notification is rescheduled as exact when it is granted.
 */
export function requestExactAlarmPermission(): Promise<NotificationPermissionState>;
