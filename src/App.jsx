import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Settings, RotateCcw, FlipHorizontal, Flag, Trophy } from 'lucide-react';

import Board from './components/Board.jsx';
import PlayerPanel from './components/PlayerPanel.jsx';
import MoveHistory from './components/MoveHistory.jsx';
import GameControls from './components/GameControls.jsx';
import GameStatus from './components/GameStatus.jsx';
import PromotionModal from './components/PromotionModal.jsx';
import GameSetupModal from './components/GameSetupModal.jsx';
import { useChessGame } from './hooks/useChessGame.js';
import { useTimer } from './hooks/useTimer.js';

// ── Game Over Modal ─────────────────────────────────────────────────────────
function GameOverModal({ result, onRematch, onNewGame }) {
  const isWhiteWin = result && result.toLowerCase().includes('white wins');
  const isBlackWin = result && result.toLowerCase().includes('black wins');
  const isDraw = result && (
    result.toLowerCase().includes('draw') ||
    result.toLowerCase().includes('stalemate')
  );

  let icon = '🏁';
  if (isWhiteWin) icon = '♔';
  if (isBlackWin) icon = '♚';
  if (isDraw) icon = '⚖';

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Game over">
      <div className="modal-box modal-enter" style={{ maxWidth: 380, textAlign: 'center' }}>
        <div className="game-over-result">
          <div className="game-over-icon">{icon}</div>
          <div className="game-over-title">
            {isWhiteWin ? 'White Wins!' : isBlackWin ? 'Black Wins!' : isDraw ? 'Draw!' : 'Game Over'}
          </div>
          <div className="game-over-subtitle">{result}</div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button
            className="btn btn-secondary"
            onClick={onRematch}
            style={{ flex: 1 }}
          >
            <RotateCcw size={14} />
            Rematch
          </button>
          <button
            className="btn btn-primary"
            onClick={onNewGame}
            style={{ flex: 1 }}
          >
            <Trophy size={14} />
            New Game
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Resume Toast ─────────────────────────────────────────────────────────────
function ResumeBanner({ savedData, onResume, onDismiss }) {
  return (
    <div className="toast-banner" role="alert">
      <span className="toast-text">Resume your last game?</span>
      <button className="btn btn-primary" style={{ padding: '5px 12px', fontSize: 12 }} onClick={onResume}>
        Yes
      </button>
      <button className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: 12 }} onClick={onDismiss}>
        No
      </button>
    </div>
  );
}

// ── Mobile Tabs ──────────────────────────────────────────────────────────────
function MobileSidebar({ moveHistory, onNewGame, onUndo, onFlip, onResign, onOfferDraw, canUndo, gameOver, mode, isAiThinking }) {
  const [activeTab, setActiveTab] = useState('history');

  return (
    <div className="mobile-tabs card" style={{ display: 'block', width: '100%', maxWidth: 520 }}>
      <div className="tab-bar">
        <button
          className={`tab-btn${activeTab === 'history' ? ' active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Moves
        </button>
        <button
          className={`tab-btn${activeTab === 'controls' ? ' active' : ''}`}
          onClick={() => setActiveTab('controls')}
        >
          Controls
        </button>
      </div>
      <div className={`tab-content${activeTab === 'history' ? ' active' : ''}`} style={{ padding: 0, maxHeight: 200, overflowY: 'auto' }}>
        <MoveHistory moveHistory={moveHistory} currentMoveIndex={moveHistory.length - 1} />
      </div>
      <div className={`tab-content${activeTab === 'controls' ? ' active' : ''}`}>
        <GameControls
          onNewGame={onNewGame}
          onUndo={onUndo}
          onFlip={onFlip}
          onResign={onResign}
          onOfferDraw={onOfferDraw}
          canUndo={canUndo}
          gameOver={gameOver}
          mode={mode}
          isAiThinking={isAiThinking}
        />
      </div>
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const {
    state,
    chess,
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
    saveToStorage,
  } = useChessGame();

  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showGameOverModal, setShowGameOverModal] = useState(false);
  const [savedGame, setSavedGame] = useState(null);
  const [showResumeBanner, setShowResumeBanner] = useState(false);
  const [lastConfig, setLastConfig] = useState(null);

  // Board sizing
  const [boardSize, setBoardSize] = useState(560);
  const boardRef = useRef(null);

  useEffect(() => {
    const updateSize = () => {
      if (window.innerWidth <= 900) {
        const available = Math.min(window.innerWidth - 24, 520);
        setBoardSize(available);
      } else {
        setBoardSize(560);
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Timer
  const { whiteMs, blackMs, unlimited, resetTimers, setTimers } = useTimer(
    state.timeControl,
    state.turn,
    state.gameOver || state.isAiThinking,
    handleFlagFall
  );

  // Save timer state to ref for storage
  useEffect(() => {
    if (!state.gameOver) {
      saveToStorage({ whiteMs, blackMs });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.moveHistory.length]);

  // Check for saved game on mount
  useEffect(() => {
    const saved = loadFromStorage();
    if (saved && saved.pgn) {
      setSavedGame(saved);
      setShowResumeBanner(true);
    } else {
      setShowSetupModal(true);
    }
  }, []);

  // Show game over modal when game ends
  useEffect(() => {
    if (state.gameOver && !showGameOverModal) {
      const timer = setTimeout(() => setShowGameOverModal(true), 600);
      return () => clearTimeout(timer);
    }
  }, [state.gameOver]);

  const handleResumeGame = useCallback(() => {
    if (!savedGame) return;
    setShowResumeBanner(false);
    const wMs = savedGame.whiteMs !== undefined
      ? savedGame.whiteMs
      : (savedGame.timeControl ? savedGame.timeControl.minutes * 60000 : 0);
    const bMs = savedGame.blackMs !== undefined
      ? savedGame.blackMs
      : (savedGame.timeControl ? savedGame.timeControl.minutes * 60000 : 0);
    resumeGame(savedGame);
    setTimers(wMs, bMs);
  }, [savedGame, resumeGame, setTimers]);

  const handleDismissResume = useCallback(() => {
    setShowResumeBanner(false);
    clearStorage();
    setShowSetupModal(true);
  }, [clearStorage]);

  const handleStartNewGame = useCallback((config) => {
    setLastConfig(config);
    startNewGame(config);
    resetTimers(config.timeControl);
    setShowSetupModal(false);
    setShowGameOverModal(false);
  }, [startNewGame, resetTimers]);

  const handleRematch = useCallback(() => {
    if (lastConfig) {
      handleStartNewGame(lastConfig);
    } else {
      setShowSetupModal(true);
      setShowGameOverModal(false);
    }
  }, [lastConfig, handleStartNewGame]);

  const handleDragMove = useCallback((from, to) => {
    makeMove(from, to, null);
  }, [makeMove]);

  // Determine which player panels show (top = opponent/black by default, bottom = you/white)
  const topColor = state.flipped ? 'w' : 'b';
  const bottomColor = state.flipped ? 'b' : 'w';

  const topMs = topColor === 'w' ? whiteMs : blackMs;
  const bottomMs = bottomColor === 'w' ? whiteMs : blackMs;

  const topName = topColor === 'w' ? 'White' : 'Black';
  const bottomName = bottomColor === 'w' ? 'White' : 'Black';

  const topCaptured = state.capturedPieces[topColor] || [];
  const bottomCaptured = state.capturedPieces[bottomColor] || [];

  const topAdvantage = topColor === 'w'
    ? state.materialAdvantage.white
    : state.materialAdvantage.black;
  const bottomAdvantage = bottomColor === 'w'
    ? state.materialAdvantage.white
    : state.materialAdvantage.black;

  const promotionColor = state.promotionPending
    ? (state.turn === 'w' ? 'w' : 'b')
    : null;

  const canUndo = state.moveHistory.length > 0 && !state.isAiThinking;

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="app-logo font-cinzel">
          <span className="app-logo-icon" aria-hidden="true">♔</span>
          ChessMaster
        </div>
        <div className="header-actions">
          <button
            className="btn btn-primary"
            onClick={() => setShowSetupModal(true)}
            aria-label="Start new game"
            style={{ gap: 6 }}
          >
            <span>New Game</span>
          </button>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => setShowSetupModal(true)}
            aria-label="Settings"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Main layout */}
      <main className="app-main">
        {/* Board column */}
        <div className="board-column">
          {/* Top player panel */}
          <PlayerPanel
            color={topColor}
            name={topName}
            isActive={state.turn === topColor && !state.gameOver}
            isCheck={state.isCheck && state.turn === topColor}
            timerMs={topMs}
            unlimited={unlimited}
            gameOver={state.gameOver}
            capturedPieces={topCaptured}
            materialAdvantage={topAdvantage}
            isAiThinking={state.isAiThinking && state.turn === topColor}
            mode={state.mode}
          />

          {/* Board */}
          <div
            ref={boardRef}
            style={{ width: boardSize, height: boardSize }}
          >
            <Board
              chess={chess}
              fen={state.fen}
              turn={state.turn}
              selectedSquare={state.selectedSquare}
              legalMoves={state.legalMoves}
              lastMove={state.lastMove}
              isCheck={state.isCheck}
              gameOver={state.gameOver}
              flipped={state.flipped}
              onSquareClick={selectSquare}
              onMove={handleDragMove}
            />
          </div>

          {/* Bottom player panel */}
          <PlayerPanel
            color={bottomColor}
            name={bottomName}
            isActive={state.turn === bottomColor && !state.gameOver}
            isCheck={state.isCheck && state.turn === bottomColor}
            timerMs={bottomMs}
            unlimited={unlimited}
            gameOver={state.gameOver}
            capturedPieces={bottomCaptured}
            materialAdvantage={bottomAdvantage}
            isAiThinking={state.isAiThinking && state.turn === bottomColor}
            mode={state.mode}
          />

          {/* Status bar (always visible under board on all sizes) */}
          <GameStatus
            turn={state.turn}
            isCheck={state.isCheck}
            isCheckmate={state.isCheckmate}
            isStalemate={state.isStalemate}
            isDraw={state.isDraw}
            gameOver={state.gameOver}
            result={state.result}
            isAiThinking={state.isAiThinking}
            mode={state.mode}
            playerColor={state.playerColor}
          />

          {/* Mobile sidebar tabs */}
          <MobileSidebar
            moveHistory={state.moveHistory}
            onNewGame={() => setShowSetupModal(true)}
            onUndo={undoMove}
            onFlip={flipBoard}
            onResign={resign}
            onOfferDraw={acceptDraw}
            canUndo={canUndo}
            gameOver={state.gameOver}
            mode={state.mode}
            isAiThinking={state.isAiThinking}
          />
        </div>

        {/* Desktop sidebar */}
        <aside className="sidebar-column sidebar-desktop">
          {/* Move history */}
          <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div className="card-header">Move History</div>
            <MoveHistory
              moveHistory={state.moveHistory}
              currentMoveIndex={state.moveHistory.length - 1}
            />
          </div>

          {/* Game controls */}
          <div className="card">
            <div className="card-header">Controls</div>
            <GameControls
              onNewGame={() => setShowSetupModal(true)}
              onUndo={undoMove}
              onFlip={flipBoard}
              onResign={resign}
              onOfferDraw={acceptDraw}
              canUndo={canUndo}
              gameOver={state.gameOver}
              mode={state.mode}
              isAiThinking={state.isAiThinking}
            />
          </div>

          {/* Game info */}
          <div className="card">
            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>Mode</span>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {state.mode === 'pvp' ? 'Player vs Player' : `vs AI — ${state.difficulty}`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>Time</span>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {state.timeControl?.minutes === 0 ? 'Unlimited' : `${state.timeControl?.minutes}+${state.timeControl?.increment}`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>Moves</span>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {Math.ceil(state.moveHistory.length / 2)} / {state.moveHistory.length}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Modals */}
      {showSetupModal && (
        <GameSetupModal
          onStart={handleStartNewGame}
          onClose={state.moveHistory.length > 0 ? () => setShowSetupModal(false) : null}
        />
      )}

      {state.promotionPending && (
        <PromotionModal
          color={promotionColor}
          onChoose={commitPromotion}
          onCancel={cancelPromotion}
        />
      )}

      {showGameOverModal && state.gameOver && (
        <GameOverModal
          result={state.result}
          onRematch={handleRematch}
          onNewGame={() => {
            setShowGameOverModal(false);
            setShowSetupModal(true);
          }}
        />
      )}

      {showResumeBanner && (
        <ResumeBanner
          savedData={savedGame}
          onResume={handleResumeGame}
          onDismiss={handleDismissResume}
        />
      )}

      {/* CreateOS Badge */}
      <a
        id="createos-badge"
        href="https://createos.sh/app"
        target="_blank"
        rel="noopener noreferrer"
      >
        <img src="https://nodeops.network/SymbolBlack.svg" alt="" />
        Built with CreateOS
      </a>
    </div>
  );
}
