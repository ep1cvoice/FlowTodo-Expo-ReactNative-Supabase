import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { usePomodoroActions, usePomodoroState } from '@/features/pomodoro/PomodoroContext';
import {
  subscribeOngoingTimerActions,
  takeOngoingTimerActions,
} from '@/features/pomodoro/lib/ongoingTimer';
import { useTasksState } from '@/features/tasks/TasksContext';
import { logger } from '@/shared/lib/logger';

/**
 * Applies the buttons tapped on the timer notification to the session, as of the moment they
 * were tapped. Waits until the session and the tasks (for the history record's name) are loaded.
 */
export function useOngoingTimerActions(): void {
  const { activePomo, loading } = usePomodoroState();
  const { pausePomo, resumePomo, endPomo } = usePomodoroActions();
  const { activeTasks, loading: tasksLoading } = useTasksState();
  const ready = !loading && !tasksLoading;

  const latest = useRef({ activePomo, activeTasks });
  useEffect(() => {
    latest.current = { activePomo, activeTasks };
  });
  // Taps are applied one at a time, in the order they were made.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!ready) return;
    const drain = () => {
      queue.current = queue.current.then(async () => {
        for (const { action, sessionId, at } of await takeOngoingTimerActions()) {
          const session = latest.current.activePomo;
          // A tap on the notification of a session that is already gone is ignored.
          if (!session || session.id !== sessionId) continue;
          try {
            if (action === 'pause') await pausePomo(at);
            else if (action === 'resume') await resumePomo(at);
            else {
              const task = latest.current.activeTasks.find((t) => t.id === session.taskId);
              await endPomo(task?.title, at);
            }
          } catch (err) {
            logger.warn(
              `Failed to ${action} from the notification:`,
              (err as Error)?.message ?? err
            );
          }
        }
      });
    };
    drain();
    const unsubscribe = subscribeOngoingTimerActions(drain);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') drain();
    });
    return () => {
      unsubscribe();
      appState?.remove();
    };
  }, [ready, pausePomo, resumePomo, endPomo]);
}
