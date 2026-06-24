import React from 'react';

export default function GameStatus({
  turn,
  isCheck,
  isCheckmate,
  isStalemate,
  isDraw,
  gameOver,
  result,
  isAiThinking,
  mode,
  playerColor,
}) {
  let statusClass = '';
  let statusText = '';
  let icon = '';

  if (isCheckmate) {
    statusClass = 'checkmate';
    statusText = result || 'Checkmate!';
    icon = '♛';
  } else if (isStalemate) {
    statusClass = 'stalemate';
    statusText = 'Stalemate — Draw';
    icon = '⚖';
  } else if (isDraw && gameOver) {
    statusClass = 'draw';
    statusText = result || 'Draw';
    icon = '🤝';
  } else if (gameOver) {
    statusClass = 'game-over';
    statusText = result || 'Game Over';
    icon = '🏁';
  } else if (isCheck) {
    statusClass = 'check';
    statusText = `${turn === 'w' ? 'White' : 'Black'} is in Check!`;
    icon = '⚡';
  } else if (isAiThinking) {
    statusClass = turn === 'w' ? 'white-turn' : 'black-turn';
    statusText = 'AI is thinking…';
    icon = '🤖';
  } else {
    statusClass = turn === 'w' ? 'white-turn' : 'black-turn';
    const colorName = turn === 'w' ? 'White' : 'Black';

    if (mode === 'pvai') {
      const aiColor = playerColor === 'white' ? 'b' : 'w';
      if (turn === aiColor) {
        statusText = 'AI\'s Turn';
        icon = '🤖';
      } else {
        statusText = 'Your Turn';
        icon = turn === 'w' ? '♔' : '♚';
      }
    } else {
      statusText = `${colorName}'s Turn`;
      icon = turn === 'w' ? '♔' : '♚';
    }
  }

  return (
    <div
      className={`game-status-bar ${statusClass}`}
      role="status"
      aria-live="polite"
      key={statusText}
    >
      <span aria-hidden="true" style={{ fontSize: 16 }}>{icon}</span>
      <span>{statusText}</span>
    </div>
  );
}
