export interface OngoingTimer {
  sessionId: number;
  countDown: boolean;
  /** Running: end of a countdown, or the moment a count-up clock was at zero (ms epoch). */
  anchor: number;
  /** Paused: the frozen time left (countdown) or time passed (count-up); null while running. */
  pausedMs: number | null;
}

/** A button tapped on the notification. */
export interface OngoingTimerAction {
  action: 'pause' | 'resume' | 'stop';
  sessionId: number;
  /** When it was tapped (ms epoch); the app may apply it later. */
  at: number;
}
