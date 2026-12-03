// Ongoing notification for the active session, with pause / resume / stop buttons and a live
// clock. Android only (index.native.ts, through the local module in modules/pomodoro-timer); a
// no-op on iOS and web, which cannot show a ticking notification.

import type { OngoingTimer, OngoingTimerAction } from '@/features/pomodoro/lib/ongoingTimer/types';
export type { OngoingTimer, OngoingTimerAction };

export const isOngoingTimerSupported: boolean;

export function showOngoingTimer(timer: OngoingTimer): Promise<void>;

export function hideOngoingTimer(): Promise<void>;

/** Returns the button taps not applied yet, oldest first, and forgets them. */
export function takeOngoingTimerActions(): Promise<OngoingTimerAction[]>;

/** Calls `listener` when a button is tapped while the app is running. Returns the unsubscribe. */
export function subscribeOngoingTimerActions(listener: () => void): () => void;
