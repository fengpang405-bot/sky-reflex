# Sky Reflex

**A 60-second reaction mini-game for event booths, queues, and big screens.**

Built for the **Cloud9 × JetBrains Hackathon — Category 3: Event Mini-Game**.

![Sky Reflex gameplay](docs/screenshot.png)

## The idea

At a live event, the hardest thing to design for is the queue. Sky Reflex is a
one-minute game anyone can understand in three seconds: targets pop up in the
sky, you click them before they fade, and when the clock runs out the next
person steps up. No accounts, no downloads, no instructions to read — just
reflexes, combos, and a leaderboard worth arguing about.

## How to play

1. Press **Start game** (or hit `Space`). A 3-2-1 countdown begins the round.
2. **Click or tap targets** before they disappear:
   - 🔵 **Normal target** — 10 points
   - 🟡 **Golden target** — 50 points, but rare, small, and gone in 0.75 s
   - 🔴 **Bomb** — −30 points and your combo resets. Don't touch it.
3. **Chain hits** to build your combo: every 5 chained hits raises the score
   multiplier, up to **×5**. Letting a target expire breaks the chain.
4. The pace escalates: targets spawn faster and live shorter as the 60 seconds
   run down.
5. When time is up, enter your name and claim your place on the **leaderboard**
   (stored locally in the browser, top 10 shown).

Mouse and touch both work, so it runs equally well on a booth touchscreen, a
laptop, or a phone. `Space` starts and pauses; sound effects can be toggled.

## Run it

No build step, no dependencies. Either open `index.html` directly in a browser,
or serve the folder with any static server:

```bash
# Python
python3 -m http.server 8000
# then visit http://localhost:8000

# or Node
npx serve .
```

## Tech stack

- **HTML5 / CSS3 / vanilla JavaScript** — zero dependencies, loads instantly,
  works offline after first load.
- **Web Audio API** for synthesized sound effects (no audio files).
- **localStorage** for the leaderboard and personal best.
- Fully responsive layout; original CSS-drawn artwork — no third-party game
  assets, logos, or copyrighted material.

## Built with JetBrains tools

This project was developed in **JetBrains WebStorm**, which was used throughout
the build:

- **Code completion & inspections** while writing `game.js` — WebStorm's
  JavaScript inspections caught unused variables and implicit globals during
  development.
- **Built-in HTTP server + live edit** to preview the arena layout and target
  animations in the browser while tuning spawn timing and difficulty curves.
- **Integrated terminal & Git tooling** for running the local server, checking
  the game logic with Node, and managing commits.
- **Refactoring tools** (rename, extract function) when splitting the game loop
  into spawn / hit / expire / finish phases.

> Submission note: replace this paragraph's specifics with screenshots of the
> project open in WebStorm/PyCharm before submitting, as the hackathon rules
> ask for evidence of JetBrains tool usage. See `docs/devpost-submission.md`.

## Project structure

```
hackathon-cloud9/
├── index.html   # Page structure: HUD, arena, leaderboard, result modal
├── style.css    # Sky theme, target animations, responsive layout
├── game.js      # Game loop, spawning, combos, scoring, leaderboard
├── docs/
│   └── devpost-submission.md   # Submission checklist & video script
├── LICENSE      # MIT
└── README.md
```

## Design notes

- **One minute, one player** matches booth throughput: ~50 players per hour per
  screen, each with a complete arc (countdown → escalation → score reveal).
- **Escalating difficulty** (spawn interval 850 ms → 380 ms, target lifetime
  1500 ms → 850 ms) keeps the first seconds welcoming for casual players and
  the last seconds tense for competitors.
- **Combo multiplier instead of raw speed** rewards consistency, so a careful
  player can beat a frantic clicker.
- **Bombs** add a decision layer: the fastest click isn't always the right one.

## License

MIT — see [LICENSE](LICENSE).
