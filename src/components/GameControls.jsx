import React, { useState } from 'react';
import { RotateCcw, FlipHorizontal, Flag, Handshake, Plus } from 'lucide-react';

export default function GameControls({
  onNewGame,
  onUndo,
  onFlip,
  onResign,
  onOfferDraw,
  canUndo,
  gameOver,
  mode,
  isAiThinking,
}) {
  const [confirmResign, setConfirmResign] = useState(false);

  const handleResign = () => {
    if (confirmResign) {
      onResign();
      setConfirmResign(false);
    } else {
      setConfirmResign(true);
      setTimeout(() => setConfirmResign(false), 3000);
    }
  };

  const disabled = isAiThinking;

  return (
    <div className="controls-grid">
      {/* New Game */}
      <button
        className="btn btn-primary"
        onClick={onNewGame}
        style={{ gridColumn: '1 / -1' }}
        aria-label="Start new game"
      >
        <Plus size={14} />
        New Game
      </button>

      {/* Undo */}
      <button
        className="btn btn-secondary"
        onClick={onUndo}
        disabled={!canUndo || gameOver || disabled}
        aria-label="Undo last move"
        title={mode === 'pvai' ? 'Undo 2 moves (back to your turn)' : 'Undo last move'}
      >
        <RotateCcw size={14} />
        Undo
      </button>

      {/* Flip */}
      <button
        className="btn btn-secondary"
        onClick={onFlip}
        aria-label="Flip board orientation"
      >
        <FlipHorizontal size={14} />
        Flip
      </button>

      {/* Resign */}
      {!gameOver && (
        <button
          className={`btn ${confirmResign ? 'btn-danger' : 'btn-ghost'}`}
          onClick={handleResign}
          disabled={disabled}
          aria-label={confirmResign ? 'Confirm resign' : 'Resign game'}
          style={{ position: 'relative' }}
        >
          <Flag size={14} />
          {confirmResign ? 'Confirm?' : 'Resign'}
        </button>
      )}

      {/* Offer Draw (PvP only) */}
      {mode === 'pvp' && !gameOver && (
        <button
          className="btn btn-gold"
          onClick={onOfferDraw}
          disabled={disabled}
          aria-label="Accept draw"
          title="Accept draw by agreement"
        >
          <Handshake size={14} />
          Draw
        </button>
      )}
    </div>
  );
}
