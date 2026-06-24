import React, { useState } from 'react';

const PIECE_ORDER = ['q', 'r', 'b', 'n', 'p'];

const UNICODE_MAP = {
  wq: '♛', wr: '♜', wb: '♝', wn: '♞', wp: '♟',
  bq: '♕', br: '♖', bb: '♗', bn: '♘', bp: '♙',
};

function PieceThumbnail({ color, type }) {
  const [err, setErr] = useState(false);
  const c = color === 'w' ? 'w' : 'b';
  const t = type.toUpperCase();
  const url = `https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${c}${t}.png`;
  const unicode = UNICODE_MAP[`${color}${type}`] || '';

  if (err) {
    return (
      <span className="captured-piece-fallback" title={`${color}${type}`}>
        {unicode}
      </span>
    );
  }

  return (
    <img
      src={url}
      alt={`${c}${t}`}
      className="captured-piece-img"
      onError={() => setErr(true)}
      draggable={false}
    />
  );
}

export default function CapturedPieces({ pieces, capturedBy }) {
  // pieces = array of type chars (e.g. ['q','p','p'])
  // capturedBy = 'w' | 'b' — who captured these (so we know piece color = opposite)
  if (!pieces || pieces.length === 0) {
    return <div className="captured-pieces" style={{ minHeight: 18 }} />;
  }

  const capturedColor = capturedBy === 'w' ? 'b' : 'w'; // captured pieces are enemy

  // Sort by value
  const sorted = [...pieces].sort((a, b) => {
    return PIECE_ORDER.indexOf(a) - PIECE_ORDER.indexOf(b);
  });

  return (
    <div className="captured-pieces" aria-label="Captured pieces">
      {sorted.map((type, i) => (
        <PieceThumbnail key={i} color={capturedColor} type={type} />
      ))}
    </div>
  );
}
