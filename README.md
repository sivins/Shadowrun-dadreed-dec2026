# Shadowrun 5E: Neo-Tokyo Battle Tracker & Campaign Hub (`Shadowrun-dadreed-dec2026`)

Real-time multi-phone **Shadowrun 5th Edition** battle tracker, interactive character cheat sheets, physical-dice Initiative pass engine, and optional AI Gamemaster console built for **Neo-Tokyo** (*Session Zero* & *Run 01: "Dead Drop in Shinjuku"*).

## Included Runners & Features

- **Tholdrin ("Maestro") — Gnome Rigger:** Condition Monitors (`8 Phys / 10 Stun`), Hot-Sim/Cold-Sim/AR toggle, Toolbox toggle, Jumped-In drone selector, and individual damage tracks for all 7 units in the Drone Orchestra (*Concert Hall*, 2x *The Whispers*, *The High Note*, *The Percussion*, *The Melody*, *The Bass Drop*).
- **Fret ("Riff") — Human Technomancer:** Living Persona (`DR 6 | A 2 | S 5 | DP 5 | FW 5`), *Focused Concentration 2* sustained toggle, interactive **Complex Form Fading Calculator** (flags Stun vs. Physical Fading automatically when `FV > 6`), and Registered Machine/Crack Sprite task trackers + live *Diagnostics* buff broadcast.
- **RealOrk4Life ("4") — Human Ork-Poser Street Samurai:** 4-clip Ares Predator V magazine tracker (`Gel AP 0`, `Stick-n-Shock AP -5`, `Regular AP -1`, `APDS AP -5`), 1-tap SA/Burst ammo deduction, toggleable `10P` cheat-sheet vs. `8P` canonical SR5 base damage, and spoiler-shielded KTS character hook drawer.
- **Syntax — Elf Hybrid Decker:** 1-tap Free Action **Renraku Tsurugi ASDF Reconfigurator** (`6/5/5/3` presets dynamically update Matrix Limits, Matrix Defense, and Hot-Sim VR Initiative), Tsurugi Matrix Monitor (`10 boxes`), and `0–40` GOD Overwatch Score gauge + 1-tap Deck Reboot.
- **Physical Desk Dice Protocol:** Never auto-rolls player dice. Tapping any skill or defense pops up a sticky callout showing Action Economy type, Wound-adjusted Dice Pool, active Limit, and exact Glitch `1s` threshold.
- **Live Multi-Phone Sync:** Server-Sent Events (`/api/events`) keep phones and desktop browsers synchronized over HTTPS, backed by PostgreSQL (when `DATABASE_URL` is present on Heroku) or local JSON persistence + 1-click JSON Backup/Restore.

---

## 1. Run Locally (Windows 11 PowerShell)

```powershell
npm install
npm start
```

Open `http://localhost:3000` (or your PC's LAN IP on your phones).

---

## 2. Initialize & Push to GitHub

From inside this unzipped project directory in PowerShell:

```powershell
git init
git branch -M main
git add .
git commit -m "Initial commit: Shadowrun 5E Neo-Tokyo battle tracker & Heroku app"
git remote add origin https://github.com/sivins/Shadowrun-dadreed-dec2026.git
git push -u origin main
```

*(Or run `./init-and-push.ps1` directly in PowerShell.)*

---

## 3. Deploy to Heroku

```powershell
heroku login
heroku create shadowrun-dadreed-2026
git push heroku main
heroku ps:scale web=1
heroku open
```

### Optional Heroku Add-Ons & Config Vars

- **Persistent Heroku Postgres (survives dyno restarts/redeploys automatically):**
  ```powershell
  heroku addons:create heroku-postgresql:essential-0
  ```
- **Optional AI Gamemaster Console Tab:**
  ```powershell
  heroku config:set GEMINI_API_KEY=your_gemini_api_key_here
  ```
- **Optional Table Write PIN:**
  ```powershell
  heroku config:set CAMPAIGN_PIN=2075
  ```
