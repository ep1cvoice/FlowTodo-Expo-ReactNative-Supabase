import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
  getExactAlarmPermission,
  requestExactAlarmPermission,
  type NotificationPermissionState,
} from '@/features/pomodoro/lib/notifications';

export interface ExactAlarmPermission {
  /** Null until the first read finishes. Always `granted` outside Android 12+. */
  state: NotificationPermissionState | null;
  /** Opens the system screen; resolves with the new state when the user comes back. */
  request: () => Promise<NotificationPermissionState>;
}

/** Android exact alarm permission, re-read whenever the app comes back to front. */
export function useExactAlarmPermission(): ExactAlarmPermission {
  const [state, setState] = useState<NotificationPermissionState | null>(null);

  useEffect(() => {
    let cancelled = false;
    const read = () => {
      void getExactAlarmPermission().then((next) => {
        if (!cancelled) setState(next);
      });
    };
    read();
    // The user can change it in the system settings while the app is open.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') read();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  const request = useCallback(async () => {
    const next = await requestExactAlarmPermission();
    setState(next);
    return next;
  }, []);

  return { state, request };
}
