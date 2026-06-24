import React, { useEffect, useRef } from 'react';

function parseMoves(moveHistory) {
  // moveHistory is array of verbose move objects from chess.js
  // Group into pairs: [ [w_move, b_move], ... ]
  const pairs = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairs.push({
      number: Math.floor(i / 2) + 1,
      white: moveHistory[i],
      black: moveHistory[i + 1] || null,
    });
  }
  return pairs;
}

export default function MoveHistory({ moveHistory, currentMoveIndex }) {
  const scrollRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [moveHistory.length]);

  const pairs = parseMoves(moveHistory);
  const totalMoves = moveHistory.length;

  return (
    <div
      className="move-history"
      ref={scrollRef}
      role="log"
      aria-label="Move history"
      aria-live="polite"
    >
      {pairs.length === 0 ? (
        <div style={{
          padding: '24px 12px',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontSize: 12,
          fontStyle: 'italic',
        }}>
          No moves yet
        </div>
      ) : (
        pairs.map((pair) => {
          const wIdx = (pair.number - 1) * 2;
          const bIdx = wIdx + 1;
          const isWActive = currentMoveIndex === wIdx;
          const isBActive = currentMoveIndex === bIdx;
          const isLastPair = pair.number === pairs.length;

          return (
            <div
              key={pair.number}
              className="move-row"
              ref={isLastPair ? activeRef : null}
            >
              <span className="move-number">{pair.number}.</span>
              <span
                className={`move-cell${isWActive ? ' active' : ''}`}
                title={pair.white.san}
              >
                {pair.white.san}
              </span>
              <span
                className={`move-cell${isBActive ? ' active' : ''}${!pair.black ? ' empty-cell' : ''}`}
                title={pair.black ? pair.black.san : ''}
                style={{ color: pair.black ? undefined : 'transparent' }}
              >
                {pair.black ? pair.black.san : '—'}
              </span>
            </div>
          );
        })
      )}
    </div>
  );
}
