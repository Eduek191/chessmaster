/**
 * routes/game.js — All chess game routes
 */

import { Router } from 'express';
import { Chess } from 'chess.js';
import { randomUUID } from 'crypto';
import { getDb } from '../db.js';
import { getBestMove, DIFFICULTY_DEPTH, THINKING_TIME } from '../chess-engine.js';

const router = Router();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const VALID_MODES = ['pvp', 'pvai'];
const VALID_DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'master'];
const VALID_COLORS = ['white', 'black'];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Parse a game row from the DB into a consistent shape.
 */
function parseGameRow(row) {
  return {
    id: row.id,
    fen: row.fen,
    mode: row.mode,
    difficulty: row.difficulty,
    timeControl: row.time_control,
    playerColor: row.player_color,
    moves: Array.isArray(row.moves) ? row.moves : JSON.parse(row.moves || '[]'),
    gameOver: row.game_over,
    result: row.result,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// POST /api/game/new
// ---------------------------------------------------------------------------
router.post('/game/new', async (req, res, next) => {
  try {
    const {
      mode = 'pvai',
      difficulty = 'intermediate',
      timeControl = { minutes: 10, increment: 0 },
      playerColor = 'white',
    } = req.body || {};

    // Validation
    if (!VALID_MODES.includes(mode)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: `mode must be one of: ${VALID_MODES.join(', ')}` },
      });
    }
    if (!VALID_DIFFICULTIES.includes(difficulty)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: `difficulty must be one of: ${VALID_DIFFICULTIES.join(', ')}` },
      });
    }
    if (!VALID_COLORS.includes(playerColor)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: `playerColor must be one of: ${VALID_COLORS.join(', ')}` },
      });
    }
    if (
      !timeControl ||
      typeof timeControl.minutes !== 'number' ||
      typeof timeControl.increment !== 'number'
    ) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'timeControl must have numeric minutes and increment fields' },
      });
    }

    const gameId = randomUUID();
    const fen = STARTING_FEN;
    const db = getDb();

    await db.query(
      `INSERT INTO games (id, fen, mode, difficulty, time_control, player_color, moves, game_over, result)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        gameId,
        fen,
        mode,
        difficulty,
        JSON.stringify(timeControl),
        playerColor,
        JSON.stringify([]),
        false,
        null,
      ]
    );

    const chess = new Chess(fen);

    return res.status(201).json({
      success: true,
      data: {
        gameId,
        fen,
        turn: chess.turn(),
        mode,
        difficulty,
        timeControl,
        playerColor,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/game/ai-move
// ---------------------------------------------------------------------------
router.post('/game/ai-move', async (req, res, next) => {
  try {
    const { fen, difficulty = 'intermediate' } = req.body || {};

    if (!fen || typeof fen !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'fen is required and must be a string' },
      });
    }
    if (!VALID_DIFFICULTIES.includes(difficulty)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: `difficulty must be one of: ${VALID_DIFFICULTIES.join(', ')}` },
      });
    }

    // Validate FEN
    let chess;
    try {
      chess = new Chess(fen);
    } catch {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'Invalid FEN string' },
      });
    }

    if (chess.isGameOver()) {
      return res.status(400).json({
        success: false,
        error: { code: 'GAME_OVER', message: 'No legal moves — the game is already over' },
      });
    }

    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'GAME_OVER', message: 'No legal moves available' },
      });
    }

    const depth = DIFFICULTY_DEPTH[difficulty];
    const timeRange = THINKING_TIME[difficulty];
    const thinkMs = randomBetween(timeRange.min, timeRange.max);

    // Compute AI move (real computation)
    const startTime = Date.now();
    const result = getBestMove(fen, depth);
    const computeMs = Date.now() - startTime;

    if (!result) {
      return res.status(400).json({
        success: false,
        error: { code: 'GAME_OVER', message: 'No move could be computed for this position' },
      });
    }

    // Simulate thinking time (at least the compute time, up to thinkMs)
    const remaining = thinkMs - computeMs;
    if (remaining > 0) {
      await sleep(remaining);
    }

    const actualMs = Date.now() - startTime;

    return res.json({
      success: true,
      data: {
        move: result.move,
        thinking_time_ms: actualMs,
        evaluation: result.evaluation,
      },
      meta: {
        credits: 1,
        processingMs: actualMs,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/game/:id/move
// ---------------------------------------------------------------------------
router.post('/game/:id/move', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { from, to, promotion } = req.body || {};

    if (!from || !to) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'from and to squares are required' },
      });
    }

    const db = getDb();
    const { rows } = await db.query('SELECT * FROM games WHERE id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'GAME_NOT_FOUND', message: `Game ${id} not found` },
      });
    }

    const gameRow = parseGameRow(rows[0]);

    if (gameRow.gameOver) {
      return res.status(400).json({
        success: false,
        error: { code: 'GAME_OVER', message: 'This game is already over' },
      });
    }

    const chess = new Chess(gameRow.fen);
    const moveInput = { from, to };
    if (promotion) moveInput.promotion = promotion.toLowerCase();

    let moveResult;
    try {
      moveResult = chess.move(moveInput);
    } catch {
      moveResult = null;
    }

    if (!moveResult) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_MOVE', message: `${from}-${to} is not a legal move in this position` },
      });
    }

    // Build updated move history
    const updatedMoves = [...gameRow.moves, moveResult.san];

    // Check end conditions
    const isCheckmate = chess.isCheckmate();
    const isDraw = chess.isDraw();
    const isStalemate = chess.isStalemate();
    const isGameOver = chess.isGameOver();

    let result = null;
    if (isCheckmate) {
      // The side that just moved won
      result = moveResult.color === 'w' ? 'white wins' : 'black wins';
    } else if (isDraw || isStalemate) {
      result = 'draw';
    }

    // Persist updated game state
    await db.query(
      `UPDATE games
       SET fen = $1, moves = $2, game_over = $3, result = $4, updated_at = NOW()
       WHERE id = $5`,
      [chess.fen(), JSON.stringify(updatedMoves), isGameOver, result, id]
    );

    return res.json({
      success: true,
      data: {
        fen: chess.fen(),
        move: { from: moveResult.from, to: moveResult.to, promotion: moveResult.promotion },
        san: moveResult.san,
        captured: moveResult.captured || undefined,
        check: chess.inCheck(),
        checkmate: isCheckmate,
        stalemate: isStalemate,
        draw: isDraw,
        turn: chess.turn(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /api/game/:id
// ---------------------------------------------------------------------------
router.get('/game/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const { rows } = await db.query('SELECT * FROM games WHERE id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'GAME_NOT_FOUND', message: `Game ${id} not found` },
      });
    }

    const gameRow = parseGameRow(rows[0]);
    const chess = new Chess(gameRow.fen);

    return res.json({
      success: true,
      data: {
        gameId: gameRow.id,
        fen: gameRow.fen,
        turn: chess.turn(),
        moves: gameRow.moves,
        pgn: chess.pgn(),
        gameOver: gameRow.gameOver,
        result: gameRow.result || undefined,
        mode: gameRow.mode,
        difficulty: gameRow.difficulty,
        timeControl: gameRow.timeControl,
        playerColor: gameRow.playerColor,
        createdAt: gameRow.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/game/:id/undo
// ---------------------------------------------------------------------------
router.post('/game/:id/undo', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const { rows } = await db.query('SELECT * FROM games WHERE id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'GAME_NOT_FOUND', message: `Game ${id} not found` },
      });
    }

    const gameRow = parseGameRow(rows[0]);
    const chess = new Chess(gameRow.fen);

    // Replay all moves from starting position so we can undo one
    // (chess.undo() only works when moves were made on the same instance)
    const startChess = new Chess();

    for (const san of gameRow.moves) {
      try {
        startChess.move(san);
      } catch {
        break;
      }
    }

    const undoneMove = startChess.undo();

    if (!undoneMove) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'No moves to undo' },
      });
    }

    const updatedMoves = gameRow.moves.slice(0, -1);

    await db.query(
      `UPDATE games
       SET fen = $1, moves = $2, game_over = $3, result = $4, updated_at = NOW()
       WHERE id = $5`,
      [startChess.fen(), JSON.stringify(updatedMoves), false, null, id]
    );

    return res.json({
      success: true,
      data: {
        fen: startChess.fen(),
        moves: updatedMoves,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /api/game/:id/history
// ---------------------------------------------------------------------------
router.get('/game/:id/history', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const { rows } = await db.query('SELECT * FROM games WHERE id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'GAME_NOT_FOUND', message: `Game ${id} not found` },
      });
    }

    const gameRow = parseGameRow(rows[0]);

    // Replay moves to get verbose history
    const chess = new Chess();
    const verboseMoves = [];

    for (const san of gameRow.moves) {
      try {
        const result = chess.move(san);
        if (result) {
          verboseMoves.push({
            san: result.san,
            from: result.from,
            to: result.to,
            piece: result.piece,
            captured: result.captured || undefined,
            flags: result.flags,
          });
        }
      } catch {
        break;
      }
    }

    return res.json({
      success: true,
      data: {
        moves: verboseMoves,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
