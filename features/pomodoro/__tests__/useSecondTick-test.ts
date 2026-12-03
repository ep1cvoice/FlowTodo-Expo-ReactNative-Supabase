import { act, renderHook } from '@testing-library/react-native';
import { computeElapsedMs } from '@/features/pomodoro/lib/elapsed';
import { useSecondTick } from '@/features/pomodoro/lib/useSecondTick';

const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);

const pomo = (over: Record<string, unknown> = {}): any => ({
  id: 1,
  taskId: 7,
  // 5.998 s into the session: just before a second boundary.
  startedAt: new Date(NOW - 5_998).toISOString(),
  endedAt: null,
  duration: 60,
  elapsed: 0,
  pausedAt: null,
  pausedOnLogout: false,
  ...over,
});

/** Renders the hook and records the whole second seen by each render. */
async function track(session: any) {
  const seen: number[] = [];
  const hook = await renderHook(() => {
    useSecondTick(session);
    seen.push(Math.floor(computeElapsedMs(session) / 1000));
  });
  return { seen, hook };
}

describe('useSecondTick', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  it('renders once just after every second of the session', async () => {
    const { seen, hook } = await track(pomo());
    for (let i = 0; i < 300; i += 1) await act(async () => jest.advanceTimersByTime(10));
    expect(seen).toEqual([5, 6, 7, 8]);
    await hook.unmount();
  });

  it('returns to the second boundary after a late timer', async () => {
    const { seen, hook } = await track(pomo());
    // The first timer runs 400 ms late.
    jest.setSystemTime(NOW + 400);
    await act(async () => jest.advanceTimersByTime(22));
    await act(async () => jest.advanceTimersByTime(600));
    expect(seen).toEqual([5, 6, 7]);
    await hook.unmount();
  });

  it('does not tick while the session is paused', async () => {
    const { seen, hook } = await track(pomo({ pausedAt: new Date(NOW).toISOString() }));
    await act(async () => jest.advanceTimersByTime(5000));
    expect(seen).toHaveLength(1);
    await hook.unmount();
  });
});
