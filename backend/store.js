'use strict';

const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { Pool } = require('pg');
const { google } = require('googleapis');
const { createInitialState } = require('./seedData');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'campaign-state.json');

function parseServiceAccountCredentials(rawInput) {
  let raw = (rawInput || '').trim();
  if (!raw) return null;
  // Support base64-encoded JSON keys as well as raw single-line JSON
  if (!raw.startsWith('{')) {
    raw = Buffer.from(raw, 'base64').toString('utf8').trim();
  }
  const parsed = JSON.parse(raw);
  if (parsed.private_key && typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

function fingerprintState(stateObj) {
  if (!stateObj || !stateObj.runners) return '';
  const clone = {
    meta: { ...stateObj.meta, updatedAt: undefined },
    combat: stateObj.combat,
    runners: stateObj.runners,
    logs: stateObj.logs || [],
    gmChat: stateObj.gmChat || []
  };
  return JSON.stringify(clone);
}

class CampaignStore {
  constructor() {
    this.state = createInitialState();
    this.lastFingerprint = fingerprintState(this.state);
    this.pool = null;
    this.drive = null;
    this.sheets = null;
    this.driveFileId = (process.env.GOOGLE_SYNC_SHEET_ID || process.env.GOOGLE_DRIVE_FILE_ID || '').trim();
    this.mode = 'json-file';
    this.isSaving = false;
    this.pendingFlushTimer = null;
  }

  async init() {
    // 1. Priority: Google Sheets / Google Drive Two-Way Sync Bridge
    if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON && this.driveFileId) {
      try {
        const credentials = parseServiceAccountCredentials(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
        const auth = new google.auth.GoogleAuth({
          credentials,
          scopes: [
            'https://www.googleapis.com/auth/drive',
            'https://www.googleapis.com/auth/spreadsheets'
          ]
        });
        this.drive = google.drive({ version: 'v3', auth });
        this.sheets = google.sheets({ version: 'v4', auth });

        const metaRes = await this.drive.files.get({
          fileId: this.driveFileId,
          fields: 'id, name, mimeType'
        });
        const mimeType = metaRes.data.mimeType;

        if (mimeType === 'application/vnd.google-apps.spreadsheet') {
          this.mode = 'google-sheets';
          await this.ensureSheetTabs();
          const loaded = await this.loadFromSheets();
          if (loaded && loaded.runners) {
            this.state = loaded;
            this.lastFingerprint = fingerprintState(this.state);
          } else {
            await this.saveToSheets(this.state);
          }
          console.log(`[Store] Connected to Google Sheets two-way sync ("${metaRes.data.name}").`);
          return;
        } else {
          this.mode = 'google-drive';
          const loaded = await this.loadFromDriveJson();
          if (loaded && loaded.runners) {
            this.state = loaded;
            this.lastFingerprint = fingerprintState(this.state);
          } else {
            await this.saveToDriveJson(this.state);
          }
          console.log(`[Store] Connected to Google Drive JSON sync ("${metaRes.data.name}").`);
          return;
        }
      } catch (err) {
        console.warn('[Store] Google Drive/Sheets bridge unavailable, falling back:', err.message);
        this.drive = null;
        this.sheets = null;
      }
    }

    // 2. Fallback: Heroku Postgres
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
          this.lastFingerprint = fingerprintState(this.state);
        } else {
          this.mode = 'postgres';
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

    // 3. Fallback: Local JSON file
    this.mode = 'json-file';
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        this.state = JSON.parse(raw);
        this.lastFingerprint = fingerprintState(this.state);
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

  async ensureSheetTabs() {
    const info = await this.sheets.spreadsheets.get({ spreadsheetId: this.driveFileId });
    const existing = new Set((info.data.sheets || []).map((s) => s.properties.title));
    const requests = [];
    if (!existing.has('Dashboard')) {
      requests.push({ addSheet: { properties: { title: 'Dashboard' } } });
    }
    if (!existing.has('State')) {
      requests.push({ addSheet: { properties: { title: 'State' } } });
    }
    if (requests.length > 0) {
      await this.sheets.spreadsheets.batchUpdate({
        spreadsheetId: this.driveFileId,
        requestBody: { requests }
      });
    }
  }

  async loadFromSheets() {
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.driveFileId,
      range: 'State!A2:B9'
    });
    const rows = res.data.values || [];
    if (rows.length === 0) return null;

    const map = {};
    for (const [k, v] of rows) {
      if (k && v) {
        map[k.trim()] = JSON.parse(v);
      }
    }
    if (!map.maestro || !map.riff || !map.four || !map.syntax) return null;

    return {
      meta: map.meta || createInitialState().meta,
      combat: map.combat || createInitialState().combat,
      runners: {
        maestro: map.maestro,
        riff: map.riff,
        four: map.four,
        syntax: map.syntax
      },
      logs: map.logs || [],
      gmChat: map.gmChat || []
    };
  }

  async saveToSheets(stateObj) {
    const r = stateObj.runners;
    const fourClip = r.four.clips[r.four.activeClip];
    const dashboardValues = [
      ['SR5 NEO-TOKYO LIVE DASHBOARD', `Turn ${stateObj.combat.round} / Pass ${stateObj.combat.pass}`, `Updated: ${stateObj.meta.updatedAt}`, '', '', '', ''],
      ['Runner', 'Pilot', 'Physical', 'Stun', 'Edge', 'Mode / Deck', 'Special Status'],
      ['Maestro', r.maestro.pilot, `${r.maestro.physDmg}/${r.maestro.physMax}`, `${r.maestro.stunDmg}/${r.maestro.stunMax}`, `${r.maestro.edgeCur}/${r.maestro.edgeMax}`, r.maestro.mode, `Jumped-In: ${r.maestro.jumpedInDroneId}`],
      ['Fret ("Riff")', r.riff.pilot, `${r.riff.physDmg}/${r.riff.physMax}`, `${r.riff.stunDmg}/${r.riff.stunMax}`, `${r.riff.edgeCur}/${r.riff.edgeMax}`, r.riff.mode, `Static Veil: ${r.riff.staticVeilSustained ? 'ON' : 'OFF'}`],
      ['RealOrk4Life ("4")', r.four.pilot, `${r.four.physDmg}/${r.four.physMax}`, `${r.four.stunDmg}/${r.four.stunMax}`, `${r.four.edgeCur}/${r.four.edgeMax}`, r.four.mode, `Clip: ${r.four.activeClip.toUpperCase()} (${fourClip ? fourClip.cur : 0}/15)`],
      ['Syntax', r.syntax.pilot, `${r.syntax.physDmg}/${r.syntax.physMax}`, `${r.syntax.stunDmg}/${r.syntax.stunMax}`, `${r.syntax.edgeCur}/${r.syntax.edgeMax}`, `${r.syntax.mode} (${r.syntax.deckConfig.attack}/${r.syntax.deckConfig.sleaze}/${r.syntax.deckConfig.dp}/${r.syntax.deckConfig.fw})`, `OS: ${r.syntax.overwatchScore}/40 | Deck: ${r.syntax.matrixDmg}/${r.syntax.matrixMax}`]
    ];

    const stateValues = [
      ['Section_Key', 'JSON_Payload (Editable by Gemini GM or Heroku App)'],
      ['meta', JSON.stringify(stateObj.meta)],
      ['combat', JSON.stringify(stateObj.combat)],
      ['maestro', JSON.stringify(r.maestro)],
      ['riff', JSON.stringify(r.riff)],
      ['four', JSON.stringify(r.four)],
      ['syntax', JSON.stringify(r.syntax)],
      ['logs', JSON.stringify(stateObj.logs || [])],
      ['gmChat', JSON.stringify(stateObj.gmChat || [])]
    ];

    await this.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: this.driveFileId,
      requestBody: {
        valueInputOption: 'RAW',
        data: [
          { range: 'Dashboard!A1:G6', values: dashboardValues },
          { range: 'State!A1:B9', values: stateValues }
        ]
      }
    });
  }

  async loadFromDriveJson() {
    if (!this.drive || !this.driveFileId) return null;
    const res = await this.drive.files.get(
      { fileId: this.driveFileId, alt: 'media' },
      { responseType: 'text' }
    );
    if (!res.data) return null;
    return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  }

  async saveToDriveJson(stateObj) {
    if (!this.drive || !this.driveFileId) return;
    const jsonText = JSON.stringify(stateObj, null, 2);
    await this.drive.files.update({
      fileId: this.driveFileId,
      media: {
        mimeType: 'application/json',
        body: Readable.from([jsonText])
      }
    });
  }

  async refreshFromDrive() {
    if (this.isSaving || this.pendingFlushTimer) {
      return { refreshed: false, changed: false, reason: 'Local write in progress.' };
    }
    if (this.mode === 'google-sheets' && this.sheets) {
      const latest = await this.loadFromSheets();
      if (latest && latest.runners) {
        const nextFp = fingerprintState(latest);
        const changed = nextFp !== this.lastFingerprint;
        this.state = latest;
        this.lastFingerprint = nextFp;
        return { refreshed: true, changed, state: this.state };
      }
      return { refreshed: false, changed: false, reason: 'Google Sheet State tab missing runner rows.' };
    }
    if (this.mode === 'google-drive' && this.drive) {
      const latest = await this.loadFromDriveJson();
      if (latest && latest.runners) {
        const nextFp = fingerprintState(latest);
        const changed = nextFp !== this.lastFingerprint;
        this.state = latest;
        this.lastFingerprint = nextFp;
        return { refreshed: true, changed, state: this.state };
      }
      return { refreshed: false, changed: false, reason: 'Drive JSON file missing runners payload.' };
    }
    return { refreshed: false, changed: false, reason: 'Google Drive/Sheets bridge is not active.' };
  }

  getState() {
    return this.state;
  }

  scheduleCloudFlush() {
    clearTimeout(this.pendingFlushTimer);
    this.pendingFlushTimer = setTimeout(async () => {
      this.pendingFlushTimer = null;
      this.isSaving = true;
      try {
        if (this.mode === 'google-sheets' && this.sheets) {
          await this.saveToSheets(this.state);
        } else if (this.mode === 'google-drive' && this.drive) {
          await this.saveToDriveJson(this.state);
        }
      } catch (err) {
        console.error('[Store] Cloud flush error:', err.message);
      } finally {
        this.isSaving = false;
      }
    }, 350);
  }

  async save(nextState) {
    nextState.meta = nextState.meta || {};
    nextState.meta.updatedAt = new Date().toISOString();
    this.state = nextState;
    this.lastFingerprint = fingerprintState(this.state);

    if (this.mode === 'google-sheets' || this.mode === 'google-drive') {
      // Update memory immediately for <10ms phone sync and coalesce rapid taps into one Google API write
      this.scheduleCloudFlush();
    } else if (this.pool) {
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
