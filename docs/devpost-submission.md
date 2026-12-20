# Devpost submission checklist — Sky Reflex

Hackathon: Cloud9 × JetBrains · Category 3 (Event Mini-Game)
Deadline: 2027-01-13 03:00 Beijing time (2027-01-12 11:00 PT)
Devpost account: fengpang405 (already registered)

## Ready now (in this folder)

- [x] Playable game: `index.html` + `style.css` + `game.js` (no dependencies)
- [x] `README.md` (English, features + JetBrains tool usage section)
- [x] `LICENSE` (MIT)
- [x] Local verification: JS syntax checked, served locally and smoke-tested

## Still needed before submitting

1. **Public GitHub repository**
   - Blocked until the user finishes GitHub App repository selection
     (connector write calls return 403).
   - Once unblocked: create a public repo (e.g. `sky-reflex`), push this
     folder, and put the repo URL in the Devpost submission.
   - Before pushing, add a real screenshot at `docs/screenshot.png`
     (referenced by README) — capture the arena mid-game.

2. **Live demo link**
   - Easiest: enable GitHub Pages on the public repo (Settings → Pages →
     deploy from `main` branch root). The game is static, so Pages works as-is.
   - Paste the Pages URL as the Devpost "Try it out" link.

3. **JetBrains tool usage evidence**
   - Open the project in WebStorm (or PyCharm) and screenshot it with
     `game.js` visible; attach to the Devpost gallery and/or repo README.
   - Adjust the README "Built with JetBrains tools" paragraph to match what
     was actually used.

4. **Demo video (≤ 3 minutes, YouTube)**
   - Script outline:
     - 0:00–0:20 — Problem: event queues are dead time; booths need a
       one-minute game anyone gets instantly.
     - 0:20–1:40 — Live gameplay: start, combo building, golden target,
       bomb mistake, final 10 seconds at full pace.
     - 1:40–2:20 — Leaderboard + name entry; show it on a phone/touch size.
     - 2:20–3:00 — Tech + JetBrains tools used; closing line.
   - Upload to YouTube (unlisted is fine if rules allow) and paste the link
     into Devpost.

5. **Devpost project page fields**
   - Title: Sky Reflex
   - Tagline: "60 seconds. How fast are you? A reaction mini-game built for
     event queues."
   - Category: 3 — Event Mini-Game
   - Built with: HTML5, CSS3, JavaScript, Web Audio API, JetBrains WebStorm
   - Story sections can be adapted from README.md (idea / how to play /
     design notes).

## Notes

- Prize pool $25,000 total; category prize $6,000. Low odds (thousands of
  registrants) — treat as a portfolio piece first.
- All artwork is original CSS; no VALORANT/LoL or other copyrighted assets.
