import React, { useState } from 'react';

const PROMOTION_PIECES = [
  { type: 'q', label: 'Queen' },
  { type: 'r', label: 'Rook' },
  { type: 'b', label: 'Bishop' },
  { type: 'n', label: 'Knight' },
];

function PieceOption({ type, color, label, onClick }) {
  const [err, setErr] = useState(false);
  const c = color === 'w' ? 'w' : 'b';
  const t = type.toUpperCase();
  const url = `https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${c}${t}.png`;

  const FALLBACKS = {
    wq: '♕', wr: '♖', wb: '♗', wn: '♘',
    bq: '♛', br: '♜', bb: '♝', bn: '♞',
  };

  return (
    <button
      className="promotion-piece-btn"
      onClick={() => onClick(type)}
      aria-label={`Promote to ${label}`}
    >
      {!err ? (
        <img
          src={url}
          alt={label}
          onError={() => setErr(true)}
          draggable={false}
        />
      ) : (
        <span style={{ fontSize: 44 }}>{FALLBACKS[`${c}${type}`] || '?'}</span>
      )}
      <span className="promotion-piece-label">{label}</span>
    </button>
  );
}

export default function PromotionModal({ color, onChoose, onCancel }) {
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Choose promotion piece">
      <div className="modal-box modal-enter" style={{ maxWidth: 400 }}>
        <div className="modal-title" style={{ marginBottom: 4 }}>Pawn Promotion</div>
        <div className="modal-subtitle">Choose a piece to promote your pawn to</div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {PROMOTION_PIECES.map(({ type, label }) => (
            <PieceOption
              key={type}
              type={type}
              color={color}
              label={label}
              onClick={onChoose}
            />
          ))}
        </div>

        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <button
            className="btn btn-ghost"
            onClick={onCancel}
            style={{ fontSize: 12 }}
          >
            Cancel (take back move)
          </button>
        </div>
      </div>
    </div>
  );
}
