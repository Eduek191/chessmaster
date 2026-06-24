import React, { useState } from 'react';
import { X } from 'lucide-react';

const DIFFICULTIES = [
  { id: 'beginner', label: 'Beginner', sub: 'Random moves', icon: '🌱' },
  { id: 'intermediate', label: 'Intermediate', sub: 'Prefers captures', icon: '⚔️' },
  { id: 'advanced', label: 'Advanced', sub: 'Tactical play', icon: '🧠' },
  { id: 'master', label: 'Master', sub: 'Best effort', icon: '👑' },
];

const TIME_CONTROLS = [
  { id: 'bullet', label: 'Bullet', sub: '1+0', minutes: 1, increment: 0 },
  { id: 'blitz3', label: 'Blitz', sub: '3+2', minutes: 3, increment: 2 },
  { id: 'blitz5', label: 'Blitz', sub: '5+0', minutes: 5, increment: 0 },
  { id: 'rapid', label: 'Rapid', sub: '10+0', minutes: 10, increment: 0 },
  { id: 'classical', label: 'Classical', sub: '30+0', minutes: 30, increment: 0 },
  { id: 'unlimited', label: 'Unlimited', sub: '∞', minutes: 0, increment: 0 },
];

const COLORS = [
  { id: 'white', label: 'White', icon: '♔' },
  { id: 'black', label: 'Black', icon: '♚' },
  { id: 'random', label: 'Random', icon: '🎲' },
];

export default function GameSetupModal({ onStart, onClose }) {
  const [mode, setMode] = useState('pvai');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [timeControlId, setTimeControlId] = useState('rapid');
  const [playerColor, setPlayerColor] = useState('white');

  const selectedTC = TIME_CONTROLS.find(tc => tc.id === timeControlId) || TIME_CONTROLS[3];

  const handleStart = () => {
    let color = playerColor;
    if (color === 'random') {
      color = Math.random() > 0.5 ? 'white' : 'black';
    }

    onStart({
      mode,
      difficulty,
      timeControl: { minutes: selectedTC.minutes, increment: selectedTC.increment },
      playerColor: color,
    });
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Game setup">
      <div className="modal-box modal-enter" style={{ maxWidth: 480 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <div>
            <div className="modal-title">New Game</div>
            <div className="modal-subtitle" style={{ marginBottom: 0 }}>Configure your match</div>
          </div>
          {onClose && (
            <button
              className="btn btn-ghost btn-icon"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Mode */}
        <div className="modal-section">
          <div className="modal-section-label">Game Mode</div>
          <div className="option-grid cols-2">
            <button
              className={`option-btn${mode === 'pvp' ? ' selected' : ''}`}
              onClick={() => setMode('pvp')}
              aria-pressed={mode === 'pvp'}
            >
              <span className="option-btn-icon">🤝</span>
              <span className="option-btn-label">Player vs Player</span>
              <span className="option-btn-sub">Two humans, local</span>
            </button>
            <button
              className={`option-btn${mode === 'pvai' ? ' selected' : ''}`}
              onClick={() => setMode('pvai')}
              aria-pressed={mode === 'pvai'}
            >
              <span className="option-btn-icon">🤖</span>
              <span className="option-btn-label">Player vs AI</span>
              <span className="option-btn-sub">Play against the engine</span>
            </button>
          </div>
        </div>

        {/* Difficulty (AI only) */}
        {mode === 'pvai' && (
          <div className="modal-section">
            <div className="modal-section-label">AI Difficulty</div>
            <div className="option-grid cols-4">
              {DIFFICULTIES.map(d => (
                <button
                  key={d.id}
                  className={`option-btn${difficulty === d.id ? ' selected' : ''}`}
                  onClick={() => setDifficulty(d.id)}
                  aria-pressed={difficulty === d.id}
                >
                  <span className="option-btn-icon" style={{ fontSize: 18 }}>{d.icon}</span>
                  <span className="option-btn-label">{d.label}</span>
                  <span className="option-btn-sub">{d.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Color choice (AI only) */}
        {mode === 'pvai' && (
          <div className="modal-section">
            <div className="modal-section-label">Play As</div>
            <div className="option-grid cols-3">
              {COLORS.map(c => (
                <button
                  key={c.id}
                  className={`option-btn${playerColor === c.id ? ' selected' : ''}`}
                  onClick={() => setPlayerColor(c.id)}
                  aria-pressed={playerColor === c.id}
                >
                  <span className="option-btn-icon">{c.icon}</span>
                  <span className="option-btn-label">{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Time control */}
        <div className="modal-section">
          <div className="modal-section-label">Time Control</div>
          <div className="option-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {TIME_CONTROLS.map(tc => (
              <button
                key={tc.id}
                className={`option-btn${timeControlId === tc.id ? ' selected' : ''}`}
                onClick={() => setTimeControlId(tc.id)}
                aria-pressed={timeControlId === tc.id}
              >
                <span className="option-btn-label">{tc.label}</span>
                <span className="option-btn-sub" style={{ fontSize: 12, fontWeight: 600 }}>{tc.sub}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Start button */}
        <button
          className="btn btn-primary"
          onClick={handleStart}
          style={{ width: '100%', padding: '12px', fontSize: 14, fontWeight: 600 }}
        >
          ♟ Start Game
        </button>
      </div>
    </div>
  );
}
