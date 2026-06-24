import React, { useState } from 'react';

// Unicode fallbacks indexed by color+type
const UNICODE_PIECES = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

function getPieceUrl(color, type) {
  const c = color === 'w' ? 'w' : 'b';
  const t = type.toUpperCase();
  return `https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${c}${t}.png`;
}

export default function Piece({ piece, isDragging, onDragStart, onDragEnd }) {
  const [imgError, setImgError] = useState(false);

  if (!piece) return null;

  const key = `${piece.color}${piece.type.toUpperCase()}`;
  const url = getPieceUrl(piece.color, piece.type);
  const unicode = UNICODE_PIECES[key] || '?';

  const handleDragStart = (e) => {
    // Set drag image to transparent to avoid default ghost
    const img = new Image();
    img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    e.dataTransfer.setDragImage(img, 0, 0);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart && onDragStart(e);
  };

  return (
    <div
      className={`piece-wrapper${isDragging ? ' dragging' : ''}`}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      aria-label={`${piece.color === 'w' ? 'White' : 'Black'} ${getPieceName(piece.type)}`}
      role="img"
    >
      {!imgError ? (
        <img
          src={url}
          alt={unicode}
          className="piece-image"
          onError={() => setImgError(true)}
          loading="eager"
          draggable={false}
        />
      ) : (
        <span
          className="piece-fallback"
          style={{
            fontSize: '80%',
            color: piece.color === 'w' ? '#F5F5F0' : '#1A1A2E',
            textShadow: piece.color === 'w'
              ? '0 1px 3px rgba(0,0,0,0.8), 0 0 1px rgba(0,0,0,0.9)'
              : '0 1px 3px rgba(255,255,255,0.4)',
          }}
        >
          {unicode}
        </span>
      )}
    </div>
  );
}

function getPieceName(type) {
  const names = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };
  return names[type] || type;
}
