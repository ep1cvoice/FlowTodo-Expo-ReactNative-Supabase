import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  DEFAULT_NOTIFICATION_PREFS,
  getNotificationPrefs,
  loadNotificationPrefs,
  NOTIFICATION_PREFS_STORAGE_KEY,
  resetNotificationPrefsForTests,
  setNotificationPrefs,
  useNotificationPrefs,
} from '@/features/pomodoro/lib/notifications/preferences';

jest.mock('@/shared/lib/logger', () => ({ logger: { warn: jest.fn() } }));

beforeEach(async () => {
  await AsyncStorage.clear();
  resetNotificationPrefsForTests();
});

it('defaults to notifications with sound', async () => {
  await loadNotificationPrefs();
  expect(getNotificationPrefs()).toEqual({ prefs: DEFAULT_NOTIFICATION_PREFS, loaded: true });
  expect(DEFAULT_NOTIFICATION_PREFS).toEqual({ enabled: true, sound: true, timer: true });
});

it('reads the stored options', async () => {
  await AsyncStorage.setItem(
    NOTIFICATION_PREFS_STORAGE_KEY,
    JSON.stringify({ enabled: false, sound: false })
  );
  await loadNotificationPrefs();
  expect(getNotificationPrefs().prefs).toEqual({ enabled: false, sound: false, timer: true });
});

it('falls back to defaults for damaged or partial values', async () => {
  await AsyncStorage.setItem(NOTIFICATION_PREFS_STORAGE_KEY, '{not json');
  await loadNotificationPrefs();
  expect(getNotificationPrefs().prefs).toEqual(DEFAULT_NOTIFICATION_PREFS);

  resetNotificationPrefsForTests();
  await AsyncStorage.setItem(NOTIFICATION_PREFS_STORAGE_KEY, JSON.stringify({ sound: 'no' }));
  await loadNotificationPrefs();
  expect(getNotificationPrefs().prefs).toEqual(DEFAULT_NOTIFICATION_PREFS);
});

it('saves a change and keeps the other option', async () => {
  await loadNotificationPrefs();
  setNotificationPrefs({ sound: false });
  expect(getNotificationPrefs().prefs).toEqual({ enabled: true, sound: false, timer: true });
  await waitFor(async () =>
    expect(JSON.parse((await AsyncStorage.getItem(NOTIFICATION_PREFS_STORAGE_KEY))!)).toEqual({
      enabled: true,
      sound: false,
      timer: true,
    })
  );
});

it('lets a change made during the first read win over the stored value', async () => {
  await AsyncStorage.setItem(NOTIFICATION_PREFS_STORAGE_KEY, JSON.stringify({ enabled: true }));
  const load = loadNotificationPrefs();
  setNotificationPrefs({ enabled: false });
  await load;
  expect(getNotificationPrefs().prefs.enabled).toBe(false);
});

it('re-renders subscribers on change', async () => {
  const { result } = await renderHook(() => useNotificationPrefs());
  await waitFor(() => expect(result.current.loaded).toBe(true));
  await act(async () => setNotificationPrefs({ enabled: false }));
  expect(result.current.prefs.enabled).toBe(false);
});
