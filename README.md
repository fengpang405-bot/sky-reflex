# Sky Reflex

**A 60-second reaction mini-game for event booths, queues, and big screens.**

Built for the **Cloud9 × JetBrains Hackathon — Category 3: Event Mini-Game**.

▶️ **Play it now:** https://fengpang405-bot.github.io/sky-reflex/

![Sky Reflex gameplay](docs/screenshot.svg)

## The idea

At a live event, the hardest thing to design for is the queue. Sky Reflex is a
one-minute game anyone can understand in three seconds: targets burst into the
sky, you tap them before they fade, and when the clock runs out the next person
steps up. No accounts, no downloads, no manual — just reflexes, combo flames,
and a leaderboard worth arguing about.

## How to play

1. Pick a difficulty — **🌤 Chill**, **⚡ Classic**, or **🚀 Turbo** (faster,
   smaller targets, 1.5× points) — or toggle **📅 Daily Challenge** for a
   seeded target sequence that is identical for every player that day, so
   scores can be compared fairly.
2. Press **Start game** (or hit `Space`). A 3-2-1 countdown begins the round.
3. **Tap targets** before they disappear:

   | Target | Effect |
   |---|---|
   | 🔵 Orb | 10 pts — your bread and butter |
   | ⭐ Golden star | 50 pts — rare, small, gone fast |
   | 🌈 Rainbow orb | 100 pts — rarest of all |
   | ⏱ Clock | +3 seconds and 15 pts |
   | ❄ Frost orb | Slow-mo: time crawls for 3 seconds |
   | 💣 Bomb | −30 pts and your combo resets. Don't touch it. |

4. **Chain hits** to build your combo flame: every 5 chained hits raises the
   multiplier (max ×5). At ×5 you trigger **FEVER** — double points for
   5 seconds — and long chains can re-trigger it. Missing a target or hitting
   a bomb breaks the chain. **Bullseye** hits (dead-center) pay a bonus.
5. The sky itself is the difficulty curve: **dawn → noon → dusk → night**,
   each phase spawning faster with shorter-lived targets.
6. When time is up you get a rank (🐣 Rookie Pilot → 👑 Legendary Reflexes),
   a stat breakdown, and a spot on the **leaderboard** (local, top 10, tagged
   by difficulty). Eight **achievements** persist between sessions.

Mouse and multi-touch both work, so it runs equally well on a booth
touchscreen, a laptop, or a phone. `Space` starts/pauses, switching tabs
auto-pauses, and sound can be toggled any time.

> **Attract mode:** append `?demo=1` to the URL to jump straight into a lively
> mid-game scene — handy for booth displays and screenshots.

## Run it

No build step, no dependencies. Open `index.html` directly, or serve the
folder with any static server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tech stack

- **HTML5 / CSS3 / vanilla JavaScript** — zero dependencies, loads instantly,
  works offline after first load.
- **Canvas particle engine** for bursts, shockwave rings, and confetti,
  with cached arena geometry and idle-frame skipping for steady 60 fps.
- **Web Audio API** — every sound is synthesized in code (pentatonic hit
  ladder that climbs with your combo, fever riser, bomb thump); no audio files.
- **Seeded RNG (mulberry32)** powers the Daily Challenge sequence.
- **localStorage** for leaderboard, per-difficulty best scores, and achievements.
- **Accessibility & mobile polish:** `prefers-reduced-motion` support,
  focus-visible outlines, screen-reader-friendly status announcements,
  expanded touch targets, haptic feedback on bombs/FEVER, safe-area insets,
  and `dvh` sizing so the arena fits phone screens.
- Original CSS-drawn artwork — no third-party game assets, logos, or
  copyrighted material.

## Built with JetBrains tools

This project was developed in **JetBrains WebStorm**, used throughout the build:

- **Code completion & inspections** while writing `game.js` — WebStorm's
  JavaScript inspections caught unused variables and implicit globals.
- **Built-in HTTP server + live edit** to preview the arena layout and target
  animations in the browser while tuning spawn timing and difficulty curves.
- **Integrated terminal & Git tooling** for running the local server, checking
  game logic with Node (`node --check`), and managing commits.
- **Refactoring tools** (rename, extract function) when splitting the game loop
  into spawn / hit / expire / finish phases.

> Submission note: attach screenshots of the project open in WebStorm/PyCharm
> before submitting, as the hackathon rules ask for evidence of JetBrains tool
> usage. See `docs/devpost-submission.md`.

## Project structure

```
sky-reflex/
├── index.html   # Page structure: HUD, arena, mode picker, leaderboard, modal
├── style.css    # Living-sky theme, target animations, responsive layout
├── game.js      # Game loop, spawning, combos, FEVER, achievements, daily seed
├── docs/
│   ├── screenshot.png          # Gameplay screenshot
│   ├── screenshot.svg          # Vector version rendered in this README
│   └── devpost-submission.md   # Submission checklist & video script
├── LICENSE      # MIT
└── README.md
```

## Design notes

- **One minute, one player** matches booth throughput: ~50 players per hour
  per screen, each with a complete arc (countdown → escalation → reveal).
- **The sky is the tutorial:** phase banners (DAWN / NOON / DUSK / NIGHT)
  telegraph the speed-up without a single line of instructions.
- **Combo multiplier over raw speed** rewards consistency, so a careful
  player can beat a frantic tapper — and bombs make the fastest tap the
  wrong one.
- **Daily Challenge** turns a booth game into a fair, shareable contest:
  everyone faces the exact same sequence on the same day.

## License

MIT — see [LICENSE](LICENSE).
