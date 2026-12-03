import { requireOptionalNativeModule } from 'expo';
import type { OngoingTimer, OngoingTimerAction } from '@/features/pomodoro/lib/ongoingTimer/types';
import { logger } from '@/shared/lib/logger';
import { strings } from '@/shared/lib/strings';

interface PomodoroTimerModule {
  show(options: Record<string, unknown>): Promise<void>;
  hide(): Promise<void>;
  takeActions(): Promise<string>;
  addListener(event: 'onAction', listener: () => void): { remove(): void };
}

// Null on iOS, and in builds made before the module was added.
const native = requireOptionalNativeModule<PomodoroTimerModule>('PomodoroTimer');

export const isOngoingTimerSupported = native !== null;

const warn = (what: string, err: unknown) =>
  logger.warn(`Failed to ${what} the pomodoro timer notification:`, (err as Error)?.message ?? err);

// Calls run one after another, so a hide cannot be overtaken by an earlier show.
let queue: Promise<void> = Promise.resolve();

function enqueue(op: (module: PomodoroTimerModule) => Promise<void>): Promise<void> {
  if (!native) return Promise.resolve();
  queue = queue.then(() => op(native)).catch((err) => warn('update', err));
  return queue;
}

export function showOngoingTimer(timer: OngoingTimer): Promise<void> {
  const t = strings.pomodoro;
  return enqueue((module) =>
    module.show({
      ...timer,
      // A string: session ids must not lose precision on the way back.
      sessionId: String(timer.sessionId),
      title: timer.countDown ? t.timerRunningCountdown : t.timerRunningCountUp,
      pausedTitle: t.timerPaused,
      pauseLabel: t.pause,
      resumeLabel: t.resume,
      stopLabel: t.timerStop,
      channelName: t.timerChannel,
    })
  );
}

export function hideOngoingTimer(): Promise<void> {
  return enqueue((module) => module.hide());
}

export async function takeOngoingTimerActions(): Promise<OngoingTimerAction[]> {
  if (!native) return [];
  try {
    const list = JSON.parse(await native.takeActions()) as {
      action: OngoingTimerAction['action'];
      sessionId: string;
      at: number;
    }[];
    return list.map((a) => ({ ...a, sessionId: Number(a.sessionId) }));
  } catch (err) {
    warn('read taps on', err);
    return [];
  }
}

export function subscribeOngoingTimerActions(listener: () => void): () => void {
  const sub = native?.addListener('onAction', listener);
  return () => sub?.remove();
}
