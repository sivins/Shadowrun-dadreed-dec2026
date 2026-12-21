'use strict';

function createInitialState() {
  return {
    meta: {
      campaignName: 'Shadowrun 5E: Neo-Tokyo Shadows',
      activeRun: 'Run 01: "Dead Drop in Shinjuku"',
      location: 'Shinjuku / Tokyo Bay (Kabukicho — The Velvet Static)',
      predatorBaseDamage: 10, // Toggleable between campaign 10P and canonical SR5 8P
      streetCred: 0,
      notoriety: 0,
      publicAwareness: 0,
      updatedAt: new Date().toISOString()
    },
    combat: {
      round: 1,
      pass: 1,
      activeId: null,
      diagnosticsTarget: '', // e.g. 'maestro' or 'four' when Fret's Machine Sprite runs Diagnostics
      diagnosticsHits: 0,
      combatants: [
        { id: 'four', name: 'RealOrk4Life ("4")', side: 'pc', formula: '10 + 3D6', score: 0, acted: false, notes: 'Wired Reflexes 2' },
        { id: 'syntax', name: 'Syntax', side: 'pc', formula: '10 + 4D6 (VR)', score: 0, acted: false, notes: 'Hot-Sim VR / AR 8+1D6' },
        { id: 'riff', name: 'Fret ("Riff")', side: 'pc', formula: '10 + 4D6 (VR)', score: 0, acted: false, notes: 'Native Hot-Sim VR / AR 8+1D6' },
        { id: 'maestro', name: 'Tholdrin ("Maestro")', side: 'pc', formula: '9 + 4D6 (VR)', score: 0, acted: false, notes: 'Control Rig 2 / AR 9+1D6' }
      ]
    },
    runners: {
      maestro: {
        id: 'maestro',
        handle: 'Maestro',
        realName: 'Tholdrin',
        archetype: 'Gnome Rigger — Drone Orchestra Conductor',
        pilot: 'Player 1',
        accent: '#f59e0b',
        mode: 'Hot-Sim VR', // 'Hot-Sim VR' | 'Cold-Sim VR' | 'AR / Meatspace'
        toolboxActive: false,
        jumpedInDroneId: 'melody',
        physMax: 8,
        physDmg: 0,
        overflowMax: 3,
        overflowDmg: 0,
        stunMax: 10,
        stunDmg: 0,
        edgeMax: 3,
        edgeCur: 3,
        nuyen: 1345,
        karma: 0,
        freeActions: 2,
        quickStats: 'BOD 3 | AGI 3 | REA 5 | STR 1 | WIL 4 | LOG 5 | INT 4 | CHA 3 | ESS 2.80',
        defenses: [
          { label: 'Meatspace Dodge', pool: 9, limit: '—', action: 'Interrupt (-5 Init for +REA)', notes: 'REA 5 + INT 4' },
          { label: 'Armor Suit Soak', pool: 11, limit: '—', action: 'Automatic', notes: 'BOD 3 + Actioneer Suit 8 (Noncond 4, Thermal Damp 2)' },
          { label: 'VR Biofeedback Resist', pool: 14, limit: '—', action: 'Automatic', notes: 'WIL 4 + FW 6 + Enc 1 + BioFilter 2 + Shell 1' },
          { label: 'Spell Resistance', pool: 11, limit: '—', action: 'Automatic', notes: 'WIL 4 + LOG 5 (or BOD+WIL) + Arcane Arrester 2 (+4d always on)' }
        ],
        actions: [
          { name: 'Gunnery (Sensor-Lock, Jumped-In)', pool: 15, limit: 'Drone Sensor + 2', type: 'Simple', notes: 'LOG 5 + Gunnery 5 + Spec 2 + CR 2 + Hot-Sim 1' },
          { name: 'Gunnery (Direct Aim w/ Smartlink)', pool: 15, limit: 'Weapon Acc + 2', type: 'Simple', notes: 'AGI 3 + Gunnery 5 + Spec 2 + CR 2 + Smartlink 2 + Hot-Sim 1' },
          { name: 'Drive Rover / Steel Lynx (Jumped-In)', pool: 15, limit: 'Handling + 2 (7)', type: 'Complex / Simple', notes: 'REA 5 + Pilot Ground 5 + Wheeled 2 + CR 2 + Hot-Sim 1' },
          { name: 'Fly Optic-X2 / Roto-Drone (Jumped-In)', pool: 15, limit: 'Handling + 2 (6)', type: 'Complex / Simple', notes: 'REA 5 + Pilot Air 5 + Remote Op 2 + CR 2 + Hot-Sim 1' },
          { name: 'Crawl Kanmushi Bug (Jumped-In)', pool: 11, limit: 'Handling + 2', type: 'Complex / Simple', notes: 'REA 5 + Pilot Walker 3 + CR 2 + Hot-Sim 1' },
          { name: 'Clear Noise / Electronic Warfare', pool: 10, limit: 'Data Proc 5 (6 w/ Toolbox)', type: 'Complex', notes: 'LOG 5 + EW 4 + Hot-Sim 1' },
          { name: 'Drone Stealth / Sensor Perception', pool: 7, limit: 'Handling or Sensor + 2', type: 'Simple', notes: 'INT 4 + Skill 2 + Hot-Sim 1 (Optic-X2 gives -3d to spot)' },
          { name: 'Ares Light Fire 75 (Silenced Backup)', pool: 7, limit: 'Acc 8', type: 'Simple', notes: '6P or Stick-n-Shock | Integral Silencer (-5d to hear)' },
          { name: 'Performance (Lao Khaen)', pool: 9, limit: 'Social 6', type: 'Complex', notes: 'CHA 3 + Perf 2 + Spec 2 + Inspired 1 + Perfect Time 1' }
        ],
        drones: [
          { id: 'rover', name: 'Concert Hall (Rover 2072)', role: 'Armored HQ SUV', bod: 15, armor: 12, sensor: 4, handling: 5, cmMax: 16, cmDmg: 0, ammo: 'Mobile Command Bay', status: 'Parked / Slaved FW 6' },
          { id: 'whispers1', name: 'The Whispers #1 (Kanmushi)', role: 'Micro-Crawler Recon', bod: 0, armor: 0, sensor: 3, handling: 4, cmMax: 6, cmDmg: 0, ammo: 'Unarmed Sensor Bug', status: 'Slaved FW 6' },
          { id: 'whispers2', name: 'The Whispers #2 (Kanmushi)', role: 'Micro-Crawler Recon', bod: 0, armor: 0, sensor: 3, handling: 4, cmMax: 6, cmDmg: 0, ammo: 'Unarmed Sensor Bug', status: 'Slaved FW 6' },
          { id: 'highnote', name: 'The High Note (Optic-X2)', role: 'Stealth Aerial Overwatch', bod: 2, armor: 2, sensor: 4, handling: 4, cmMax: 7, cmDmg: 0, ammo: '-3d Enemy Spot Penalty', status: 'High Orbit / FW 6' },
          { id: 'percussion', name: 'The Percussion (Roto-Drone #1)', role: 'Suppression & GL', bod: 4, armor: 4, sensor: 3, handling: 4, cmMax: 8, cmDmg: 0, ammo: 'Ares Alpha (11P/-2) + Smoke/Flash GL', status: 'Stowed / Ready' },
          { id: 'melody', name: 'The Melody (Roto-Drone #2)', role: 'Covert Overwatch', bod: 4, armor: 4, sensor: 3, handling: 4, cmMax: 8, cmDmg: 0, ammo: 'Suppressed Ingram X (Gel / Reg)', status: 'Active Overwatch' },
          { id: 'bassdrop', name: 'The Bass Drop (Steel Lynx)', role: 'Heavy Wheeled Tank', bod: 6, armor: 12, sensor: 3, handling: 5, cmMax: 9, cmDmg: 0, ammo: 'Stoner-Ares M202 MMG (10P/-3)', status: 'Van Reserve (Loud Only)' }
        ],
        qualities: 'Gearhead (Free boost +20% Spd/+1 Handl), Perfect Time (2 Free Actions), Inspired, Common Sense, Code of Honor (Non-lethal on innocents/guards), Distinctive Style'
      },

      riff: {
        id: 'riff',
        handle: 'Fret ("Riff")',
        realName: 'Fret',
        archetype: 'Human Technomancer — Stealth Ghost & Resonance Specialist',
        pilot: 'Player 2',
        accent: '#d946ef',
        mode: 'Hot-Sim VR',
        staticVeilSustained: true,
        selectedFormLevel: 4,
        physMax: 10,
        physDmg: 0,
        overflowMax: 3,
        overflowDmg: 0,
        stunMax: 11,
        stunDmg: 0,
        edgeMax: 5,
        edgeCur: 5,
        nuyen: 1870,
        karma: 3,
        freeActions: 2,
        quickStats: 'RES 6 | BOD 3 | AGI 3 | REA 3 | STR 2 | WIL 5 | LOG 5 | INT 5 | CHA 2 | ESS 6.00',
        livingPersona: { dr: 6, attack: 2, sleaze: 5, dp: 5, fw: 5 },
        defenses: [
          { label: 'Fading Resistance', pool: 11, limit: '—', action: 'Automatic after Thread/Sprite', notes: 'RES 6 + WIL 5 (FV <= 6 is Stun; FV > 6 is Physical!)' },
          { label: 'Matrix Defense', pool: 10, limit: '—', action: 'Automatic (+5 WIL Full Matrix Def)', notes: 'Firewall 5 + INT 5' },
          { label: 'Meatspace Dodge', pool: 8, limit: '—', action: 'Automatic (+5 WIL Full Def)', notes: 'REA 3 + INT 5' },
          { label: 'Armor Jacket Soak', pool: 15, limit: '—', action: 'Automatic', notes: 'BOD 3 + Armor Jacket 12' }
        ],
        actions: [
          { name: 'Thread Complex Form (Zero OS!)', pool: 13, limit: 'Chosen Form Level', type: 'Complex', notes: 'Software 5 + RES 6 + Spec 2' },
          { name: 'Compile / Register Sprite (Zero OS!)', pool: 11, limit: 'Sprite Level', type: 'Complex', notes: 'Compiling/Registering 5 + RES 6' },
          { name: 'Hacking (Hosts — Hack on the Fly)', pool: 14, limit: 'Sleaze 5', type: 'Complex', notes: 'Hacking 5 + LOG 5 + Hosts 2 + Hot-Sim 2 (12 in AR)' },
          { name: 'Matrix Perception (Computer)', pool: 13, limit: 'Data Proc 5', type: 'Complex / Simple', notes: 'Computer 4 + INT 5 + TM 2 + Hot-Sim 2 (check Data Bombs!)' },
          { name: 'Electronic Warfare (Snoop / Jam / Hide)', pool: 10, limit: 'Sleaze 5 / DP 5', type: 'Complex', notes: 'EW 3 + LOG 5 + Hot-Sim 2' },
          { name: 'Defiance EX Shocker (Taser)', pool: 5, limit: 'Acc 4', type: 'Simple', notes: '9S(e) | AP -5 | Non-lethal electrical stun' },
          { name: 'Sneaking / Palming (Stealth Group)', pool: 5, limit: 'Physical 4', type: 'Complex', notes: 'AGI 3 + Stealth 2 (Disguise uses INT 5 -> 7d)' },
          { name: 'Performance (BC Rich Warlock Guitar)', pool: 8, limit: 'Social 5', type: 'Complex', notes: 'CHA 2 + Perf 2 + Spec 2 + Inspired 1 + Perfect Time 1' }
        ],
        complexForms: [
          { id: 'static_veil', name: 'Static Veil', target: 'Persona', fvOffset: -1, duration: 'Sustained', desc: 'Freezes GOD 15-min OS timer (Free at Lv 2 via Focused Conc 2)' },
          { id: 'resonance_veil', name: 'Resonance Veil', target: 'Device', fvOffset: -1, duration: 'Sustained', desc: 'Loops/spoofs camera, mic, or sensor feeds' },
          { id: 'resonance_channel', name: 'Resonance Channel', target: 'Device', fvOffset: -1, duration: 'Sustained', desc: 'Reduces distance/shielding Noise (boosts Maestro RCC)' },
          { id: 'cleaner', name: 'Cleaner', target: 'Persona', fvOffset: 1, duration: 'Permanent', desc: 'Permanently scrubs Overwatch Score (1 OS per net hit)' },
          { id: 'editor', name: 'Editor', target: 'File', fvOffset: 2, duration: 'Permanent', desc: 'Edits/copies protected files without Marks (still disarm Data Bombs first!)' },
          { id: 'puppeteer', name: 'Puppeteer', target: 'Device', fvOffset: 4, duration: 'Immediate', desc: 'Forces maglock/gun/turret action w/o Marks (Warning: Physical Fading at Lv 3+!)' }
        ],
        sprites: [
          { id: 'machine6', name: 'Machine Sprite (Level 6)', level: 6, tasksMax: 3, tasksCur: 3, powers: 'Diagnostics (+dice & +1 Limit to ally gear) | Gremlins (12d sabotage)' },
          { id: 'crack6', name: 'Crack Sprite (Level 6)', level: 6, tasksMax: 3, tasksCur: 3, powers: 'Suppression (delays Host IC deployment when alarm trips)' }
        ],
        qualities: 'Focused Concentration 2 (Sustain Lv 2 free), Analytical Mind (+2d LOG clues), Perfect Time (2 Free Actions), Inspired, Code of Honor, Distinctive Style'
      },

      four: {
        id: 'four',
        handle: 'RealOrk4Life ("4")',
        realName: 'Classified',
        archetype: 'Human Ork-Poser Street Samurai — Point Man & Muscle',
        pilot: 'Player 1',
        accent: '#ec4899',
        mode: 'Meatspace (Wired Reflexes 2)',
        physMax: 11,
        physDmg: 0,
        overflowMax: 5,
        overflowDmg: 0,
        stunMax: 10,
        stunDmg: 0,
        edgeMax: 5,
        edgeCur: 5,
        nuyen: 57875,
        karma: 30,
        freeActions: 1,
        quickStats: 'BOD 5 | AGI 7 | REA 7 | STR 4 | WIL 4 | LOG 3 | INT 3 | CHA 2 | ESS 2.50',
        activeClip: 'gel',
        clips: {
          gel: { id: 'gel', name: 'Gel Rounds (Non-Lethal)', cur: 15, max: 15, dmgOffset: 0, dmgType: 'S', ap: 0, notes: 'Stun knockdown if Net Hits > Phys Limit (AP 0 on Predator)' },
          sns: { id: 'sns', name: 'Stick-n-Shock (Non-Lethal)', cur: 15, max: 15, dmgOffset: -2, dmgType: 'S(e)', ap: -5, notes: 'Electrical Stun; -1d/-1 Init; fries drones & chrome' },
          reg: { id: 'reg', name: 'Regular Ammo (Lethal)', cur: 15, max: 15, dmgOffset: 0, dmgType: 'P', ap: -1, notes: 'Standard lethal rounds — check with Maestro first!' },
          apds: { id: 'apds', name: 'APDS (Heavy Lethal)', cur: 15, max: 15, dmgOffset: 0, dmgType: 'P', ap: -5, notes: 'Strips 5 Armor off HTR/drones (Forbidden 12F)' }
        },
        defenses: [
          { label: 'Dodge (Ranged / Melee)', pool: 10, limit: '—', action: 'Automatic', notes: 'REA 7 + INT 3' },
          { label: 'Full Defense Dodge', pool: 14, limit: '—', action: 'Interrupt (-10 Init whole turn)', notes: 'REA 7 + INT 3 + WIL 4' },
          { label: 'Armor Jacket Soak', pool: 17, limit: '—', action: 'Automatic', notes: 'BOD 5 + Neon/Pink Armor Jacket 12' }
        ],
        actions: [
          { name: 'Ares Predator V (Silenced, SA)', pool: 14, limit: 'Acc 7 (Smartlink)', type: 'Simple (1 rd) / Complex (3-rd SA Burst)', notes: 'AGI 7 + Pistols 5 + Smartlink 2 (-2 enemy Dodge on 3-rd burst)' },
          { name: 'Katana (Concealed Quick-Draw)', pool: 12, limit: 'Physical 7', type: 'Complex', notes: '7P | AP -1 | Reach 1 (-1 enemy defense vs Reach 0)' },
          { name: 'Unarmed Strike (Non-Lethal)', pool: 7, limit: 'Physical 7', type: 'Complex', notes: '4S | AP 0 | Defaulting AGI 7 - 1 (or invest spare skill pts)' },
          { name: 'Sneaking (Urban Shadow)', pool: 11, limit: 'Physical 7', type: 'Complex', notes: 'AGI 7 + Sneaking 4' },
          { name: 'Perception (Visual / Audio)', pool: 6, limit: 'Mental 5', type: 'Simple (Observe in Detail)', notes: 'INT 3 + Perception 3' },
          { name: 'Intimidation / Etiquette', pool: 4, limit: 'Social 4', type: 'Complex', notes: 'CHA 2 + Skill 2' }
        ],
        secretHook: 'PILOT EYES ONLY: Privileged corp kid on the run after stealing a massive sum from his family firm, Kuroda Tactical Solutions (KTS). Active KTS audit/recovery teams are hunting him, and KTS guards may appear on site rotations. Keep hidden from the crew unless uncovered organically!',
        qualities: 'Wired Reflexes 2, Muscle Toner 1, Smartlink, Datajack, Rating 4 SIN + Licenses, Distinctive Style (Pink mohawk & ork-poser tusks)'
      },

      syntax: {
        id: 'syntax',
        handle: 'Syntax',
        realName: 'Syntax',
        archetype: 'Elf Hybrid Decker — Console Cowboy & Backup Face',
        pilot: 'Player 2',
        accent: '#06b6d4',
        mode: 'Hot-Sim VR', // 'Hot-Sim VR' | 'AR / Meatspace'
        physMax: 10,
        physDmg: 0,
        overflowMax: 3,
        overflowDmg: 0,
        stunMax: 10,
        stunDmg: 0,
        matrixMax: 10,
        matrixDmg: 0,
        edgeMax: 3,
        edgeCur: 3,
        nuyen: 146975,
        karma: 8,
        freeActions: 1,
        overwatchScore: 0,
        activeMarks: 'None yet',
        deckPreset: 'stealth',
        deckConfig: { attack: 3, sleaze: 6, dp: 5, fw: 5 }, // Array: 6, 5, 5, 3
        quickStats: 'BOD 3 | AGI 4 | REA 3 | STR 2 | WIL 4 | LOG 7 | INT 5 | CHA 5 | ESS 5.50',
        defenses: [
          { label: 'Matrix Defense', pool: 10, limit: '—', action: 'Automatic (+4 WIL Full Matrix Def)', notes: 'Dynamic: Deck Firewall + INT 5 (10 at FW 5, 11 at FW 6)' },
          { label: 'Meatspace Dodge', pool: 8, limit: '—', action: 'Automatic (+4 WIL Full Def)', notes: 'REA 3 + INT 5' },
          { label: 'Armor Jacket Soak', pool: 15, limit: '—', action: 'Automatic', notes: 'BOD 3 + Armor Jacket 12' }
        ],
        actions: [
          { name: 'Hack on the Fly (Hosts — Codeslinger)', pool: 18, limit: 'Deck Sleaze', type: 'Complex', notes: 'Hacking 5 + LOG 7 + Hosts 2 + Codeslinger 2 + Hot-Sim 2 (16 in AR)' },
          { name: 'Data Spike / Brute Force (Cybercombat)', pool: 13, limit: 'Deck Attack', type: 'Complex', notes: 'Cybercombat 4 + LOG 7 + Hot-Sim 2 (DV = Attack + Net Hits + 2/Mark)' },
          { name: 'Electronic Warfare (Control / Snoop / Jam)', pool: 13, limit: 'Deck Sleaze or DP', type: 'Complex', notes: 'EW 4 + LOG 7 + Hot-Sim 2' },
          { name: 'Matrix Perception (Computer)', pool: 13, limit: 'Deck Data Proc', type: 'Complex / Simple', notes: 'Computer 4 + LOG 7 (or INT 5 -> 11d) + Hot-Sim 2' },
          { name: 'Disarm Data Bomb (Software)', pool: 12, limit: 'Deck Data Proc', type: 'Complex', notes: 'Software 3 + LOG 7 + Hot-Sim 2' },
          { name: 'Con (Fast-Talk Face)', pool: 8, limit: 'Social 7', type: 'Complex', notes: 'CHA 5 + Con 3' },
          { name: 'Etiquette / Meatspace Perception', pool: 7, limit: 'Social 7 / Mental 8', type: 'Complex / Simple', notes: 'CHA 5 + Etiq 2 (7d) | INT 5 + Perc 2 (7d)' },
          { name: 'Sneaking (Stealth Group 2)', pool: 6, limit: 'Physical 4', type: 'Complex', notes: 'AGI 4 + Stealth 2' },
          { name: 'Ares Predator V (Silenced Backup)', pool: 5, limit: 'Acc 5', type: 'Simple', notes: 'Emergency backup only — prefer Data Spiking enemy smartguns!' }
        ],
        qualities: 'Codeslinger (+2d Hack on the Fly), Low-Light Vision, Cerebral Booster 2 (LOG 7), Datajack, Overconfident, Distinctive Style'
      }
    },
    logs: [
      {
        id: 'welcome-1',
        ts: new Date().toISOString(),
        author: 'SYSTEM',
        text: 'Session Zero & Run 01 ("Dead Drop in Shinjuku") initialized. Assign pilots on each runner card, verify physical d6 pools, and meet your courier at The Velvet Static in Kabukicho.'
      }
    ],
    gmChat: []
  };
}

module.exports = { createInitialState };
