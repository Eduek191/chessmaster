import React from 'react';
import Timer from './Timer.jsx';
import CapturedPieces from './CapturedPieces.jsx';

export default function PlayerPanel({
  color,
  name,
  isActive,
  isCheck,
  timerMs,
  unlimited,
  gameOver,
  capturedPieces,
  materialAdvantage,
  isAiThinking,
  mode,
}) {
  const isAI = mode === 'pvai' && color === 'b';
  const displayName = name || (color === 'w' ? 'White' : 'Black');
  const avatarPiece = color === 'w' ? '♔' : '♚';

  return (
    <div
      className={`player-panel${isActive ? ' active' : ''}${isCheck && isActive ? ' in-check' : ''}`}
      role="region"
      aria-label={`${displayName} player panel`}
    >
      <div className="player-avatar" aria-hidden="true">
        {avatarPiece}
      </div>

      <div className="player-info">
        <div className="player-name">
          {displayName}
          {isAI && (
            <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--text-muted)', fontWeight: 400 }}>
              AI
            </span>
          )}
        </div>
        <div style={{ marginTop: 3 }}>
          <CapturedPieces pieces={capturedPieces} capturedBy={color} />
        </div>
      </div>

      <div className="player-right">
        <Timer
          ms={timerMs}
          isActive={isActive && !gameOver}
          unlimited={unlimited}
          gameOver={gameOver}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {materialAdvantage > 0 && (
            <span className="material-advantage" aria-label={`Material advantage: +${materialAdvantage}`}>
              +{materialAdvantage}
            </span>
          )}
          {isAiThinking && isActive && (
            <span className="thinking-dots" aria-label="AI is thinking">
              <span /><span /><span />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
