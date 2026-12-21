(() => {
  'use strict';

  const CLIENT_ID = 'client-' + Math.random().toString(36).slice(2, 10);
  const LOCAL_BACKUP_KEY = 'sr5_neotokyo_state_v1';

  let state = null;
  let storageMode = 'json-file';
  let activeFilter = localStorage.getItem('sr5_pilot_filter') || 'all';
  let secretUnlocked = false;
  let saveTimer = null;

  const $ = (sel) => document.querySelector(sel);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function calcWoundPenalty(runner) {
    const physPen = Math.floor((runner.physDmg || 0) / 3);
    const stunPen = Math.floor((runner.stunDmg || 0) / 3);
    return -(physPen + stunPen);
  }

  function scheduleSave() {
    if (!state) return;
    localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(state));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const res = await fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state, clientId: CLIENT_ID })
        });
        if (!res.ok) throw new Error('Save HTTP ' + res.status);
        setSyncStatus(true);
      } catch (err) {
        console.warn('Offline save fallback:', err.message);
        setSyncStatus(false);
      }
    }, 180);
  }

  function setSyncStatus(online) {
    const badge = $('#syncBadge');
    const pullBtn = $('#pullDriveBtn');
    const isDrive = storageMode === 'google-sheets' || storageMode === 'google-drive';
    if (pullBtn) {
      pullBtn.classList.toggle('hidden', !isDrive);
    }
    if (!badge) return;
    if (!online) {
      badge.textContent = 'LOCAL BACKUP';
      badge.className = 'sync-badge offline';
      return;
    }
    badge.textContent = isDrive ? 'DRIVE SYNC' : 'LIVE SYNC';
    badge.className = 'sync-badge online';
  }

  function showDiceCallout({ runner, name, pool, limit, type, notes, ignoreWounds = false }) {
    const wound = ignoreWounds ? 0 : calcWoundPenalty(runner);
    const diagBonus = (!ignoreWounds && state.combat.diagnosticsTarget === runner.id)
      ? Number(state.combat.diagnosticsHits || 0)
      : 0;
    const finalPool = Math.max(0, Number(pool) + wound + diagBonus);
    const glitchOnes = Math.max(1, Math.ceil(finalPool / 2));

    const modParts = [];
    if (wound !== 0) modParts.push(`Wounds ${wound}d`);
    if (diagBonus > 0) modParts.push(`Sprite Diagnostics +${diagBonus}d / +1 Limit`);
    if (notes) modParts.push(notes);

    $('#diceActionType').textContent = `${runner.handle.toUpperCase()} • ${type.toUpperCase()}`;
    $('#diceActionName').textContent = name;
    $('#diceActionNotes').textContent = modParts.join(' • ');
    $('#dicePoolVal').textContent = `${finalPool}d6`;
    $('#diceLimitVal').textContent = String(limit);
    $('#diceGlitchVal').textContent = `${glitchOnes}+`;
    $('#diceDrawer').classList.remove('hidden');
  }

  function renderTrackBoxes(runnerId, field, maxField, cssType) {
    const runner = state.runners[runnerId];
    const cur = runner[field] || 0;
    const max = runner[maxField] || 10;
    let html = '';
    for (let i = 1; i <= max; i++) {
      const filled = i <= cur ? `filled ${cssType}` : '';
      html += `<button class="cm-box ${filled}" data-cm-runner="${runnerId}" data-cm-field="${field}" data-cm-val="${i}">${i}</button>`;
    }
    return html;
  }

  function renderMaestroExtras(r) {
    const initStr = r.mode === 'Hot-Sim VR'
      ? `${r.toolboxActive ? 10 : 9} + 4D6`
      : r.mode === 'Cold-Sim VR'
        ? `${r.toolboxActive ? 10 : 9} + 3D6`
        : '9 + 1D6';

    const dronesHtml = r.drones.map((d) => {
      const isJumped = r.jumpedInDroneId === d.id;
      let boxes = '';
      for (let i = 1; i <= d.cmMax; i++) {
        boxes += `<button class="cm-box ${i <= d.cmDmg ? 'filled phys' : ''}" data-drone-cm="${d.id}" data-val="${i}">${i}</button>`;
      }
      return `
        <div class="drone-card">
          <div class="drone-head">
            <span>${escapeHtml(d.name)}</span>
            <button class="mini-btn ${isJumped ? 'active' : ''}" data-jump-drone="${d.id}">
              ${isJumped ? 'Jumped In' : 'Jump In'}
            </button>
          </div>
          <div class="drone-sub">${escapeHtml(d.role)} • Armor ${d.armor} • Handl ${d.handling} • Sens ${d.sensor} • ${escapeHtml(d.ammo)}</div>
          <div class="cm-boxes">${boxes}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="sub-section">
        <div class="sub-title">
          <span>Rigger Interface (${initStr} Init)</span>
          <label><input type="checkbox" data-maestro-toolbox ${r.toolboxActive ? 'checked' : ''} /> Toolbox (+1 DP)</label>
        </div>
        <div class="preset-row">
          ${['Hot-Sim VR', 'Cold-Sim VR', 'AR / Meatspace'].map((m) => `
            <button class="mini-btn ${r.mode === m ? 'active' : ''}" data-runner-mode="maestro" data-mode="${m}">${m}</button>
          `).join('')}
        </div>
      </div>
      <div class="sub-section">
        <div class="sub-title"><span>The Drone Orchestra (Slaved to Liegelord FW 6)</span></div>
        ${dronesHtml}
      </div>
    `;
  }

  function renderRiffExtras(r) {
    const lvl = Number(r.selectedFormLevel || 4);
    const formsHtml = r.complexForms.map((cf) => {
      const fv = Math.max(2, lvl + cf.fvOffset);
      const isPhys = fv > 6;
      return `
        <div class="cf-row">
          <div class="drone-head">
            <span>${escapeHtml(cf.name)} <small style="color:var(--muted)">(${cf.target})</small></span>
            <div>
              <span class="fading-tag ${isPhys ? 'fading-phys' : 'fading-stun'}">FV ${fv} ${isPhys ? 'PHYS!' : 'STUN'}</span>
              <button class="mini-btn" data-thread-cf="${cf.id}">Thread 13d</button>
            </div>
          </div>
          <div class="drone-sub">${escapeHtml(cf.desc)}</div>
        </div>
      `;
    }).join('');

    const spritesHtml = r.sprites.map((sp) => `
      <div class="drone-card">
        <div class="drone-head">
          <span>${escapeHtml(sp.name)}</span>
          <div>
            <button class="mini-btn" data-sprite-task="${sp.id}" data-delta="-1">-1 Task</button>
            <span class="pill">${sp.tasksCur} / ${sp.tasksMax} Tasks</span>
            <button class="mini-btn" data-sprite-task="${sp.id}" data-delta="1">+</button>
          </div>
        </div>
        <div class="drone-sub">${escapeHtml(sp.powers)}</div>
      </div>
    `).join('');

    return `
      <div class="sub-section">
        <div class="sub-title">
          <span>Complex Forms (Zero OS!)</span>
          <label>Level:
            <select id="riffFormLevel">
              ${[1,2,3,4,5,6,7,8,9,10,11,12].map((n) => `<option value="${n}" ${n === lvl ? 'selected' : ''}>Lv ${n}</option>`).join('')}
            </select>
          </label>
        </div>
        <label style="font-size:0.78rem;display:block;margin-bottom:8px;">
          <input type="checkbox" id="staticVeilToggle" ${r.staticVeilSustained ? 'checked' : ''} />
          Sustain <strong>Static Veil (Lv 2)</strong> free via Focused Concentration 2
        </label>
        ${formsHtml}
      </div>
      <div class="sub-section">
        <div class="sub-title"><span>Registered Sprites &amp; Diagnostics Buff</span></div>
        ${spritesHtml}
        <div class="preset-row" style="margin-top:6px;">
          <select id="diagTargetSelect">
            <option value="" ${!state.combat.diagnosticsTarget ? 'selected' : ''}>Diagnostics Off</option>
            <option value="maestro" ${state.combat.diagnosticsTarget === 'maestro' ? 'selected' : ''}>Buff Maestro (+Dice/+1 Limit)</option>
            <option value="four" ${state.combat.diagnosticsTarget === 'four' ? 'selected' : ''}>Buff "4" Predator (+Dice/+1 Limit)</option>
            <option value="syntax" ${state.combat.diagnosticsTarget === 'syntax' ? 'selected' : ''}>Buff Syntax Tsurugi (+Dice/+1 Limit)</option>
          </select>
          <input type="number" id="diagHitsInput" min="0" max="12" value="${state.combat.diagnosticsHits || 0}" style="width:74px;" title="Sprite Teamwork Hits" placeholder="Hits" />
        </div>
      </div>
    `;
  }

  function renderFourExtras(r) {
    const baseDv = Number(state.meta.predatorBaseDamage || 10);
    const clip = r.clips[r.activeClip] || r.clips.gel;
    const effDv = `${baseDv + clip.dmgOffset}${clip.dmgType}`;
    const apStr = clip.ap === 0 ? '0' : (clip.ap > 0 ? `+${clip.ap}` : `${clip.ap}`);

    return `
      <div class="sub-section">
        <div class="sub-title">
          <span>Ares Predator V Magazine (${effDv} | AP ${apStr})</span>
          <span class="pill">${clip.cur} / ${clip.max} rds</span>
        </div>
        <div class="preset-row">
          ${Object.values(r.clips).map((c) => `
            <button class="mini-btn ${r.activeClip === c.id ? 'active' : ''}" data-four-clip="${c.id}">
              ${c.id.toUpperCase()} (${c.cur})
            </button>
          `).join('')}
        </div>
        <div class="drone-sub">${escapeHtml(clip.notes)}</div>
        <div class="preset-row" style="margin-top:6px;">
          <button class="primary-btn" data-four-fire="1">Fire SA (-1 rd)</button>
          <button class="mini-btn" data-four-fire="3">SA Burst (-3 rds, -2 Dodge)</button>
          <button class="mini-btn" data-four-reload="1">Reload Clip (15)</button>
        </div>
      </div>
      <div class="sub-section">
        <div class="sub-title">
          <span>Private Character Hook</span>
          <button class="mini-btn" id="toggleFourSecret">${secretUnlocked ? 'Hide Secret' : 'Pilot Eyes Only (Reveal)'}</button>
        </div>
        ${secretUnlocked ? `<div class="drone-card" style="border-color:var(--pink);font-size:0.78rem;">${escapeHtml(r.secretHook)}</div>` : ''}
      </div>
    `;
  }

  function renderSyntaxExtras(r) {
    const cfg = r.deckConfig;
    const os = Number(r.overwatchScore || 0);
    const osPct = Math.min(100, Math.round((os / 40) * 100));
    const osColor = os >= 30 ? 'var(--red)' : os >= 18 ? 'var(--amber)' : 'var(--cyan)';
    const vrInit = `${cfg.dp + 5} + 4D6`;

    return `
      <div class="sub-section">
        <div class="sub-title">
          <span>Renraku Tsurugi ASDF (Free Action Swap)</span>
          <span class="pill">VR Init ${vrInit}</span>
        </div>
        <div class="preset-row">
          <button class="mini-btn ${r.deckPreset === 'stealth' ? 'active' : ''}" data-syntax-preset="stealth">Stealth (3/6/5/5)</button>
          <button class="mini-btn ${r.deckPreset === 'combat' ? 'active' : ''}" data-syntax-preset="combat">Combat (6/3/5/5)</button>
          <button class="mini-btn ${r.deckPreset === 'speed' ? 'active' : ''}" data-syntax-preset="speed">Speed (3/5/6/5)</button>
          <button class="mini-btn ${r.deckPreset === 'firewall' ? 'active' : ''}" data-syntax-preset="firewall">Turtle (3/5/5/6)</button>
        </div>
        <div class="stats-strip">Attack ${cfg.attack} | Sleaze ${cfg.sleaze} | Data Proc ${cfg.dp} | Firewall ${cfg.fw}</div>
        <div class="cm-row" style="margin-top:8px;">
          <div class="cm-label"><span>Tsurugi Matrix Monitor (DR 3)</span><span>${r.matrixDmg} / ${r.matrixMax}</span></div>
          <div class="cm-boxes">${renderTrackBoxes('syntax', 'matrixDmg', 'matrixMax', 'matrix')}</div>
        </div>
      </div>
      <div class="sub-section">
        <div class="sub-title">
          <span>GOD Overwatch Score (Converges at 40!)</span>
          <strong style="color:${osColor}">${os} / 40</strong>
        </div>
        <div class="os-bar-wrap"><div class="os-bar-fill" style="width:${osPct}%;background:${osColor};"></div></div>
        <div class="preset-row">
          <button class="mini-btn" data-os-delta="1">+1 OS</button>
          <button class="mini-btn" data-os-delta="2">+2 OS</button>
          <button class="mini-btn" data-os-delta="3">+3 OS</button>
          <button class="mini-btn" data-os-delta="-1">-1 (Cleaner)</button>
          <button class="danger-btn" data-os-reboot="1">Reboot Deck (OS &rarr; 0)</button>
        </div>
        <input type="text" id="syntaxMarksInput" value="${escapeHtml(r.activeMarks || '')}" placeholder="Track active Marks (e.g. Shinjuku Host: 1 Mark, Cam B2: 2 Marks)" style="width:100%;margin-top:4px;" />
      </div>
    `;
  }

  function renderRunners() {
    if (!state) return;
    const grid = $('#runnersGrid');
    const list = Object.values(state.runners).filter((r) => {
      if (activeFilter === 'all') return true;
      if (activeFilter === r.id) return true;
      return r.pilot === activeFilter;
    });

    grid.innerHTML = list.map((r) => {
      const wound = calcWoundPenalty(r);
      const defensesHtml = r.defenses.map((d) => {
        const dynPool = (r.id === 'syntax' && d.label === 'Matrix Defense') ? (r.deckConfig.fw + 5) : d.pool;
        return `
          <button class="action-btn" data-roll-runner="${r.id}" data-roll-name="${escapeHtml(d.label)}" data-roll-pool="${dynPool}" data-roll-limit="${escapeHtml(d.limit)}" data-roll-type="${escapeHtml(d.action)}" data-roll-notes="${escapeHtml(d.notes)}" data-ignore-wounds="true">
            <div>
              <div class="action-main">${escapeHtml(d.label)}</div>
              <div class="action-meta">${escapeHtml(d.action)} • ${escapeHtml(d.notes)}</div>
            </div>
            <span class="pool-badge">${dynPool}d6</span>
          </button>
        `;
      }).join('');

      const actionsHtml = r.actions.map((a) => {
        let dynPool = a.pool;
        let dynLimit = a.limit;
        if (r.id === 'syntax') {
          if (r.mode !== 'Hot-Sim VR' && a.notes.includes('Hot-Sim 2')) dynPool -= 2;
          if (a.limit === 'Deck Sleaze') dynLimit = `Sleaze ${r.deckConfig.sleaze}`;
          if (a.limit === 'Deck Attack') dynLimit = `Attack ${r.deckConfig.attack}`;
          if (a.limit === 'Deck Data Proc') dynLimit = `DP ${r.deckConfig.dp}`;
        }
        if (r.id === 'maestro' && r.mode !== 'Hot-Sim VR' && a.notes.includes('Hot-Sim 1')) {
          dynPool -= (r.mode === 'Cold-Sim VR' ? 1 : 3);
        }
        const adjPool = Math.max(0, dynPool + wound + (state.combat.diagnosticsTarget === r.id ? Number(state.combat.diagnosticsHits || 0) : 0));
        return `
          <button class="action-btn" data-roll-runner="${r.id}" data-roll-name="${escapeHtml(a.name)}" data-roll-pool="${dynPool}" data-roll-limit="${escapeHtml(dynLimit)}" data-roll-type="${escapeHtml(a.type)}" data-roll-notes="${escapeHtml(a.notes)}">
            <div>
              <div class="action-main">${escapeHtml(a.name)}</div>
              <div class="action-meta">${escapeHtml(a.type)} • Limit: ${escapeHtml(dynLimit)}</div>
            </div>
            <span class="pool-badge">${adjPool}d6</span>
          </button>
        `;
      }).join('');

      let extras = '';
      if (r.id === 'maestro') extras = renderMaestroExtras(r);
      if (r.id === 'riff') extras = renderRiffExtras(r);
      if (r.id === 'four') extras = renderFourExtras(r);
      if (r.id === 'syntax') extras = renderSyntaxExtras(r);

      return `
        <article class="runner-card" style="--accent:${r.accent}">
          <div class="runner-top">
            <div>
              <h2 class="runner-name">${escapeHtml(r.handle)}</h2>
              <div class="runner-arch">${escapeHtml(r.archetype)}</div>
            </div>
            <select class="pilot-select" data-pilot-runner="${r.id}">
              ${['Player 1', 'Player 2', 'Dad', 'Reed'].map((p) => `<option value="${p}" ${r.pilot === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="stats-strip">${escapeHtml(r.quickStats)}</div>

          <div class="sub-section">
            <div class="sub-title">
              <span>Condition &amp; Edge (${r.freeActions} Free Action${r.freeActions > 1 ? 's' : ''}/Pass)</span>
              <span class="wound-pill ${wound < 0 ? 'wound-hurt' : 'wound-ok'}">${wound < 0 ? `Wound ${wound}d` : 'No Wound Mod'}</span>
            </div>
            <div class="cm-row">
              <div class="cm-label"><span>Physical (Overflow ${r.overflowMax})</span><span>${r.physDmg} / ${r.physMax}</span></div>
              <div class="cm-boxes">${renderTrackBoxes(r.id, 'physDmg', 'physMax', 'phys')}</div>
            </div>
            <div class="cm-row">
              <div class="cm-label"><span>Stun</span><span>${r.stunDmg} / ${r.stunMax}</span></div>
              <div class="cm-boxes">${renderTrackBoxes(r.id, 'stunDmg', 'stunMax', 'stun')}</div>
            </div>
            <div class="cm-row">
              <div class="cm-label"><span>Edge Remaining</span><span>${r.edgeCur} / ${r.edgeMax}</span></div>
              <div class="cm-boxes">${renderTrackBoxes(r.id, 'edgeCur', 'edgeMax', 'edge')}</div>
            </div>
          </div>

          ${extras}

          <div class="sub-section">
            <div class="sub-title"><span>Defenses &amp; Soak (Tap for Desk Dice)</span></div>
            <div class="action-list">${defensesHtml}</div>
          </div>

          <div class="sub-section">
            <div class="sub-title"><span>Core Dice Pools (Auto-applies Wounds)</span></div>
            <div class="action-list">${actionsHtml}</div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderCombat() {
    if (!state) return;
    $('#roundNum').textContent = state.combat.round;
    $('#passNum').textContent = state.combat.pass;

    const sorted = [...state.combat.combatants].sort((a, b) => (b.score || 0) - (a.score || 0));
    $('#combatList').innerHTML = sorted.map((c) => {
      const ready = c.score > 0 && !c.acted;
      return `
        <div class="combat-row ${ready ? 'ready' : ''} ${c.acted ? 'done' : ''}">
          <div>
            <strong>${escapeHtml(c.name)}</strong>
            <div style="font-size:0.73rem;color:var(--muted);">${escapeHtml(c.formula || 'NPC')}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <input type="number" value="${c.score}" data-init-score="${c.id}" style="width:68px;font-weight:700;" title="Physical Dice Total" />
            <button class="mini-btn" data-init-mod="${c.id}" data-delta="-5">-5 Dodge</button>
            <button class="mini-btn" data-init-mod="${c.id}" data-delta="-10">-10 Full Def</button>
            <label style="font-size:0.78rem;"><input type="checkbox" data-init-acted="${c.id}" ${c.acted ? 'checked' : ''} /> Acted</label>
            ${c.side === 'npc' ? `<button class="danger-btn" data-remove-npc="${c.id}">✕</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderDossierAndGm() {
    if (!state) return;
    $('#predatorDvSelect').value = String(state.meta.predatorBaseDamage || 10);

    $('#logFeed').innerHTML = [...(state.logs || [])].reverse().map((l) => `
      <div class="log-item"><strong>[${escapeHtml(l.author)}]</strong> ${escapeHtml(l.text)}</div>
    `).join('');

    $('#gmFeed').innerHTML = (state.gmChat || []).length
      ? state.gmChat.map((m) => `<div class="gm-msg ${m.role}"><strong>${m.role === 'gm' ? 'GM' : 'CREW'}:</strong> ${escapeHtml(m.text)}</div>`).join('')
      : '<div class="log-item">No AI GM messages yet. Use this console if GEMINI_API_KEY is configured, or keep running GM chat right in Gemini while two-way Google Sheets sync keeps your phones live!</div>';
  }

  function renderAll() {
    renderRunners();
    renderCombat();
    renderDossierAndGm();
  }

  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === tabBtn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabBtn.dataset.tab));
      return;
    }

    const filterChip = e.target.closest('[data-filter]');
    if (filterChip) {
      activeFilter = filterChip.dataset.filter;
      localStorage.setItem('sr5_pilot_filter', activeFilter);
      document.querySelectorAll('#pilotFilterGroup .chip').forEach((c) => c.classList.toggle('active', c === filterChip));
      renderRunners();
      return;
    }

    const cmBox = e.target.closest('[data-cm-runner]');
    if (cmBox) {
      const r = state.runners[cmBox.dataset.cmRunner];
      const field = cmBox.dataset.cmField;
      const val = Number(cmBox.dataset.cmVal);
      r[field] = r[field] === val ? val - 1 : val;
      renderRunners();
      scheduleSave();
      return;
    }

    const droneCm = e.target.closest('[data-drone-cm]');
    if (droneCm) {
      const d = state.runners.maestro.drones.find((x) => x.id === droneCm.dataset.droneCm);
      const val = Number(droneCm.dataset.val);
      if (d) {
        d.cmDmg = d.cmDmg === val ? val - 1 : val;
        renderRunners();
        scheduleSave();
      }
      return;
    }

    const jumpBtn = e.target.closest('[data-jump-drone]');
    if (jumpBtn) {
      state.runners.maestro.jumpedInDroneId = jumpBtn.dataset.jumpDrone;
      renderRunners();
      scheduleSave();
      return;
    }

    const modeBtn = e.target.closest('[data-runner-mode]');
    if (modeBtn) {
      state.runners[modeBtn.dataset.runnerMode].mode = modeBtn.dataset.mode;
      renderRunners();
      scheduleSave();
      return;
    }

    const threadBtn = e.target.closest('[data-thread-cf]');
    if (threadBtn) {
      const r = state.runners.riff;
      const cf = r.complexForms.find((x) => x.id === threadBtn.dataset.threadCf);
      const lvl = Number(r.selectedFormLevel || 4);
      const fv = Math.max(2, lvl + cf.fvOffset);
      showDiceCallout({
        runner: r,
        name: `Thread ${cf.name} (Level ${lvl})`,
        pool: 13,
        limit: `Level ${lvl}`,
        type: 'Complex Action (Zero OS)',
        notes: `Then resist Fading ${fv}${fv > 6 ? 'P (PHYSICAL!)' : 'S (Stun)'} with 11d6 (RES 6 + WIL 5)`
      });
      return;
    }

    const spriteTaskBtn = e.target.closest('[data-sprite-task]');
    if (spriteTaskBtn) {
      const sp = state.runners.riff.sprites.find((x) => x.id === spriteTaskBtn.dataset.spriteTask);
      if (sp) {
        sp.tasksCur = Math.max(0, Math.min(sp.tasksMax, sp.tasksCur + Number(spriteTaskBtn.dataset.delta)));
        renderRunners();
        scheduleSave();
      }
      return;
    }

    const clipBtn = e.target.closest('[data-four-clip]');
    if (clipBtn) {
      state.runners.four.activeClip = clipBtn.dataset.fourClip;
      renderRunners();
      scheduleSave();
      return;
    }

    const fireBtn = e.target.closest('[data-four-fire]');
    if (fireBtn) {
      const r = state.runners.four;
      const clip = r.clips[r.activeClip];
      const shots = Number(fireBtn.dataset.fourFire);
      clip.cur = Math.max(0, clip.cur - shots);
      const baseDv = Number(state.meta.predatorBaseDamage || 10);
      renderRunners();
      scheduleSave();
      showDiceCallout({
        runner: r,
        name: `Ares Predator V (${clip.name})`,
        pool: 14,
        limit: 'Acc 7',
        type: shots === 3 ? 'Complex (3-Rd SA Burst: Enemy -2d Dodge)' : 'Simple Action (Single Shot)',
        notes: `DV ${baseDv + clip.dmgOffset}${clip.dmgType} | AP ${clip.ap} | ${clip.cur} rds left`
      });
      return;
    }

    if (e.target.closest('[data-four-reload]')) {
      const r = state.runners.four;
      r.clips[r.activeClip].cur = r.clips[r.activeClip].max;
      renderRunners();
      scheduleSave();
      return;
    }

    if (e.target.id === 'toggleFourSecret') {
      secretUnlocked = !secretUnlocked;
      renderRunners();
      return;
    }

    const presetBtn = e.target.closest('[data-syntax-preset]');
    if (presetBtn) {
      const p = presetBtn.dataset.syntaxPreset;
      const map = {
        stealth: { attack: 3, sleaze: 6, dp: 5, fw: 5 },
        combat: { attack: 6, sleaze: 3, dp: 5, fw: 5 },
        speed: { attack: 3, sleaze: 5, dp: 6, fw: 5 },
        firewall: { attack: 3, sleaze: 5, dp: 5, fw: 6 }
      };
      state.runners.syntax.deckPreset = p;
      state.runners.syntax.deckConfig = { ...map[p] };
      renderRunners();
      scheduleSave();
      return;
    }

    const osBtn = e.target.closest('[data-os-delta]');
    if (osBtn) {
      const r = state.runners.syntax;
      r.overwatchScore = Math.max(0, Math.min(40, (r.overwatchScore || 0) + Number(osBtn.dataset.osDelta)));
      renderRunners();
      scheduleSave();
      return;
    }

    if (e.target.closest('[data-os-reboot]')) {
      state.runners.syntax.overwatchScore = 0;
      state.runners.syntax.activeMarks = 'Rebooted — 0 Marks';
      renderRunners();
      scheduleSave();
      return;
    }

    const rollBtn = e.target.closest('[data-roll-runner]');
    if (rollBtn) {
      const r = state.runners[rollBtn.dataset.rollRunner];
      showDiceCallout({
        runner: r,
        name: rollBtn.dataset.rollName,
        pool: Number(rollBtn.dataset.rollPool),
        limit: rollBtn.dataset.rollLimit,
        type: rollBtn.dataset.rollType,
        notes: rollBtn.dataset.rollNotes,
        ignoreWounds: rollBtn.dataset.ignoreWounds === 'true'
      });
      return;
    }

    const initMod = e.target.closest('[data-init-mod]');
    if (initMod) {
      const c = state.combat.combatants.find((x) => x.id === initMod.dataset.initMod);
      if (c) {
        c.score = Math.max(0, (c.score || 0) + Number(initMod.dataset.delta));
        renderCombat();
        scheduleSave();
      }
      return;
    }

    const rmNpc = e.target.closest('[data-remove-npc]');
    if (rmNpc) {
      state.combat.combatants = state.combat.combatants.filter((x) => x.id !== rmNpc.dataset.removeNpc);
      renderCombat();
      scheduleSave();
      return;
    }

    if (e.target.id === 'closeDiceDrawer') {
      $('#diceDrawer').classList.add('hidden');
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-pilot-runner]')) {
      state.runners[e.target.dataset.pilotRunner].pilot = e.target.value;
      renderRunners();
      scheduleSave();
    } else if (e.target.matches('[data-maestro-toolbox]')) {
      state.runners.maestro.toolboxActive = e.target.checked;
      renderRunners();
      scheduleSave();
    } else if (e.target.id === 'riffFormLevel') {
      state.runners.riff.selectedFormLevel = Number(e.target.value);
      renderRunners();
      scheduleSave();
    } else if (e.target.id === 'staticVeilToggle') {
      state.runners.riff.staticVeilSustained = e.target.checked;
      scheduleSave();
    } else if (e.target.id === 'diagTargetSelect') {
      state.combat.diagnosticsTarget = e.target.value;
      renderRunners();
      scheduleSave();
    } else if (e.target.id === 'diagHitsInput') {
      state.combat.diagnosticsHits = Number(e.target.value || 0);
      renderRunners();
      scheduleSave();
    } else if (e.target.id === 'syntaxMarksInput') {
      state.runners.syntax.activeMarks = e.target.value;
      scheduleSave();
    } else if (e.target.matches('[data-init-score]')) {
      const c = state.combat.combatants.find((x) => x.id === e.target.dataset.initScore);
      if (c) {
        c.score = Number(e.target.value || 0);
        renderCombat();
        scheduleSave();
      }
    } else if (e.target.matches('[data-init-acted]')) {
      const c = state.combat.combatants.find((x) => x.id === e.target.dataset.initActed);
      if (c) {
        c.acted = e.target.checked;
        renderCombat();
        scheduleSave();
      }
    } else if (e.target.id === 'predatorDvSelect') {
      state.meta.predatorBaseDamage = Number(e.target.value);
      renderRunners();
      scheduleSave();
    }
  });

  $('#pullDriveBtn').addEventListener('click', async () => {
    const btn = $('#pullDriveBtn');
    btn.disabled = true;
    btn.textContent = 'Syncing...';
    try {
      const res = await fetch('/api/sync-from-drive', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Drive sync failed.');
      } else if (data.state) {
        state = data.state;
        renderAll();
      }
    } catch (_) {
      alert('Network error pulling from Google Drive.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Pull Drive';
    }
  });

  $('#nextPassBtn').addEventListener('click', () => {
    state.combat.combatants.forEach((c) => {
      c.score = Math.max(0, (c.score || 0) - 10);
      c.acted = c.score <= 0;
    });
    const anyoneLeft = state.combat.combatants.some((c) => c.score > 0);
    if (anyoneLeft) {
      state.combat.pass += 1;
    } else {
      state.combat.round += 1;
      state.combat.pass = 1;
      state.combat.combatants.forEach((c) => { c.acted = false; });
    }
    renderCombat();
    scheduleSave();
  });

  $('#newTurnBtn').addEventListener('click', () => {
    state.combat.round += 1;
    state.combat.pass = 1;
    state.combat.combatants.forEach((c) => {
      c.score = 0;
      c.acted = false;
    });
    renderCombat();
    scheduleSave();
  });

  $('#addNpcForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#npcName').value.trim();
    const score = Number($('#npcScore').value || 0);
    if (!name) return;
    state.combat.combatants.push({
      id: 'npc-' + Date.now(),
      name,
      side: 'npc',
      formula: 'Opposition',
      score,
      acted: false
    });
    $('#npcName').value = '';
    $('#npcScore').value = '';
    renderCombat();
    scheduleSave();
  });

  $('#logForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const author = $('#logAuthor').value.trim() || 'CREW';
    const text = $('#logText').value.trim();
    if (!text) return;
    state.logs.push({ id: 'log-' + Date.now(), ts: new Date().toISOString(), author, text });
    $('#logText').value = '';
    renderDossierAndGm();
    scheduleSave();
  });

  $('#resetCampaignBtn').addEventListener('click', async () => {
    if (!confirm('Reset all Condition Monitors, Ammo, Overwatch Score, and Combat Passes to fresh Session Zero defaults?')) return;
    const res = await fetch('/api/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: CLIENT_ID }) });
    if (res.ok) {
      const data = await res.json();
      state = data.state;
      renderAll();
    }
  });

  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sr5-neotokyo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  });

  $('#importInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed && parsed.runners) {
          state = parsed;
          renderAll();
          scheduleSave();
        }
      } catch (err) {
        alert('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  });

  $('#gmForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#gmInput');
    const message = input.value.trim();
    if (!message) return;
    const btn = $('#gmSendBtn');
    btn.disabled = true;
    btn.textContent = 'Transmitting...';
    try {
      const res = await fetch('/api/gm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'GM request failed.');
      } else {
        input.value = '';
        state = data.state;
        renderAll();
      }
    } catch (err) {
      alert('Network error contacting GM endpoint.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send to GM';
    }
  });

  async function boot() {
    document.querySelectorAll('#pilotFilterGroup .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.filter === activeFilter);
    });

    try {
      const [stateRes, healthRes] = await Promise.all([fetch('/api/state'), fetch('/api/health')]);
      const data = await stateRes.json();
      const health = await healthRes.json();
      state = data.state;
      storageMode = health.storageMode || 'json-file';
      $('#gmStatusTag').textContent = health.aiGmEnabled ? 'Gemini Connected' : 'Optional (Set GEMINI_API_KEY)';
      setSyncStatus(true);
    } catch (_) {
      const cached = localStorage.getItem(LOCAL_BACKUP_KEY);
      if (cached) state = JSON.parse(cached);
      setSyncStatus(false);
    }

    if (state) renderAll();

    const es = new EventSource('/api/events');
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'state' && msg.sourceClientId !== CLIENT_ID) {
          state = msg.state;
          localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(state));
          renderAll();
        }
        setSyncStatus(true);
      } catch (_) {}
    };
    es.onerror = () => setSyncStatus(false);
  }

  boot();
})();
