'use strict';

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { createInitialState } = require('./seedData');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'campaign-state.json');

class CampaignStore {
  constructor() {
    this.state = createInitialState();
    this.pool = null;
    this.mode = 'json-file';
  }

  async init() {
    if (process.env.DATABASE_URL) {
      try {
        const useSsl = !process.env.DATABASE_URL.includes('localhost') && !process.env.DATABASE_URL.includes('127.0.0.1');
        this.pool = new Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: useSsl ? { rejectUnauthorized: false } : false
        });
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS sr5_campaign_state (
            id INTEGER PRIMARY KEY,
            payload JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
        const res = await this.pool.query('SELECT payload FROM sr5_campaign_state WHERE id = 1');
        if (res.rows.length > 0 && res.rows[0].payload) {
          this.state = res.rows[0].payload;
        } else {
          await this.save(this.state);
        }
        this.mode = 'postgres';
        console.log('[Store] Connected to PostgreSQL persistence.');
        return;
      } catch (err) {
        console.warn('[Store] Postgres unavailable, falling back to JSON file store:', err.message);
        this.pool = null;
      }
    }

    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        this.state = JSON.parse(raw);
      } catch (err) {
        console.warn('[Store] Corrupt state file, re-seeding initial state:', err.message);
        this.state = createInitialState();
        await this.save(this.state);
      }
    } else {
      await this.save(this.state);
    }
    console.log('[Store] Using local JSON file persistence:', DATA_FILE);
  }

  getState() {
    return this.state;
  }

  async save(nextState) {
    nextState.meta = nextState.meta || {};
    nextState.meta.updatedAt = new Date().toISOString();
    this.state = nextState;

    if (this.pool) {
      await this.pool.query(
        `INSERT INTO sr5_campaign_state (id, payload, updated_at)
         VALUES (1, $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [JSON.stringify(this.state)]
      );
    } else {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    }
    return this.state;
  }

  async reset() {
    const fresh = createInitialState();
    return this.save(fresh);
  }
}

module.exports = { CampaignStore };
