import { useEffect, useState } from 'react';
import type { PomoData } from '@/types';
import { computeElapsedMs } from '@/features/pomodoro/lib/elapsed';

// Timers may fire a moment early; this keeps the render safely past the boundary.
const MARGIN_MS = 20;

/**
 * Re-renders right after each full second of a running session. A fixed 1 s interval drifts
 * against those boundaries, so the clock would now and then skip a number.
 */
export function useSecondTick(pomo: PomoData | null): void {
  const [, setTick] = useState(0);

  useEffect(() => {
    // The clock of a paused or ended session stands still.
    if (!pomo || pomo.pausedAt || pomo.endedAt) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const delay = 1000 - (computeElapsedMs(pomo) % 1000) + MARGIN_MS;
      timer = setTimeout(() => {
        setTick((t) => t + 1);
        schedule();
      }, delay);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [pomo]);
}
