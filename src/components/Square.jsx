import React, { useState } from 'react';
import Piece from './Piece.jsx';

export default function Square({
  square,
  piece,
  isLight,
  isSelected,
  isLegalTarget,
  isLastMoveFrom,
  isLastMoveTo,
  isInCheck,
  isDragOver,
  isDraggingThis,
  onSquareClick,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
}) {
  const hasPiece = !!piece;
  const isCapture = isLegalTarget && hasPiece;

  let className = `square ${isLight ? 'light' : 'dark'}`;
  if (isSelected) className += ' selected';
  else if (isLastMoveTo) className += ' last-move-to';
  else if (isLastMoveFrom) className += ' last-move-from';
  if (isInCheck) className += ' in-check';
  if (isDragOver) className += ' drag-over';
  if (isLegalTarget && !isCapture) className += ' legal-target';
  if (isCapture) className += ' legal-target-capture';

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    onDragOver && onDragOver(square);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    onDrop && onDrop(square);
  };

  const handleDragLeave = (e) => {
    // Only fire if leaving the square entirely (not entering a child)
    if (!e.currentTarget.contains(e.relatedTarget)) {
      onDragLeave && onDragLeave(square);
    }
  };

  return (
    <div
      className={className}
      onClick={() => onSquareClick && onSquareClick(square)}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragLeave={handleDragLeave}
      data-square={square}
      role="button"
      tabIndex={0}
      aria-label={`Square ${square}${piece ? `, ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSquareClick && onSquareClick(square);
        }
      }}
    >
      {piece && (
        <Piece
          piece={piece}
          isDragging={isDraggingThis}
          onDragStart={(e) => onDragStart && onDragStart(e, square)}
          onDragEnd={() => {}}
        />
      )}
    </div>
  );
}
