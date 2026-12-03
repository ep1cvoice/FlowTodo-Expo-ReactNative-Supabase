import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  cancelPomodoroEndNotification,
  dismissPomodoroEndNotification,
  requestPomodoroNotificationPermission,
  schedulePomodoroEndNotification,
  sendTestNotification,
  getExactAlarmPermission,
  requestExactAlarmPermission,
} from '@/features/pomodoro/lib/notifications/index.native';
import { strings } from '@/shared/lib/strings';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('pomodoro-end'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
  deleteNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getExactAlarmPermissionsAsync: jest.fn().mockResolvedValue({ granted: true, canAskAgain: true }),
  requestExactAlarmPermissionsAsync: jest.fn(),
}));
jest.mock('@/shared/lib/logger', () => ({ logger: { warn: jest.fn() } }));
jest.mock('@/shared/lib/platform', () => ({ isAndroid: true }));

const mocked = Notifications as unknown as Record<string, jest.Mock>;
// Installed when the module loads, before `beforeEach` clears the mock records.
const handler = mocked.setNotificationHandler.mock.calls[0][0];

beforeEach(() => jest.clearAllMocks());

it('sets up once and schedules a date notification with a fixed id', async () => {
  await schedulePomodoroEndNotification(1_000_000);
  expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
    'pomodoro_alarm',
    expect.objectContaining({ sound: 'pomodoro_alarm.wav' })
  );
  // The channel of earlier builds has the default sound, which can never be changed.
  expect(mocked.deleteNotificationChannelAsync).toHaveBeenCalledWith('pomodoro');
  // While the app is in front the in-app alarm rings instead.
  const setState = (state: string) =>
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: state });
  setState('active');
  await expect(handler.handleNotification({})).resolves.toMatchObject({
    shouldShowBanner: false,
    shouldPlaySound: false,
  });
  setState('background');
  await expect(handler.handleNotification({})).resolves.toMatchObject({
    shouldShowBanner: true,
    shouldPlaySound: true,
  });
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: 'pomodoro-end',
    content: expect.objectContaining({
      title: strings.pomodoro.notificationTitle,
      body: strings.pomodoro.notificationBody,
    }),
    // An alarm clock alarm is not deferred by battery optimizations.
    trigger: { type: 'date', date: 1_000_000, channelId: 'pomodoro_alarm', delivery: 'alarmClock' },
  });
});

it('asks for permission only when it can still be asked', async () => {
  mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true });
  await requestPomodoroNotificationPermission();
  expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);

  mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
  await requestPomodoroNotificationPermission();
  mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: true, canAskAgain: true });
  await requestPomodoroNotificationPermission();
  expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});

it('cancels the scheduled request and dismisses the shown one separately', async () => {
  await cancelPomodoroEndNotification();
  expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith('pomodoro-end');
  expect(mocked.dismissNotificationAsync).not.toHaveBeenCalled();
  await dismissPomodoroEndNotification();
  expect(mocked.dismissNotificationAsync).toHaveBeenCalledWith('pomodoro-end');
});

it('runs operations in call order, so a quick cancel cannot overtake a schedule', async () => {
  const order: string[] = [];
  mocked.scheduleNotificationAsync.mockImplementationOnce(async () => {
    await new Promise((r) => setTimeout(r, 10));
    order.push('schedule');
  });
  mocked.cancelScheduledNotificationAsync.mockImplementationOnce(async () => {
    order.push('cancel');
  });
  const scheduled = schedulePomodoroEndNotification(1);
  await cancelPomodoroEndNotification();
  await scheduled;
  expect(order).toEqual(['schedule', 'cancel']);
});

it('keeps working after a failed operation', async () => {
  mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('boom'));
  await schedulePomodoroEndNotification(1);
  await cancelPomodoroEndNotification();
  expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalled();
});

it('never throws when the native module fails', async () => {
  mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('boom'));
  await expect(schedulePomodoroEndNotification(1)).resolves.toBeUndefined();
});

it('uses a silent channel and no sound when the sound option is off', async () => {
  await schedulePomodoroEndNotification(2_000_000, { sound: false });
  expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
    'pomodoro_silent',
    expect.objectContaining({ sound: null })
  );
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: expect.objectContaining({ sound: false }),
      trigger: {
        type: 'date',
        date: 2_000_000,
        channelId: 'pomodoro_silent',
        delivery: 'alarmClock',
      },
    })
  );
});

describe('sendTestNotification', () => {
  it('delivers a test notification right away when allowed', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: true, canAskAgain: true });
    await expect(sendTestNotification()).resolves.toBe('granted');
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'pomodoro-test',
      content: expect.objectContaining({
        title: strings.pomodoro.notificationTestTitle,
        body: strings.pomodoro.notificationTestBody,
        sound: 'pomodoro_alarm.wav',
      }),
      trigger: { channelId: 'pomodoro_alarm' },
    });
  });

  it('is shown even while the app is in front', async () => {
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
    await expect(
      handler.handleNotification({ request: { identifier: 'pomodoro-test' } })
    ).resolves.toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });
    await expect(
      handler.handleNotification({ request: { identifier: 'pomodoro-end' } })
    ).resolves.toMatchObject({ shouldShowBanner: false });
  });

  it('sends nothing without permission and reports the state', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    await expect(sendTestNotification()).resolves.toBe('denied');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('follows the sound option', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: true, canAskAgain: true });
    await sendTestNotification({ sound: false });
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ sound: false }),
        trigger: { channelId: 'pomodoro_silent' },
      })
    );
  });
});

describe('exact alarm permission', () => {
  it('reads the state', async () => {
    mocked.getExactAlarmPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      canAskAgain: true,
    });
    await expect(getExactAlarmPermission()).resolves.toBe('default');
  });

  it('reschedules the pending notification as exact once allowed', async () => {
    const fireAt = Date.now() + 60_000;
    await schedulePomodoroEndNotification(fireAt, { sound: false });
    mocked.scheduleNotificationAsync.mockClear();
    mocked.requestExactAlarmPermissionsAsync.mockResolvedValueOnce({
      granted: true,
      canAskAgain: true,
    });
    await expect(requestExactAlarmPermission()).resolves.toBe('granted');
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'pomodoro-end',
        trigger: expect.objectContaining({ date: fireAt, channelId: 'pomodoro_silent' }),
      })
    );
  });

  it('does not bring back a cancelled notification', async () => {
    await schedulePomodoroEndNotification(Date.now() + 60_000);
    await cancelPomodoroEndNotification();
    mocked.scheduleNotificationAsync.mockClear();
    mocked.requestExactAlarmPermissionsAsync.mockResolvedValueOnce({
      granted: true,
      canAskAgain: true,
    });
    await requestExactAlarmPermission();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('falls back to reading the state when the settings screen cannot be opened', async () => {
    mocked.requestExactAlarmPermissionsAsync.mockRejectedValueOnce(new Error('not declared'));
    mocked.getExactAlarmPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      canAskAgain: false,
    });
    await expect(requestExactAlarmPermission()).resolves.toBe('denied');
  });
});
