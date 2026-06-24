/**
 * chess-engine.js — Pure JavaScript minimax chess AI
 * Uses chess.js for move generation and validation.
 * No native binaries, no Stockfish.
 */

import { Chess } from 'chess.js';

// ---------------------------------------------------------------------------
// Piece values (centipawns)
// ---------------------------------------------------------------------------
const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// ---------------------------------------------------------------------------
// Piece-Square Tables (from chessprogramming wiki, white perspective, a8=0)
// These are indexed [rank 0-7][file 0-7] where rank 0 = rank 8 (black's back rank)
// White reads top-to-bottom (rank8 → rank1), black reads bottom-to-top.
// ---------------------------------------------------------------------------

const PST = {
  p: [
    [  0,  0,  0,  0,  0,  0,  0,  0],
    [ 50, 50, 50, 50, 50, 50, 50, 50],
    [ 10, 10, 20, 30, 30, 20, 10, 10],
    [  5,  5, 10, 25, 25, 10,  5,  5],
    [  0,  0,  0, 20, 20,  0,  0,  0],
    [  5, -5,-10,  0,  0,-10, -5,  5],
    [  5, 10, 10,-20,-20, 10, 10,  5],
    [  0,  0,  0,  0,  0,  0,  0,  0],
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  r: [
    [  0,  0,  0,  0,  0,  0,  0,  0],
    [  5, 10, 10, 10, 10, 10, 10,  5],
    [ -5,  0,  0,  0,  0,  0,  0, -5],
    [ -5,  0,  0,  0,  0,  0,  0, -5],
    [ -5,  0,  0,  0,  0,  0,  0, -5],
    [ -5,  0,  0,  0,  0,  0,  0, -5],
    [ -5,  0,  0,  0,  0,  0,  0, -5],
    [  0,  0,  0,  5,  5,  0,  0,  0],
  ],
  q: [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [ -5,  0,  5,  5,  5,  5,  0, -5],
    [  0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20],
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [ 20, 20,  0,  0,  0,  0, 20, 20],
    [ 20, 30, 10,  0,  0, 10, 30, 20],
  ],
};

// ---------------------------------------------------------------------------
// Square helpers
// ---------------------------------------------------------------------------

/**
 * Convert algebraic square ("e4") to [rank, file] indices (0-based, rank 0 = rank 8)
 */
function squareToIndices(square) {
  const file = square.charCodeAt(0) - 97; // 'a'=0 … 'h'=7
  const rank = 8 - parseInt(square[1], 10); // rank8=0 … rank1=7
  return [rank, file];
}

// ---------------------------------------------------------------------------
// Board evaluation
// ---------------------------------------------------------------------------

/**
 * Evaluate the board from White's perspective (positive = White winning).
 */
function evaluateBoard(chess) {
  const board = chess.board();
  let score = 0;

  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = board[rank][file];
      if (!piece) continue;

      const type = piece.type; // 'p','n','b','r','q','k'
      const color = piece.color; // 'w' or 'b'
      const value = PIECE_VALUES[type] || 0;

      // PST: white reads the table top-down (rank 0 = rank 8 = white's opponent side)
      // black reads the table bottom-up (mirrored)
      let pstValue = 0;
      const table = PST[type];
      if (table) {
        if (color === 'w') {
          pstValue = table[rank][file];
        } else {
          // Mirror vertically for black
          pstValue = table[7 - rank][file];
        }
      }

      const total = value + pstValue;
      if (color === 'w') {
        score += total;
      } else {
        score -= total;
      }
    }
  }

  return score;
}

// ---------------------------------------------------------------------------
// Move ordering — captures first for better alpha-beta pruning
// ---------------------------------------------------------------------------

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const aCapture = a.captured ? 1 : 0;
    const bCapture = b.captured ? 1 : 0;
    return bCapture - aCapture;
  });
}

// ---------------------------------------------------------------------------
// Minimax with alpha-beta pruning
// ---------------------------------------------------------------------------

/**
 * @param {Chess} chess
 * @param {number} depth
 * @param {number} alpha
 * @param {number} beta
 * @param {boolean} isMaximizing — true when it's White's turn to maximize
 * @returns {number} evaluation score
 */
function minimax(chess, depth, alpha, beta, isMaximizing) {
  if (depth === 0 || chess.isGameOver()) {
    if (chess.isCheckmate()) {
      // The side that just moved delivered checkmate
      return isMaximizing ? -Infinity : Infinity;
    }
    if (chess.isDraw() || chess.isStalemate()) {
      return 0;
    }
    return evaluateBoard(chess);
  }

  const rawMoves = chess.moves({ verbose: true });
  const moves = orderMoves(rawMoves);

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const evalScore = minimax(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (evalScore > maxEval) maxEval = evalScore;
      if (maxEval > alpha) alpha = maxEval;
      if (beta <= alpha) break; // Beta cutoff
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const evalScore = minimax(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (evalScore < minEval) minEval = evalScore;
      if (minEval < beta) beta = minEval;
      if (beta <= alpha) break; // Alpha cutoff
    }
    return minEval;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Get the best move for the current position.
 * @param {string} fen — FEN string of the current position
 * @param {number} depth — search depth (1-4)
 * @returns {{ from: string, to: string, promotion?: string } | null}
 */
export function getBestMove(fen, depth) {
  const chess = new Chess(fen);

  if (chess.isGameOver()) return null;

  const rawMoves = chess.moves({ verbose: true });
  if (rawMoves.length === 0) return null;

  // Shuffle to add variety at equal evaluations
  const moves = orderMoves([...rawMoves]);

  // Determine whose turn it is — White maximizes, Black minimizes
  const isWhiteTurn = chess.turn() === 'w';

  let bestMove = null;
  let bestEval = isWhiteTurn ? -Infinity : Infinity;

  for (const move of moves) {
    chess.move(move);
    const evalScore = minimax(chess, depth - 1, -Infinity, Infinity, !isWhiteTurn);
    chess.undo();

    const isBetter = isWhiteTurn
      ? evalScore > bestEval
      : evalScore < bestEval;

    if (isBetter) {
      bestEval = evalScore;
      bestMove = move;
    }
  }

  if (!bestMove) return null;

  const result = { from: bestMove.from, to: bestMove.to };
  if (bestMove.promotion) result.promotion = bestMove.promotion;

  return { move: result, evaluation: bestEval };
}

export const DIFFICULTY_DEPTH = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  master: 4,
};

// Thinking time ranges per difficulty (ms)
export const THINKING_TIME = {
  beginner:     { min: 300,  max: 800  },
  intermediate: { min: 500,  max: 1200 },
  advanced:     { min: 800,  max: 2000 },
  master:       { min: 1500, max: 3000 },
};
