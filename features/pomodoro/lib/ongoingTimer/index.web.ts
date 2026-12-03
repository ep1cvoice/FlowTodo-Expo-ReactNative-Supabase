import type { OngoingTimerAction } from '@/features/pomodoro/lib/ongoingTimer/types';

export const isOngoingTimerSupported = false;

export async function showOngoingTimer(): Promise<void> {}

export async function hideOngoingTimer(): Promise<void> {}

export async function takeOngoingTimerActions(): Promise<OngoingTimerAction[]> {
  return [];
}

export function subscribeOngoingTimerActions(): () => void {
  return () => {};
}
