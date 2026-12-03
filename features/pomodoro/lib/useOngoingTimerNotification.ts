import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { PomoData } from '@/types';
import type { PomodoroMode } from '@/features/pomodoro/lib/displayTime';
import { computeElapsedMs } from '@/features/pomodoro/lib/elapsed';
import { useNotificationPrefs } from '@/features/pomodoro/lib/notifications/preferences';
import {
  hideOngoingTimer,
  showOngoingTimer,
  type OngoingTimer,
} from '@/features/pomodoro/lib/ongoingTimer';

/** What the notification should show for the session, or null when there is nothing to show. */
export function planOngoingTimer(
  pomo: PomoData | null,
  mode: PomodoroMode,
  now = Date.now()
): OngoingTimer | null {
  if (!pomo || pomo.endedAt) return null;
  const elapsed = computeElapsedMs(pomo, now);
  const countDown = mode === 'countdown';
  // Time left on a countdown, time passed when counting up.
  const value = countDown ? (Number(pomo.duration) || 0) * 1000 - elapsed : elapsed;
  if (countDown && value <= 0) return null;
  const base = { sessionId: pomo.id, countDown };
  if (pomo.pausedAt) return { ...base, anchor: 0, pausedMs: value };
  const anchor = countDown ? now + value : now - value;
  // Not rounded: the notification must change its seconds at the same moments as the app.
  return { ...base, anchor, pausedMs: null };
}

/** Keeps the timer notification in step with the active session (Android). */
export function useOngoingTimerNotification(
  pomo: PomoData | null,
  mode: PomodoroMode,
  /** False while the session is loading. */
  enabled = true
): void {
  const { prefs, loaded } = useNotificationPrefs();
  const ready = enabled && loaded;
  const timer = ready && prefs.enabled && prefs.timer ? planOngoingTimer(pomo, mode) : null;
  const sessionId = timer?.sessionId ?? null;
  const anchor = timer?.anchor ?? 0;
  const pausedMs = timer?.pausedMs ?? null;
  const countDown = timer?.countDown ?? false;

  useEffect(() => {
    if (!ready) return;
    if (sessionId === null) {
      void hideOngoingTimer();
      return;
    }
    const show = () => void showOngoingTimer({ sessionId, countDown, anchor, pausedMs });
    show();
    // Posted again when the app leaves or returns: the permission may have just been granted,
    // or the user may have swiped the notification away.
    const sub = AppState.addEventListener('change', show);
    return () => sub.remove();
  }, [ready, sessionId, countDown, anchor, pausedMs]);
}
