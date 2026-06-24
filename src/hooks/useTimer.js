import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useTimer — manages dual countdown (or count-up) clocks for chess.
 *
 * @param {object} timeControl  — { minutes, increment } from setup
 * @param {string} activeColor  — 'w' | 'b' (which clock is running)
 * @param {boolean} paused      — halts both clocks when true
 * @param {function} onFlagFall — called with color ('w'|'b') when timer hits 0
 */
export function useTimer(timeControl, activeColor, paused, onFlagFall) {
  const unlimited = !timeControl || timeControl.minutes === 0;
  const initialMs = unlimited ? 0 : timeControl.minutes * 60 * 1000;

  const [whiteMs, setWhiteMs] = useState(initialMs);
  const [blackMs, setBlackMs] = useState(initialMs);
  const [elapsed, setElapsed] = useState(0); // for unlimited mode

  const prevActiveColor = useRef(activeColor);
  const intervalRef = useRef(null);
  const flagFiredRef = useRef(false);

  // When active color changes (a move was made), apply increment to the player who just moved
  useEffect(() => {
    const prev = prevActiveColor.current;
    if (prev !== activeColor && timeControl && timeControl.increment > 0 && !unlimited) {
      const incMs = timeControl.increment * 1000;
      if (prev === 'w') {
        setWhiteMs(ms => ms + incMs);
      } else {
        setBlackMs(ms => ms + incMs);
      }
    }
    prevActiveColor.current = activeColor;
  }, [activeColor, timeControl, unlimited]);

  useEffect(() => {
    if (paused) {
      clearInterval(intervalRef.current);
      return;
    }

    if (unlimited) {
      intervalRef.current = setInterval(() => {
        setElapsed(e => e + 100);
      }, 100);
      return () => clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      if (activeColor === 'w') {
        setWhiteMs(ms => {
          const next = ms - 100;
          if (next <= 0 && !flagFiredRef.current) {
            flagFiredRef.current = true;
            onFlagFall && onFlagFall('w');
            return 0;
          }
          return Math.max(0, next);
        });
      } else {
        setBlackMs(ms => {
          const next = ms - 100;
          if (next <= 0 && !flagFiredRef.current) {
            flagFiredRef.current = true;
            onFlagFall && onFlagFall('b');
            return 0;
          }
          return Math.max(0, next);
        });
      }
    }, 100);

    return () => clearInterval(intervalRef.current);
  }, [activeColor, paused, unlimited, onFlagFall]);

  const resetTimers = useCallback((newTimeControl) => {
    flagFiredRef.current = false;
    const isUnlimited = !newTimeControl || newTimeControl.minutes === 0;
    const ms = isUnlimited ? 0 : newTimeControl.minutes * 60 * 1000;
    setWhiteMs(ms);
    setBlackMs(ms);
    setElapsed(0);
  }, []);

  const setTimers = useCallback((white, black) => {
    setWhiteMs(white);
    setBlackMs(black);
  }, []);

  return {
    whiteMs: unlimited ? elapsed : whiteMs,
    blackMs: unlimited ? elapsed : blackMs,
    unlimited,
    resetTimers,
    setTimers,
  };
}

/**
 * Format milliseconds as MM:SS or H:MM:SS
 */
export function formatTime(ms, unlimited = false) {
  if (unlimited) {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
