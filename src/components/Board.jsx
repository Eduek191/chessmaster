import React, { useState, useCallback } from 'react';
import { Chess } from 'chess.js';
import Square from './Square.jsx';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function getPieceAtSquare(chess, square) {
  try {
    return chess.get(square);
  } catch (_) {
    return null;
  }
}

function findKingSquare(chess, color) {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = board[r][f];
      if (piece && piece.type === 'k' && piece.color === color) {
        return FILES[f] + (8 - r);
      }
    }
  }
  return null;
}

export default function Board({
  chess,
  fen,
  turn,
  selectedSquare,
  legalMoves,
  lastMove,
  isCheck,
  gameOver,
  flipped,
  onSquareClick,
  onMove,
}) {
  const [dragSource, setDragSource] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  const displayFiles = flipped ? [...FILES].reverse() : FILES;
  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;

  // Find the king in check
  const checkKingSquare = isCheck ? findKingSquare(chess, turn) : null;

  const handleDragStart = useCallback((e, square) => {
    const piece = getPieceAtSquare(chess, square);
    if (!piece) return;
    setDragSource(square);
    // Also trigger square selection for legal move hints
    onSquareClick && onSquareClick(square);
    e.dataTransfer.effectAllowed = 'move';
  }, [chess, onSquareClick]);

  const handleDragOver = useCallback((square) => {
    setDragOver(square);
  }, []);

  const handleDragLeave = useCallback((square) => {
    setDragOver(prev => prev === square ? null : prev);
  }, []);

  const handleDrop = useCallback((square) => {
    if (dragSource && dragSource !== square) {
      onMove && onMove(dragSource, square);
    }
    setDragSource(null);
    setDragOver(null);
  }, [dragSource, onMove]);

  const handleBoardDragEnd = useCallback(() => {
    setDragSource(null);
    setDragOver(null);
  }, []);

  const squares = [];
  for (let ri = 0; ri < 8; ri++) {
    for (let fi = 0; fi < 8; fi++) {
      const file = displayFiles[fi];
      const rank = displayRanks[ri];
      const square = file + rank;
      const piece = getPieceAtSquare(chess, square);

      const fileIdx = FILES.indexOf(file);
      const rankIdx = parseInt(rank) - 1;
      const isLight = (fileIdx + rankIdx) % 2 !== 0;

      squares.push(
        <Square
          key={square}
          square={square}
          piece={piece}
          isLight={isLight}
          isSelected={selectedSquare === square}
          isLegalTarget={legalMoves.includes(square)}
          isLastMoveFrom={lastMove && lastMove.from === square}
          isLastMoveTo={lastMove && lastMove.to === square}
          isInCheck={checkKingSquare === square}
          isDragOver={dragOver === square}
          isDraggingThis={dragSource === square}
          onSquareClick={onSquareClick}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        />
      );
    }
  }

  return (
    <div className="chess-board-wrapper" onDragEnd={handleBoardDragEnd}>
      <div className="board-with-coords">
        {/* Rank labels */}
        <div className="board-ranks">
          {displayRanks.map((rank, i) => {
            // Alternate color based on square color of a-file
            const aFileIdx = 0;
            const rankIdx = parseInt(rank) - 1;
            const aIsLight = (aFileIdx + rankIdx) % 2 !== 0;
            return (
              <span
                key={rank}
                className={`coord-label${aIsLight ? '' : ' light-bg'}`}
                style={{ color: aIsLight ? 'var(--board-dark)' : 'var(--board-light)' }}
              >
                {rank}
              </span>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Board grid */}
          <div
            className="chess-board"
            style={{ aspectRatio: '1 / 1' }}
          >
            {squares}
          </div>
          {/* File labels */}
          <div className="board-files">
            {displayFiles.map((file, i) => {
              const fileIdx = FILES.indexOf(file);
              const rank1Idx = 0; // rank '1'
              const isLight = (fileIdx + rank1Idx) % 2 !== 0;
              return (
                <span
                  key={file}
                  className="coord-label"
                  style={{ color: isLight ? 'var(--board-dark)' : 'var(--board-light)', flex: 1, textAlign: 'center' }}
                >
                  {file}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
