import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import NotificationsSection from '@/features/settings/components/NotificationsSection';
import {
  getPomodoroNotificationPermission,
  requestPomodoroNotificationPermission,
  sendTestNotification,
  getExactAlarmPermission,
  requestExactAlarmPermission,
} from '@/features/pomodoro/lib/notifications';
import {
  getNotificationPrefs,
  loadNotificationPrefs,
  resetNotificationPrefsForTests,
} from '@/features/pomodoro/lib/notifications/preferences';
import { strings } from '@/shared/lib/strings';

jest.mock('@/features/pomodoro/lib/ongoingTimer', () => ({ isOngoingTimerSupported: true }));
jest.mock('@/features/pomodoro/lib/notifications', () => ({
  getPomodoroNotificationPermission: jest.fn(),
  requestPomodoroNotificationPermission: jest.fn(),
  getExactAlarmPermission: jest.fn(),
  requestExactAlarmPermission: jest.fn(),
  sendTestNotification: jest.fn(),
}));
jest.mock('lucide-react-native', () => ({
  Bell: () => null,
  BellRing: () => null,
  Plus: () => null,
}));
const mockShowToast = jest.fn();
jest.mock('@/shared/providers/ToastContext', () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));
let mockIsWeb = true;
jest.mock('@/shared/lib/platform', () => {
  const actual =
    jest.requireActual<typeof import('@/shared/lib/platform')>('@/shared/lib/platform');
  return Object.defineProperty({ ...actual }, 'isWeb', { get: () => mockIsWeb });
});
jest.mock('@/shared/providers/ThemeContext', () => {
  const { lightColors } = jest.requireActual<typeof import('@/shared/constants/theme')>(
    '@/shared/constants/theme'
  );
  return { useTheme: () => ({ colors: lightColors, isDark: false }) };
});

const getPermission = getPomodoroNotificationPermission as jest.Mock;
const requestPermission = requestPomodoroNotificationPermission as jest.Mock;
const getExactAlarm = getExactAlarmPermission as jest.Mock;
const requestExactAlarm = requestExactAlarmPermission as jest.Mock;
const sendTest = sendTestNotification as jest.Mock;
const t = strings.settings.notifications;

async function renderSection() {
  const view = await render(<NotificationsSection open onToggle={() => {}} />);
  await waitFor(() => expect(view.getByLabelText(t.pomodoroEnd).props.disabled).not.toBe(true));
  return view;
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockIsWeb = true;
  getExactAlarm.mockResolvedValue('granted');
  await AsyncStorage.clear();
  resetNotificationPrefsForTests();
  await loadNotificationPrefs();
  getPermission.mockResolvedValue('granted');
  sendTest.mockResolvedValue('granted');
});

it('shows nothing but the header while closed', async () => {
  const { queryByText, getByText } = await render(
    <NotificationsSection open={false} onToggle={() => {}} />
  );
  expect(getByText(t.title)).toBeTruthy();
  expect(queryByText(t.test)).toBeNull();
});

it('shows the permission state', async () => {
  const { findByText } = await renderSection();
  expect(await findByText(strings.pomodoro.notificationsOn)).toBeTruthy();
});

it('turns Pomodoro notifications off and back on, and toggles the sound', async () => {
  const { getByLabelText } = await renderSection();
  await fireEvent(getByLabelText(t.pomodoroEnd), 'valueChange', false);
  expect(getNotificationPrefs().prefs.enabled).toBe(false);
  // Sound has no effect while they are off.
  expect(getByLabelText(t.sound).props.disabled).toBe(true);

  await fireEvent(getByLabelText(t.pomodoroEnd), 'valueChange', true);
  await fireEvent(getByLabelText(t.sound), 'valueChange', false);
  expect(getNotificationPrefs().prefs).toEqual({ enabled: true, sound: false, timer: true });
});

it('asks for permission when turning them on if it was never asked', async () => {
  getPermission.mockResolvedValue('default');
  requestPermission.mockResolvedValue('granted');
  const { getByLabelText, findByText } = await renderSection();
  await findByText(strings.pomodoro.notificationsAsk);
  await fireEvent(getByLabelText(t.pomodoroEnd), 'valueChange', false);
  expect(requestPermission).not.toHaveBeenCalled();
  await fireEvent(getByLabelText(t.pomodoroEnd), 'valueChange', true);
  expect(requestPermission).toHaveBeenCalledTimes(1);
});

it('sends a test notification with the sound option and confirms it', async () => {
  const { getByLabelText, getByText, findByText } = await renderSection();
  await findByText(strings.pomodoro.notificationsOn);
  await fireEvent(getByLabelText(t.sound), 'valueChange', false);
  await fireEvent.press(getByText(t.test));
  await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(t.testSent));
  expect(sendTest).toHaveBeenCalledWith({ sound: false });
  expect(requestPermission).not.toHaveBeenCalled();
});

it('asks for permission before the test when it was never asked', async () => {
  getPermission.mockResolvedValue('default');
  requestPermission.mockResolvedValue('granted');
  const { getByText, findByText } = await renderSection();
  await findByText(strings.pomodoro.notificationsAsk);
  await fireEvent.press(getByText(t.test));
  await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(t.testSent));
  expect(requestPermission).toHaveBeenCalledTimes(1);
  expect(requestPermission.mock.invocationCallOrder[0]).toBeLessThan(
    sendTest.mock.invocationCallOrder[0]
  );
});

it('explains why the test could not be shown', async () => {
  getPermission.mockResolvedValue('denied');
  sendTest.mockResolvedValue('denied');
  const { getByText, findByText } = await renderSection();
  await findByText(strings.pomodoro.notificationsBlockedWeb);
  await fireEvent.press(getByText(t.test));
  await waitFor(() =>
    expect(mockShowToast).toHaveBeenCalledWith(strings.pomodoro.notificationsBlockedWeb, 'error')
  );

  sendTest.mockResolvedValue('default');
  await fireEvent.press(getByText(t.test));
  await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(t.testNotAllowed, 'error'));
});

it('opens the system settings when blocked on native', async () => {
  mockIsWeb = false;
  getPermission.mockResolvedValue('denied');
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  const { findByText } = await renderSection();
  expect(await findByText(strings.pomodoro.notificationsBlockedNative)).toBeTruthy();
  await fireEvent.press(await findByText(strings.pomodoro.notificationsOpenSettings));
  expect(openSettings).toHaveBeenCalled();
});

it('disables the test where notifications are not supported', async () => {
  getPermission.mockResolvedValue('unsupported');
  const { getByText, findByText } = await renderSection();
  await findByText(strings.pomodoro.notificationsUnsupported);
  await fireEvent.press(getByText(t.test));
  expect(sendTest).not.toHaveBeenCalled();
});

it('offers on-time delivery when Android would deliver the notification late', async () => {
  mockIsWeb = false;
  getExactAlarm.mockResolvedValue('default');
  requestExactAlarm.mockResolvedValue('granted');
  const { findByText, queryByText } = await renderSection();
  await fireEvent.press(await findByText(strings.pomodoro.exactAlarmAllow));
  expect(requestExactAlarm).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(queryByText(strings.pomodoro.exactAlarmOff)).toBeNull());
});

it('does not mention on-time delivery when it is already allowed', async () => {
  const { findByText, queryByText } = await renderSection();
  await findByText(strings.pomodoro.notificationsOn);
  expect(queryByText(strings.pomodoro.exactAlarmAllow)).toBeNull();
});

it('turns the running timer notification off', async () => {
  const { getByLabelText } = await renderSection();
  await fireEvent(getByLabelText(t.timer), 'valueChange', false);
  expect(getNotificationPrefs().prefs.timer).toBe(false);
});
