import React from 'react';
import { formatTime } from '../hooks/useTimer.js';

export default function Timer({ ms, isActive, unlimited, gameOver }) {
  const critical = !unlimited && ms <= 30000 && ms > 0 && !gameOver;
  const text = formatTime(ms, unlimited);

  let className = 'timer-display';
  if (unlimited) className += ' unlimited';
  else if (critical) className += ' critical';
  else if (isActive && !gameOver) className += ' active';

  return (
    <div className={className} aria-label={`Timer: ${text}`} aria-live={isActive ? 'polite' : 'off'}>
      {unlimited ? `⏱ ${text}` : text}
    </div>
  );
}
