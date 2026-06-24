/**
 * server.js — ChessMaster Express API
 * Entry point: imports, middleware, routes, error handler, shutdown.
 */

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb } from './db.js';
import gameRouter from './routes/game.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('[:date[iso]] :method :url :status :response-time ms'));

// ---------------------------------------------------------------------------
// Serve built frontend (SPA)
// ---------------------------------------------------------------------------
const distDir = path.join(process.cwd(), 'dist');
app.use(express.static(distDir));

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
  });
});

// ---------------------------------------------------------------------------
// API info
// ---------------------------------------------------------------------------
app.get('/api', (_req, res) => {
  res.json({
    success: true,
    data: {
      name: 'ChessMaster API',
      version: '1.0.0',
      description: 'Chess game backend with AI move generation and persistent game state',
      endpoints: [
        'GET  /health',
        'GET  /api',
        'GET  /docs',
        'POST /api/game/new',
        'POST /api/game/ai-move',
        'POST /api/game/:id/move',
        'GET  /api/game/:id',
        'POST /api/game/:id/undo',
        'GET  /api/game/:id/history',
      ],
      health: '/health',
      docs: '/docs',
    },
  });
});

// ---------------------------------------------------------------------------
// Documentation page
// ---------------------------------------------------------------------------
app.get('/docs', (_req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ChessMaster API Docs</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #0d1117; color: #e6edf3; font-family: 'Segoe UI', system-ui, sans-serif; font-size: 15px; line-height: 1.6; }
    a { color: #58a6ff; text-decoration: none; }
    a:hover { text-decoration: underline; }
    header { background: #161b22; border-bottom: 1px solid #30363d; padding: 20px 40px; display: flex; align-items: center; gap: 16px; }
    header h1 { font-size: 22px; font-weight: 700; }
    header .badge { background: #1f6feb; color: #fff; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 12px; }
    .container { max-width: 900px; margin: 0 auto; padding: 40px 24px; }
    .section { margin-bottom: 48px; }
    .section h2 { font-size: 18px; font-weight: 700; color: #f0f6fc; border-bottom: 1px solid #30363d; padding-bottom: 10px; margin-bottom: 20px; }
    .endpoint { background: #161b22; border: 1px solid #30363d; border-radius: 8px; margin-bottom: 24px; overflow: hidden; }
    .endpoint-header { display: flex; align-items: center; gap: 12px; padding: 14px 20px; background: #1c2128; cursor: pointer; }
    .method { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 4px; min-width: 52px; text-align: center; }
    .method.get  { background: #1a7f37; color: #aff5b4; }
    .method.post { background: #1558b0; color: #a5d6ff; }
    .path { font-family: 'Courier New', monospace; font-size: 14px; color: #f0f6fc; }
    .desc { margin-left: auto; font-size: 13px; color: #8b949e; }
    .endpoint-body { padding: 20px; border-top: 1px solid #30363d; }
    .endpoint-body p { margin-bottom: 10px; color: #8b949e; font-size: 14px; }
    pre { background: #0d1117; border: 1px solid #30363d; border-radius: 6px; padding: 16px; overflow-x: auto; font-family: 'Courier New', monospace; font-size: 13px; line-height: 1.5; margin-bottom: 16px; }
    .label { font-size: 12px; font-weight: 600; color: #8b949e; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
    .note { background: #1c2128; border-left: 3px solid #1f6feb; padding: 10px 14px; border-radius: 0 6px 6px 0; font-size: 13px; color: #8b949e; margin-top: 10px; }
  </style>
</head>
<body>
  <header>
    <span style="font-size:28px">♟</span>
    <h1>ChessMaster API</h1>
    <span class="badge">v1.0.0</span>
  </header>

  <div class="container">

    <div class="section">
      <h2>Overview</h2>
      <p style="color:#8b949e;margin-bottom:12px">
        ChessMaster API provides chess game state persistence and AI move generation via a pure JavaScript minimax engine with alpha-beta pruning. Base URL: <code style="background:#0d1117;padding:2px 6px;border-radius:4px">http://localhost:3000</code>
      </p>
      <div class="note">All POST endpoints accept <strong>application/json</strong>. All responses return JSON with a <code>success</code> boolean.</div>
    </div>

    <div class="section">
      <h2>Endpoints</h2>

      <!-- GET /health -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method get">GET</span>
          <span class="path">/health</span>
          <span class="desc">Service health check</span>
        </div>
        <div class="endpoint-body">
          <div class="label">Response</div>
          <pre>{ "status": "ok", "timestamp": "2024-01-15T10:30:00.000Z", "uptime": 42.3, "version": "1.0.0" }</pre>
          <div class="label">curl</div>
          <pre>curl http://localhost:3000/health</pre>
        </div>
      </div>

      <!-- POST /api/game/new -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method post">POST</span>
          <span class="path">/api/game/new</span>
          <span class="desc">Create a new game</span>
        </div>
        <div class="endpoint-body">
          <p>Creates a new game record in the database and returns initial game state.</p>
          <div class="label">Request body</div>
          <pre>{
  "mode": "pvai",
  "difficulty": "intermediate",
  "timeControl": { "minutes": 10, "increment": 0 },
  "playerColor": "white"
}</pre>
          <div class="label">Response</div>
          <pre>{
  "success": true,
  "data": {
    "gameId": "a7b3c9d1-...",
    "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "turn": "w",
    "mode": "pvai",
    "difficulty": "intermediate",
    "timeControl": { "minutes": 10, "increment": 0 },
    "playerColor": "white",
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}</pre>
          <div class="label">curl</div>
          <pre>curl -X POST http://localhost:3000/api/game/new \\
  -H "Content-Type: application/json" \\
  -d '{"mode":"pvai","difficulty":"intermediate","timeControl":{"minutes":10,"increment":0},"playerColor":"white"}'</pre>
        </div>
      </div>

      <!-- POST /api/game/ai-move -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method post">POST</span>
          <span class="path">/api/game/ai-move</span>
          <span class="desc">Get AI move for a position</span>
        </div>
        <div class="endpoint-body">
          <p>Runs minimax with alpha-beta pruning to find the best move. Depth: beginner=1, intermediate=2, advanced=3, master=4.</p>
          <div class="label">Request body</div>
          <pre>{ "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", "difficulty": "intermediate" }</pre>
          <div class="label">Response</div>
          <pre>{
  "success": true,
  "data": {
    "move": { "from": "e7", "to": "e5" },
    "thinking_time_ms": 847,
    "evaluation": -15
  }
}</pre>
          <div class="label">curl</div>
          <pre>curl -X POST http://localhost:3000/api/game/ai-move \\
  -H "Content-Type: application/json" \\
  -d '{"fen":"rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1","difficulty":"intermediate"}'</pre>
        </div>
      </div>

      <!-- POST /api/game/:id/move -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method post">POST</span>
          <span class="path">/api/game/:id/move</span>
          <span class="desc">Make a move in a game</span>
        </div>
        <div class="endpoint-body">
          <p>Validates and applies a move to the stored game state. Returns updated position and game status.</p>
          <div class="label">Request body</div>
          <pre>{ "from": "e2", "to": "e4" }</pre>
          <div class="label">Response</div>
          <pre>{
  "success": true,
  "data": {
    "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "move": { "from": "e2", "to": "e4" },
    "san": "e4",
    "check": false,
    "checkmate": false,
    "stalemate": false,
    "draw": false,
    "turn": "b"
  }
}</pre>
        </div>
      </div>

      <!-- GET /api/game/:id -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method get">GET</span>
          <span class="path">/api/game/:id</span>
          <span class="desc">Get full game state</span>
        </div>
        <div class="endpoint-body">
          <div class="label">Response</div>
          <pre>{
  "success": true,
  "data": {
    "gameId": "a7b3c9d1-...",
    "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "turn": "b",
    "moves": ["e4"],
    "pgn": "1. e4",
    "gameOver": false,
    "mode": "pvai",
    "difficulty": "intermediate",
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}</pre>
        </div>
      </div>

      <!-- POST /api/game/:id/undo -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method post">POST</span>
          <span class="path">/api/game/:id/undo</span>
          <span class="desc">Undo last move</span>
        </div>
        <div class="endpoint-body">
          <div class="label">Response</div>
          <pre>{ "success": true, "data": { "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "moves": [] } }</pre>
        </div>
      </div>

      <!-- GET /api/game/:id/history -->
      <div class="endpoint">
        <div class="endpoint-header">
          <span class="method get">GET</span>
          <span class="path">/api/game/:id/history</span>
          <span class="desc">Get verbose move history</span>
        </div>
        <div class="endpoint-body">
          <div class="label">Response</div>
          <pre>{
  "success": true,
  "data": {
    "moves": [
      { "san": "e4", "from": "e2", "to": "e4", "piece": "p", "flags": "b" },
      { "san": "e5", "from": "e7", "to": "e5", "piece": "p", "flags": "b" }
    ]
  }
}</pre>
        </div>
      </div>

    </div>

    <div class="section">
      <h2>Error Codes</h2>
      <pre>{
  "INVALID_INPUT":  "Bad or missing request parameters",
  "GAME_NOT_FOUND": "No game with that ID exists",
  "INVALID_MOVE":   "The move is illegal in the current position",
  "GAME_OVER":      "The game has already ended",
  "INTERNAL_ERROR": "Unexpected server error"
}</pre>
    </div>

    <div class="section">
      <h2>Difficulty & Thinking Time</h2>
      <pre>{
  "beginner":     { "depth": 1, "thinking_ms": "300–800" },
  "intermediate": { "depth": 2, "thinking_ms": "500–1200" },
  "advanced":     { "depth": 3, "thinking_ms": "800–2000" },
  "master":       { "depth": 4, "thinking_ms": "1500–3000" }
}</pre>
    </div>

  </div>
</body>
</html>`);
});

// ---------------------------------------------------------------------------
// Game routes
// ---------------------------------------------------------------------------
app.use('/api', gameRouter);

// ---------------------------------------------------------------------------
// SPA fallback — serve index.html for all non-/api routes
// ---------------------------------------------------------------------------
app.get(/^(?!\/api|\/health|\/docs).*$/, (req, res) => {
  const indexPath = path.join(distDir, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      // If no built frontend, return a friendly message
      res.status(200).json({
        message: 'ChessMaster API is running. Frontend not yet built.',
        api: '/api',
        health: '/health',
        docs: '/docs',
      });
    }
  });
});

// ---------------------------------------------------------------------------
// Global error handler
// ---------------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[error]', err.message, err.stack);
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: err.message || 'An unexpected error occurred',
    },
  });
});

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------
async function start() {
  try {
    await initDb();
    const server = app.listen(PORT, () => {
      console.log(`[server] ChessMaster API listening on port ${PORT}`);
      console.log(`[server] Docs: http://localhost:${PORT}/docs`);
      console.log(`[server] Health: http://localhost:${PORT}/health`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('[server] SIGTERM received — shutting down gracefully');
      server.close(() => {
        console.log('[server] HTTP server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('[server] SIGINT received — shutting down');
      server.close(() => process.exit(0));
    });
  } catch (err) {
    console.error('[server] Failed to start:', err.message);
    process.exit(1);
  }
}

start();
