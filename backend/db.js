/**
 * db.js — auto-switching database wrapper
 * Uses pg.Pool when DATABASE_URL is set, otherwise @electric-sql/pglite
 */

let db = null;

async function initDb() {
  if (process.env.DATABASE_URL) {
    // Production: PostgreSQL via pg.Pool
    const { default: pg } = await import('pg');
    const { Pool } = pg;

    // Strip sslmode param from URL to avoid conflicts with ssl option
    const connStr = process.env.DATABASE_URL.replace(/[?&]sslmode=[^&]*/g, '');

    const pool = new Pool({
      connectionString: connStr,
      ssl: { rejectUnauthorized: false },
    });

    db = {
      async query(sql, params = []) {
        const client = await pool.connect();
        try {
          const result = await client.query(sql, params);
          return { rows: result.rows };
        } finally {
          client.release();
        }
      },
    };

    console.log('[db] Connected to PostgreSQL via pg.Pool');
  } else {
    // Development: PGlite — local file-based Postgres
    const { PGlite } = await import('@electric-sql/pglite');
    const pglite = new PGlite('/tmp/pglite-data');
    await pglite.waitReady;

    db = {
      async query(sql, params = []) {
        const result = await pglite.query(sql, params);
        return { rows: result.rows };
      },
    };

    console.log('[db] Connected to PGlite at /tmp/pglite-data');
  }

  // Run schema migrations — ONE statement per call
  await db.query(`
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      fen TEXT NOT NULL,
      mode TEXT NOT NULL,
      difficulty TEXT,
      time_control JSONB,
      player_color TEXT,
      moves JSONB DEFAULT '[]',
      game_over BOOLEAN DEFAULT FALSE,
      result TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  console.log('[db] Schema ready');
}

function getDb() {
  if (!db) throw new Error('Database not initialized — call initDb() first');
  return db;
}

export { initDb, getDb };
