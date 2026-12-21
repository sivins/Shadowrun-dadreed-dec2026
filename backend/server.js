'use strict';

require('dotenv').config();
const path = require('path');
const express = require('express');
const compression = require('compression');
const cors = require('cors');
const { CampaignStore } = require('./store');

const app = express();
const PORT = process.env.PORT || 3000;
const CAMPAIGN_PIN = (process.env.CAMPAIGN_PIN || '').trim();
const store = new CampaignStore();

app.use(compression());
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Connected SSE clients for instant multi-phone sync
const sseClients = new Set();

function broadcastState(state, sourceClientId = null) {
  const payload = `data: ${JSON.stringify({ type: 'state', state, sourceClientId })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch (_) {
      sseClients.delete(res);
    }
  }
}

// Keep Heroku router alive (55s idle timeout protection via 25s heartbeat)
setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': heartbeat\n\n');
    } catch (_) {
      sseClients.delete(res);
    }
  }
}, 25000);

function requirePin(req, res, next) {
  if (!CAMPAIGN_PIN) return next();
  const provided = (req.headers['x-campaign-pin'] || '').trim();
  if (provided !== CAMPAIGN_PIN) {
    return res.status(401).json({ error: 'Invalid Campaign PIN.' });
  }
  return next();
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    storageMode: store.mode,
    pinProtected: Boolean(CAMPAIGN_PIN),
    aiGmEnabled: Boolean(process.env.GEMINI_API_KEY),
    connectedDevices: sseClients.size
  });
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify({ type: 'state', state: store.getState() })}\n\n`);
  sseClients.add(res);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.get('/api/state', (_req, res) => {
  res.json({
    state: store.getState(),
    meta: {
      storageMode: store.mode,
      pinProtected: Boolean(CAMPAIGN_PIN),
      aiGmEnabled: Boolean(process.env.GEMINI_API_KEY)
    }
  });
});

app.put('/api/state', requirePin, async (req, res) => {
  try {
    const incoming = req.body && req.body.state;
    if (!incoming || typeof incoming !== 'object' || !incoming.runners) {
      return res.status(400).json({ error: 'Valid campaign state payload required.' });
    }
    const saved = await store.save(incoming);
    broadcastState(saved, req.body.clientId || null);
    return res.json({ ok: true, state: saved });
  } catch (err) {
    console.error('[PUT /api/state]', err);
    return res.status(500).json({ error: 'Failed to save campaign state.' });
  }
});

app.post('/api/reset', requirePin, async (req, res) => {
  try {
    const fresh = await store.reset();
    broadcastState(fresh, req.body?.clientId || null);
    return res.json({ ok: true, state: fresh });
  } catch (err) {
    console.error('[POST /api/reset]', err);
    return res.status(500).json({ error: 'Failed to reset campaign state.' });
  }
});

// Optional AI Gamemaster endpoint (enabled automatically if GEMINI_API_KEY is configured)
app.post('/api/gm', requirePin, async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not set. Add it in .env or Heroku Config Vars to enable live AI GM responses.'
    });
  }

  const message = (req.body?.message || '').trim();
  if (!message) {
    return res.status(400).json({ error: 'Message is required.' });
  }

  try {
    const state = store.getState();
    const r = state.runners;
    const liveSummary = [
      `Active Run: ${state.meta.activeRun} | Combat Turn ${state.combat.round}, Pass ${state.combat.pass}`,
      `Maestro (${r.maestro.pilot}): Phys ${r.maestro.physDmg}/${r.maestro.physMax}, Stun ${r.maestro.stunDmg}/${r.maestro.stunMax}, Edge ${r.maestro.edgeCur}/${r.maestro.edgeMax}, Mode ${r.maestro.mode}, Jumped-In: ${r.maestro.jumpedInDroneId}`,
      `Riff (${r.riff.pilot}): Phys ${r.riff.physDmg}/${r.riff.physMax}, Stun ${r.riff.stunDmg}/${r.riff.stunMax}, Edge ${r.riff.edgeCur}/${r.riff.edgeMax}, Static Veil: ${r.riff.staticVeilSustained ? 'ON' : 'OFF'}`,
      `4 (${r.four.pilot}): Phys ${r.four.physDmg}/${r.four.physMax}, Stun ${r.four.stunDmg}/${r.four.stunMax}, Edge ${r.four.edgeCur}/${r.four.edgeMax}, Active Clip: ${r.four.activeClip} (${r.four.clips[r.four.activeClip]?.cur} rds)`,
      `Syntax (${r.syntax.pilot}): Phys ${r.syntax.physDmg}/${r.syntax.physMax}, Stun ${r.syntax.stunDmg}/${r.syntax.stunMax}, Deck ${r.syntax.matrixDmg}/${r.syntax.matrixMax}, Edge ${r.syntax.edgeCur}/${r.syntax.edgeMax}, OS ${r.syntax.overwatchScore}/40, ASDF ${r.syntax.deckConfig.attack}/${r.syntax.deckConfig.sleaze}/${r.syntax.deckConfig.dp}/${r.syntax.deckConfig.fw}`
    ].join('\n');

    const systemInstruction = [
      'You are the Shadowrun 5th Edition Gamemaster for a Neo-Tokyo Black Trenchcoat campaign (with a Pink Mohawk streak from RealOrk4Life / "4").',
      'CRITICAL DICE RULE: NEVER roll dice for player characters. Whenever a test is required, state the Action Type (Free/Simple/Complex/Interrupt), Skill + Attribute, exact Dice Pool (accounting for wounds), and Limit, then pause and wait for the players to roll physical d6s and report Hits (5s & 6s) and 1s.',
      'Keep RealOrk4Life\'s Kuroda Tactical Solutions (KTS) theft secret hidden unless uncovered organically in play.',
      'Overarching hidden BBEG: Rogue AI Project Amaterasu beneath Shinjuku / Tokyo Bay.',
      `Current Live Tracker Snapshot:\n${liveSummary}`
    ].join('\n\n');

    const history = (state.gmChat || []).slice(-12).map((entry) => ({
      role: entry.role === 'gm' ? 'model' : 'user',
      parts: [{ text: entry.text }]
    }));
    history.push({ role: 'user', parts: [{ text: message }] });

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const apiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: history,
        generationConfig: { temperature: 0.7 }
      })
    });

    if (!apiRes.ok) {
      const errText = await apiRes.text();
      return res.status(502).json({ error: `Gemini API error (${apiRes.status}): ${errText.slice(0, 300)}` });
    }

    const data = await apiRes.json();
    const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || 'No response returned.';

    state.gmChat = state.gmChat || [];
    state.gmChat.push({ id: `u-${Date.now()}`, ts: new Date().toISOString(), role: 'player', text: message });
    state.gmChat.push({ id: `g-${Date.now() + 1}`, ts: new Date().toISOString(), role: 'gm', text: reply });
    await store.save(state);
    broadcastState(state);

    return res.json({ ok: true, reply, state });
  } catch (err) {
    console.error('[POST /api/gm]', err);
    return res.status(500).json({ error: 'GM request failed: ' + err.message });
  }
});

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

store.init().then(() => {
  app.listen(PORT, () => {
    console.log(`Shadowrun 5E Neo-Tokyo Hub listening on http://localhost:${PORT}`);
  });
});
