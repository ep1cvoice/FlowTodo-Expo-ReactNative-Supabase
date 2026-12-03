import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';
import {
  loadNotificationPrefs,
  resetNotificationPrefsForTests,
  setNotificationPrefs,
} from '@/features/pomodoro/lib/notifications/preferences';
import { hideOngoingTimer, showOngoingTimer } from '@/features/pomodoro/lib/ongoingTimer';
import {
  planOngoingTimer,
  useOngoingTimerNotification,
} from '@/features/pomodoro/lib/useOngoingTimerNotification';

jest.mock('@/features/pomodoro/lib/ongoingTimer', () => ({
  showOngoingTimer: jest.fn().mockResolvedValue(undefined),
  hideOngoingTimer: jest.fn().mockResolvedValue(undefined),
}));

const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);

const pomo = (over: Record<string, unknown> = {}): any => ({
  id: 1,
  taskId: 7,
  startedAt: new Date(NOW - 60_000).toISOString(),
  endedAt: null,
  duration: 1500,
  elapsed: 0,
  pausedAt: null,
  pausedOnLogout: false,
  ...over,
});

describe('planOngoingTimer', () => {
  it('counts down to the end of the session', () => {
    expect(planOngoingTimer(pomo(), 'countdown', NOW)).toEqual({
      sessionId: 1,
      anchor: NOW + 1_440_000,
      countDown: true,
      pausedMs: null,
    });
  });

  it('counts up from the start', () => {
    expect(planOngoingTimer(pomo(), 'countup', NOW)).toEqual({
      sessionId: 1,
      anchor: NOW - 60_000,
      countDown: false,
      pausedMs: null,
    });
  });

  it('freezes the clock of a paused session', () => {
    const paused = pomo({ pausedAt: new Date(NOW).toISOString(), elapsed: 100_000 });
    expect(planOngoingTimer(paused, 'countdown', NOW)?.pausedMs).toBe(1_400_000);
    expect(planOngoingTimer(paused, 'countup', NOW)?.pausedMs).toBe(100_000);
  });

  it('has nothing to show without a session or after its end', () => {
    expect(planOngoingTimer(null, 'countdown', NOW)).toBeNull();
    expect(planOngoingTimer(pomo({ endedAt: 'x' }), 'countdown', NOW)).toBeNull();
    expect(planOngoingTimer(pomo({ duration: 30 }), 'countdown', NOW)).toBeNull();
  });
});

describe('useOngoingTimerNotification', () => {
  const running = () => pomo({ startedAt: new Date().toISOString() });

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    resetNotificationPrefsForTests();
    await loadNotificationPrefs();
  });

  it('shows the clock, freezes it on pause and hides it when the session ends', async () => {
    const session = running();
    const hook = await renderHook(
      ({ p }: { p: any }) => useOngoingTimerNotification(p, 'countdown'),
      { initialProps: { p: session } }
    );
    expect(showOngoingTimer).toHaveBeenCalledTimes(1);
    await hook.rerender({ p: { ...session, pausedAt: new Date().toISOString() } });
    expect(showOngoingTimer).toHaveBeenLastCalledWith(
      expect.objectContaining({ pausedMs: expect.any(Number) })
    );
    await hook.rerender({ p: null });
    expect(hideOngoingTimer).toHaveBeenCalledTimes(1);
  });

  it('follows the options from Settings', async () => {
    const session = running();
    await renderHook(() => useOngoingTimerNotification(session, 'countdown'));
    await act(async () => setNotificationPrefs({ timer: false }));
    expect(hideOngoingTimer).toHaveBeenCalledTimes(1);
    await act(async () => setNotificationPrefs({ timer: true, enabled: false }));
    expect(showOngoingTimer).toHaveBeenCalledTimes(1);
  });

  it('does nothing while the session is loading', async () => {
    await renderHook(() => useOngoingTimerNotification(null, 'countdown', false));
    expect(showOngoingTimer).not.toHaveBeenCalled();
    expect(hideOngoingTimer).not.toHaveBeenCalled();
  });
});
