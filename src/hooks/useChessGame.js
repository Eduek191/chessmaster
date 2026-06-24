import { useState, useCallback, useRef, useEffect } from 'react';
import { Chess } from 'chess.js';

const API_BASE = `${import.meta.env.VITE_API_URL || ''}/api`;

// Piece values for material advantage calculation
const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const STORAGE_KEY = 'chessMaster_currentGame';

function computeCapturedPieces(chess) {
  const history = chess.history({ verbose: true });
  const captured = { w: [], b: [] };
  for (const move of history) {
    if (move.captured) {
      // The piece captured belongs to the player who was moved against
      // move.color is who made the move, captured piece was enemy's
      const capturer = move.color; // 'w' or 'b'
      captured[capturer].push(move.captured);
    }
    // Handle en passant
    if (move.flags && move.flags.includes('e') && !move.captured) {
      const capturer = move.color;
      captured[capturer].push('p');
    }
  }
  return captured;
}

function computeMaterialAdvantage(captured) {
  // captured.w = pieces white has captured (black pieces)
  // captured.b = pieces black has captured (white pieces)
  const whiteCapValue = captured.w.reduce((sum, p) => sum + (PIECE_VALUES[p] || 0), 0);
  const blackCapValue = captured.b.reduce((sum, p) => sum + (PIECE_VALUES[p] || 0), 0);
  return {
    white: whiteCapValue - blackCapValue,  // positive = white ahead
    black: blackCapValue - whiteCapValue,  // positive = black ahead
  };
}

// Simple client-side random AI fallback
function getRandomMove(chess, difficulty) {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (difficulty === 'beginner') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Slightly smarter: prefer captures and checks
  if (difficulty === 'intermediate') {
    const captures = moves.filter(m => m.captured);
    const checks = moves.filter(m => {
      const testChess = new Chess(chess.fen());
      testChess.move(m);
      return testChess.isCheck();
    });
    const priority = [...checks, ...captures];
    if (priority.length > 0 && Math.random() > 0.3) {
      return priority[Math.floor(Math.random() * priority.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Advanced / Master: avoid blunders, prefer captures
  const captures = moves.filter(m => m.captured);
  if (captures.length > 0 && Math.random() > 0.2) {
    return captures[Math.floor(Math.random() * captures.length)];
  }
  return moves[Math.floor(Math.random() * moves.length)];
}

function getThinkingTime(difficulty) {
  const ranges = {
    beginner: [300, 800],
    intermediate: [600, 1500],
    advanced: [1000, 2500],
    master: [1500, 3500],
  };
  const [min, max] = ranges[difficulty] || [500, 1200];
  return min + Math.random() * (max - min);
}

export function useChessGame() {
  const chessRef = useRef(new Chess());

  const [state, setState] = useState(() => {
    const chess = chessRef.current;
    return {
      fen: chess.fen(),
      turn: chess.turn(),
      selectedSquare: null,
      legalMoves: [],
      lastMove: null,
      isCheck: false,
      isCheckmate: false,
      isStalemate: false,
      isDraw: false,
      gameOver: false,
      result: null,
      moveHistory: [],
      capturedPieces: { w: [], b: [] },
      materialAdvantage: { white: 0, black: 0 },
      flipped: false,
      mode: 'pvp',
      difficulty: 'intermediate',
      gameId: null,
      isAiThinking: false,
      timeControl: { minutes: 10, increment: 0 },
      playerColor: 'white',
      promotionPending: null, // { from, to }
    };
  });

  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // ── Save to localStorage ────────────────────────────────────────────────
  const saveToStorage = useCallback((chess, extraState = {}) => {
    try {
      const s = stateRef.current;
      const data = {
        pgn: chess.pgn(),
        fen: chess.fen(),
        mode: extraState.mode ?? s.mode,
        difficulty: extraState.difficulty ?? s.difficulty,
        flipped: extraState.flipped ?? s.flipped,
        timeControl: extraState.timeControl ?? s.timeControl,
        playerColor: extraState.playerColor ?? s.playerColor,
        gameId: extraState.gameId ?? s.gameId,
        whiteMs: extraState.whiteMs,
        blackMs: extraState.blackMs,
        savedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }, []);

  const loadFromStorage = useCallback(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }, []);

  const clearStorage = useCallback(() => {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }, []);

  // ── Derive game status from chess instance ───────────────────────────────
  const deriveStatus = useCallback((chess) => {
    const isCheck = chess.isCheck();
    const isCheckmate = chess.isCheckmate();
    const isStalemate = chess.isStalemate();
    const isDraw = chess.isDraw();
    const gameOver = chess.isGameOver();

    let result = null;
    if (isCheckmate) {
      result = chess.turn() === 'w' ? 'Black wins by checkmate' : 'White wins by checkmate';
    } else if (isStalemate) {
      result = 'Draw by stalemate';
    } else if (chess.isInsufficientMaterial()) {
      result = 'Draw — insufficient material';
    } else if (chess.isThreefoldRepetition()) {
      result = 'Draw by threefold repetition';
    } else if (isDraw) {
      result = 'Draw by 50-move rule';
    }

    return { isCheck, isCheckmate, isStalemate, isDraw, gameOver, result };
  }, []);

  // ── Trigger AI move ─────────────────────────────────────────────────────
  const triggerAiMove = useCallback(async (chess, difficulty, onMoveComplete) => {
    const fen = chess.fen();

    // Try API first
    let aiMove = null;
    let thinkingMs = getThinkingTime(difficulty);

    try {
      const res = await fetch(`${API_BASE}/game/ai-move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, difficulty }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data && data.data.move) {
          aiMove = data.data.move;
          thinkingMs = data.data.thinking_time_ms || thinkingMs;
        }
      }
    } catch (_) {
      // API unavailable, use fallback
    }

    if (!aiMove) {
      const fallback = getRandomMove(chess, difficulty);
      if (fallback) {
        aiMove = { from: fallback.from, to: fallback.to, promotion: fallback.promotion };
      }
    }

    if (!aiMove) return;

    await new Promise(resolve => setTimeout(resolve, thinkingMs));
    onMoveComplete(aiMove);
  }, []);

  // ── Make a move ─────────────────────────────────────────────────────────
  const makeMove = useCallback((from, to, promotion = null) => {
    const chess = chessRef.current;
    const s = stateRef.current;

    if (s.gameOver) return false;

    // Check for pawn promotion — if not yet specified, flag pending
    const piece = chess.get(from);
    if (piece && piece.type === 'p' && !promotion) {
      const rank = to[1];
      const isPromotion = (piece.color === 'w' && rank === '8') || (piece.color === 'b' && rank === '1');
      if (isPromotion) {
        setState(prev => ({
          ...prev,
          selectedSquare: null,
          legalMoves: [],
          promotionPending: { from, to },
        }));
        return 'promotion_pending';
      }
    }

    const moveOptions = { from, to };
    if (promotion) moveOptions.promotion = promotion;

    let result;
    try {
      result = chess.move(moveOptions);
    } catch (_) {
      // Invalid move
      setState(prev => ({ ...prev, selectedSquare: null, legalMoves: [] }));
      return false;
    }

    if (!result) {
      setState(prev => ({ ...prev, selectedSquare: null, legalMoves: [] }));
      return false;
    }

    const captured = computeCapturedPieces(chess);
    const advantage = computeMaterialAdvantage(captured);
    const status = deriveStatus(chess);
    const history = chess.history({ verbose: true });

    setState(prev => {
      const newState = {
        ...prev,
        fen: chess.fen(),
        turn: chess.turn(),
        selectedSquare: null,
        legalMoves: [],
        lastMove: { from: result.from, to: result.to },
        ...status,
        moveHistory: history,
        capturedPieces: captured,
        materialAdvantage: advantage,
        isAiThinking: false,
        promotionPending: null,
      };

      // Save to storage
      saveToStorage(chess, newState);

      return newState;
    });

    return result;
  }, [deriveStatus, saveToStorage]);

  // ── After each move, check if AI should move ────────────────────────────
  useEffect(() => {
    const s = state;
    if (s.gameOver) return;
    if (s.mode !== 'pvai') return;
    if (s.isAiThinking) return;

    const aiColor = s.playerColor === 'white' ? 'b' : 'w';
    if (s.turn !== aiColor) return;

    setState(prev => ({ ...prev, isAiThinking: true }));

    triggerAiMove(chessRef.current, s.difficulty, (aiMove) => {
      makeMove(aiMove.from, aiMove.to, aiMove.promotion || null);
      setState(prev => ({ ...prev, isAiThinking: false }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.turn, state.mode, state.gameOver, state.playerColor]);

  // ── Select square / move by click ───────────────────────────────────────
  const selectSquare = useCallback((square) => {
    const chess = chessRef.current;
    const s = stateRef.current;

    if (s.gameOver || s.isAiThinking) return;

    // In PvAI mode, prevent moving AI's pieces
    if (s.mode === 'pvai') {
      const aiColor = s.playerColor === 'white' ? 'b' : 'w';
      if (s.turn === aiColor) return;
    }

    const piece = chess.get(square);

    // If a piece is already selected
    if (s.selectedSquare) {
      // Clicking on own piece again → re-select
      if (piece && piece.color === s.turn) {
        if (square === s.selectedSquare) {
          // Deselect
          setState(prev => ({ ...prev, selectedSquare: null, legalMoves: [] }));
          return;
        }
        const moves = chess.moves({ square, verbose: true });
        setState(prev => ({ ...prev, selectedSquare: square, legalMoves: moves.map(m => m.to) }));
        return;
      }

      // Try to move to the clicked square
      const isLegal = s.legalMoves.includes(square);
      if (isLegal) {
        makeMove(s.selectedSquare, square);
        return;
      }

      // Clicked elsewhere — deselect
      setState(prev => ({ ...prev, selectedSquare: null, legalMoves: [] }));
      return;
    }

    // No piece selected yet
    if (!piece || piece.color !== s.turn) return;

    const moves = chess.moves({ square, verbose: true });
    setState(prev => ({
      ...prev,
      selectedSquare: square,
      legalMoves: moves.map(m => m.to),
    }));
  }, [makeMove]);

  // ── Undo move ────────────────────────────────────────────────────────────
  const undoMove = useCallback(() => {
    const chess = chessRef.current;
    const s = stateRef.current;

    if (s.gameOver && !s.isCheckmate) return; // Don't undo stalemate/draw without new game
    if (chess.history().length === 0) return;

    // In AI mode, undo 2 plies so human is back to their turn
    const undoCount = s.mode === 'pvai' ? 2 : 1;
    for (let i = 0; i < undoCount; i++) {
      if (chess.history().length > 0) chess.undo();
    }

    const captured = computeCapturedPieces(chess);
    const advantage = computeMaterialAdvantage(captured);
    const status = deriveStatus(chess);
    const history = chess.history({ verbose: true });
    const lastVerbose = history[history.length - 1];

    setState(prev => ({
      ...prev,
      fen: chess.fen(),
      turn: chess.turn(),
      selectedSquare: null,
      legalMoves: [],
      lastMove: lastVerbose ? { from: lastVerbose.from, to: lastVerbose.to } : null,
      ...status,
      moveHistory: history,
      capturedPieces: captured,
      materialAdvantage: advantage,
      isAiThinking: false,
      promotionPending: null,
    }));

    saveToStorage(chess, stateRef.current);
  }, [deriveStatus, saveToStorage]);

  // ── Flip board ───────────────────────────────────────────────────────────
  const flipBoard = useCallback(() => {
    setState(prev => ({ ...prev, flipped: !prev.flipped }));
  }, []);

  // ── Resign ───────────────────────────────────────────────────────────────
  const resign = useCallback(() => {
    const s = stateRef.current;
    const resigningColor = s.turn;
    const winner = resigningColor === 'w' ? 'Black' : 'White';
    setState(prev => ({
      ...prev,
      gameOver: true,
      result: `${winner} wins by resignation`,
      isAiThinking: false,
    }));
    clearStorage();
  }, [clearStorage]);

  // ── Offer draw (PvP) ─────────────────────────────────────────────────────
  const acceptDraw = useCallback(() => {
    setState(prev => ({
      ...prev,
      gameOver: true,
      isDraw: true,
      result: 'Draw by agreement',
    }));
    clearStorage();
  }, [clearStorage]);

  // ── Handle promotion choice ──────────────────────────────────────────────
  const commitPromotion = useCallback((piece) => {
    const s = stateRef.current;
    if (!s.promotionPending) return;
    const { from, to } = s.promotionPending;
    setState(prev => ({ ...prev, promotionPending: null }));
    makeMove(from, to, piece);
  }, [makeMove]);

  const cancelPromotion = useCallback(() => {
    setState(prev => ({ ...prev, promotionPending: null, selectedSquare: null, legalMoves: [] }));
  }, []);

  // ── New game ─────────────────────────────────────────────────────────────
  const startNewGame = useCallback(async (config) => {
    const { mode, difficulty, timeControl, playerColor } = config;

    const newChess = new Chess();
    chessRef.current = newChess;

    const shouldFlip = playerColor === 'black';

    setState({
      fen: newChess.fen(),
      turn: newChess.turn(),
      selectedSquare: null,
      legalMoves: [],
      lastMove: null,
      isCheck: false,
      isCheckmate: false,
      isStalemate: false,
      isDraw: false,
      gameOver: false,
      result: null,
      moveHistory: [],
      capturedPieces: { w: [], b: [] },
      materialAdvantage: { white: 0, black: 0 },
      flipped: shouldFlip,
      mode,
      difficulty: difficulty || 'intermediate',
      gameId: null,
      isAiThinking: false,
      timeControl,
      playerColor: playerColor || 'white',
      promotionPending: null,
    });

    // Try to register with backend
    try {
      const res = await fetch(`${API_BASE}/game/new`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, difficulty, timeControl, playerColor }),
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data.gameId) {
          setState(prev => ({ ...prev, gameId: data.data.gameId }));
        }
      }
    } catch (_) {
      // Offline / backend unavailable — that's fine, chess.js handles everything
    }

    clearStorage();
  }, [clearStorage]);

  // ── Resume game from storage ─────────────────────────────────────────────
  const resumeGame = useCallback((savedData, whiteMs, blackMs) => {
    const newChess = new Chess();
    try {
      newChess.loadPgn(savedData.pgn);
    } catch (_) {
      try { newChess.load(savedData.fen); } catch (__) {}
    }
    chessRef.current = newChess;

    const captured = computeCapturedPieces(newChess);
    const advantage = computeMaterialAdvantage(captured);
    const status = deriveStatus(newChess);
    const history = newChess.history({ verbose: true });
    const lastVerbose = history[history.length - 1];

    setState({
      fen: newChess.fen(),
      turn: newChess.turn(),
      selectedSquare: null,
      legalMoves: [],
      lastMove: lastVerbose ? { from: lastVerbose.from, to: lastVerbose.to } : null,
      ...status,
      moveHistory: history,
      capturedPieces: captured,
      materialAdvantage: advantage,
      flipped: savedData.flipped || false,
      mode: savedData.mode || 'pvp',
      difficulty: savedData.difficulty || 'intermediate',
      gameId: savedData.gameId || null,
      isAiThinking: false,
      timeControl: savedData.timeControl || { minutes: 10, increment: 0 },
      playerColor: savedData.playerColor || 'white',
      promotionPending: null,
    });
  }, [deriveStatus]);

  // ── Time flag fall ───────────────────────────────────────────────────────
  const handleFlagFall = useCallback((color) => {
    const winner = color === 'w' ? 'Black' : 'White';
    setState(prev => ({
      ...prev,
      gameOver: true,
      result: `${winner} wins on time`,
      isAiThinking: false,
    }));
    clearStorage();
  }, [clearStorage]);

  return {
    state,
    chess: chessRef.current,
    selectSquare,
    makeMove,
    undoMove,
    flipBoard,
    resign,
    acceptDraw,
    commitPromotion,
    cancelPromotion,
    startNewGame,
    resumeGame,
    handleFlagFall,
    loadFromStorage,
    clearStorage,
    saveToStorage: (extraState) => saveToStorage(chessRef.current, extraState),
  };
}
