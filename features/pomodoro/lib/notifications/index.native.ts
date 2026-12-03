import { AppState } from 'react-native';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  deleteNotificationChannelAsync,
  dismissNotificationAsync,
  getExactAlarmPermissionsAsync,
  getPermissionsAsync,
  requestExactAlarmPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { isAndroid } from '@/shared/lib/platform';
import { strings } from '@/shared/lib/strings';
import { logger } from '@/shared/lib/logger';
import type {
  NotificationPermissionState,
  PomodoroNotificationOptions,
} from '@/features/pomodoro/lib/notifications/types';

const NOTIFICATION_ID = 'pomodoro-end';
const TEST_NOTIFICATION_ID = 'pomodoro-test';
// Android fixes a channel's sound when it is created, so the silent option needs its own channel,
// and a changed sound needs a new channel id.
const CHANNEL_ID = 'pomodoro_alarm';
const SILENT_CHANNEL_ID = 'pomodoro_silent';
// Created by earlier builds with the default sound (the alarm file was not bundled yet).
const LEGACY_CHANNEL_IDS = ['pomodoro'];
// Bundled through the expo-notifications config plugin `sounds` option (app.json). Android
// raw resource names allow only [a-z0-9_], so the file name must stay in that form.
const SOUND = 'pomodoro_alarm.wav';

// Set when the module loads, so it is in place before any notification can arrive in this
// process. While the app is open the in-app alarm (modal + sound) takes over, so the system
// notification is only presented when the app is not active. A test notification is always
// presented: it is sent from the open app.
setNotificationHandler({
  handleNotification: async (notification) => {
    const show =
      AppState.currentState !== 'active' ||
      notification?.request?.identifier === TEST_NOTIFICATION_ID;
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});

const channels = new Map<string, Promise<unknown>>();
let legacyRemoved = false;

function ensureChannel(sound = true): Promise<unknown> {
  if (!isAndroid) return Promise.resolve();
  if (!legacyRemoved) {
    legacyRemoved = true;
    for (const id of LEGACY_CHANNEL_IDS) {
      deleteNotificationChannelAsync(id).catch(() => {});
    }
  }
  const id = sound ? CHANNEL_ID : SILENT_CHANNEL_ID;
  let channel = channels.get(id);
  if (!channel) {
    channel = setNotificationChannelAsync(id, {
      name: sound
        ? strings.pomodoro.notificationChannel
        : strings.pomodoro.notificationChannelSilent,
      importance: AndroidImportance.HIGH,
      sound: sound ? SOUND : null,
      vibrationPattern: [0, 500, 250, 500],
    }).catch((err) => {
      channels.delete(id);
      throw err;
    });
    channels.set(id, channel);
  }
  return channel;
}

const channelId = (sound: boolean) => (sound ? CHANNEL_ID : SILENT_CHANNEL_ID);

// Native calls are asynchronous, so a cancel issued right after a schedule (start, then an
// immediate pause) could otherwise overtake it and leave a notification for a paused session.
// Every operation runs after the previous one has settled.
let queue: Promise<void> = Promise.resolve();

function enqueue(label: string, op: () => Promise<unknown>): Promise<void> {
  const run = queue.then(op).then(
    () => undefined,
    (err) => {
      logger.warn(`Failed to ${label} pomodoro notification:`, (err as Error)?.message ?? err);
    }
  );
  queue = run;
  return run;
}

const toState = (p: { granted: boolean; canAskAgain: boolean }): NotificationPermissionState =>
  p.granted ? 'granted' : p.canAskAgain ? 'default' : 'denied';

export async function getPomodoroNotificationPermission(): Promise<NotificationPermissionState> {
  try {
    return toState(await getPermissionsAsync());
  } catch (err) {
    logger.warn('Failed to read notification permission:', (err as Error)?.message ?? err);
    return 'unsupported';
  }
}

export async function requestPomodoroNotificationPermission(): Promise<NotificationPermissionState> {
  let state: NotificationPermissionState = 'unsupported';
  await enqueue('request permission for', async () => {
    await ensureChannel();
    const current = await getPermissionsAsync();
    state = toState(current);
    if (state !== 'default') return;
    state = toState(await requestPermissionsAsync());
  });
  return state;
}

// The last scheduled end, so it can be rescheduled as exact once that permission is granted
// (an alarm keeps the timing it was set with).
let scheduled: { fireAt: number; sound: boolean } | null = null;

export function schedulePomodoroEndNotification(
  fireAt: number,
  { sound = true }: PomodoroNotificationOptions = {}
): Promise<void> {
  scheduled = { fireAt, sound };
  return enqueue('schedule', async () => {
    await ensureChannel(sound);
    // Scheduling with an existing identifier replaces that request.
    await scheduleNotificationAsync({
      identifier: NOTIFICATION_ID,
      content: {
        title: strings.pomodoro.notificationTitle,
        body: strings.pomodoro.notificationBody,
        sound: sound ? SOUND : false,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: fireAt,
        channelId: channelId(sound),
        // setAlarmClock(): delivered on time even with battery optimizations (OEM builds defer
        // ordinary exact alarms by minutes). Needs the exact alarm permission on Android 12+;
        // without it the system delivers the notification at an approximate time.
        delivery: 'alarmClock',
      },
    });
  });
}

export function cancelPomodoroEndNotification(): Promise<void> {
  scheduled = null;
  return enqueue('cancel', () => cancelScheduledNotificationAsync(NOTIFICATION_ID));
}

export function dismissPomodoroEndNotification(): Promise<void> {
  return enqueue('dismiss', () => dismissNotificationAsync(NOTIFICATION_ID));
}

export async function sendTestNotification({
  sound = true,
}: PomodoroNotificationOptions = {}): Promise<NotificationPermissionState> {
  const state = await getPomodoroNotificationPermission();
  if (state !== 'granted') return state;
  await enqueue('send test', async () => {
    await ensureChannel(sound);
    await scheduleNotificationAsync({
      identifier: TEST_NOTIFICATION_ID,
      content: {
        title: strings.pomodoro.notificationTestTitle,
        body: strings.pomodoro.notificationTestBody,
        sound: sound ? SOUND : false,
      },
      // Delivered right away; Android still needs the channel that carries the sound setting.
      trigger: isAndroid ? { channelId: channelId(sound) } : null,
    });
  });
  return state;
}

export async function getExactAlarmPermission(): Promise<NotificationPermissionState> {
  if (!isAndroid) return 'granted';
  try {
    return toState(await getExactAlarmPermissionsAsync());
  } catch (err) {
    logger.warn('Failed to read exact alarm permission:', (err as Error)?.message ?? err);
    return 'unsupported';
  }
}

export async function requestExactAlarmPermission(): Promise<NotificationPermissionState> {
  if (!isAndroid) return 'granted';
  let state: NotificationPermissionState;
  try {
    // Opens the "Alarms & reminders" system screen; resolves when the user comes back.
    state = toState(await requestExactAlarmPermissionsAsync());
  } catch (err) {
    logger.warn('Failed to request exact alarm permission:', (err as Error)?.message ?? err);
    return getExactAlarmPermission();
  }
  // The pending notification was set as an approximate alarm: set it again as an exact one.
  const pending = scheduled;
  if (state === 'granted' && pending && pending.fireAt > Date.now()) {
    await schedulePomodoroEndNotification(pending.fireAt, { sound: pending.sound });
  }
  return state;
}
