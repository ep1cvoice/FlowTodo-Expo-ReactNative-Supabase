import type { NotificationPermissionState } from '@/features/pomodoro/lib/notifications/types';
import { strings } from '@/shared/lib/strings';

/** What the permission button does: ask, open the system settings, or nothing to offer. */
export type NotificationPermissionAction = 'request' | 'openSettings' | null;

export interface NotificationPermissionView {
  text: string;
  action: NotificationPermissionAction;
}

/** Explains the notification permission state and what the user can do about it. */
export function describeNotificationPermission(
  state: NotificationPermissionState,
  promptSuppressed: boolean,
  isWeb: boolean
): NotificationPermissionView {
  switch (state) {
    case 'granted':
      return { text: strings.pomodoro.notificationsOn, action: null };
    case 'denied':
      // Browsers have no API to open the site settings; the text explains where they are.
      return isWeb
        ? { text: strings.pomodoro.notificationsBlockedWeb, action: null }
        : { text: strings.pomodoro.notificationsBlockedNative, action: 'openSettings' };
    case 'unsupported':
      return { text: strings.pomodoro.notificationsUnsupported, action: null };
    default:
      return {
        text: promptSuppressed
          ? strings.pomodoro.notificationsNoPrompt
          : strings.pomodoro.notificationsAsk,
        action: 'request',
      };
  }
}
