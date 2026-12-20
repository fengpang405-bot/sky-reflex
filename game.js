"use strict";
/*
 * Sky Reflex — 60-second reaction mini-game.
 * Built for the Cloud9 x JetBrains Hackathon, Category 3 (Event Mini-Game).
 * Developed with JetBrains WebStorm (see README.md).
 */

const ROUND_SECONDS = 60;
const MAX_TARGETS = 5;
const SCORE_KEY = "sky-reflex-scores-v1";
const BEST_KEY = "sky-reflex-best-v1";

const arena = document.getElementById("arena");
const overlay = document.getElementById("overlay");
const countdownEl = document.getElementById("countdown");
const flashEl = document.getElementById("flash");
const timeEl = document.getElementById("time");
const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");
const bestEl = document.getElementById("best");
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("start-btn");
const soundBtn = document.getElementById("sound-btn");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const leaderboardEl = document.getElementById("leaderboard");
const leaderboardEmpty = document.getElementById("leaderboard-empty");
const resultModal = document.getElementById("result-modal");
const finalScoreEl = document.getElementById("final-score");
const resultStatsEl = document.getElementById("result-stats");
const playerNameInput = document.getElementById("player-name");

const state = {
  phase: "idle", // idle | countdown | playing | paused | finished
  score: 0,
  combo: 0,
  bestCombo: 0,
  hits: 0,
  misses: 0,
  bombsHit: 0,
  goldHits: 0,
  spawned: 0,
  timeLeft: ROUND_SECONDS,
  targets: new Map(), // id -> {el, kind, expiresAt, timer}
  nextId: 1,
  spawnTimer: null,
  rafId: null,
  lastTick: 0,
  soundOn: true,
  audioCtx: null,
};

bestEl.textContent = String(loadBest());
renderLeaderboard();

/* ---------- helpers ---------- */

function multiplier() {
  return Math.min(5, 1 + Math.floor(state.combo / 5));
}

function progress() {
  return 1 - state.timeLeft / ROUND_SECONDS; // 0 -> 1
}

/** Spawn interval shrinks from ~850ms to ~380ms across the round. */
function spawnInterval() {
  return 850 - 470 * progress();
}

/** Target lifetime shrinks from ~1500ms to ~850ms across the round. */
function targetLifetime(kind) {
  if (kind === "gold") return 750;
  if (kind === "bomb") return 1300;
  return 1500 - 650 * progress();
}

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

function loadScores() {
  try {
    const raw = JSON.parse(localStorage.getItem(SCORE_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

function saveScores(scores) {
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(scores.slice(0, 10))); } catch { /* private mode */ }
}

function renderLeaderboard() {
  const scores = loadScores();
  leaderboardEl.innerHTML = "";
  leaderboardEmpty.style.display = scores.length ? "none" : "block";
  for (const entry of scores) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = entry.name;
    const score = document.createElement("span");
    score.className = "lb-score";
    score.textContent = `${entry.score} pts`;
    li.append(name, score);
    leaderboardEl.appendChild(li);
  }
}

function beep(freq, durationMs, type = "sine", gain = 0.08) {
  if (!state.soundOn) return;
  try {
    state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = state.audioCtx;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch { /* audio unavailable */ }
}

function updateHud() {
  timeEl.textContent = Math.max(0, state.timeLeft).toFixed(1);
  timeEl.classList.toggle("low", state.timeLeft <= 10 && state.phase === "playing");
  scoreEl.textContent = String(state.score);
  comboEl.textContent = `×${multiplier()}`;
  comboEl.classList.toggle("hot", multiplier() >= 3);
}

/* ---------- game flow ---------- */

function resetRound() {
  clearTargets();
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.hits = 0;
  state.misses = 0;
  state.bombsHit = 0;
  state.goldHits = 0;
  state.spawned = 0;
  state.timeLeft = ROUND_SECONDS;
  updateHud();
}

function startCountdown() {
  resetRound();
  overlay.style.display = "none";
  resultModal.hidden = true;
  state.phase = "countdown";
  pauseBtn.disabled = true;
  restartBtn.disabled = false;
  statusEl.textContent = "Get ready…";
  let n = 3;
  countdownEl.hidden = false;
  countdownEl.textContent = String(n);
  beep(440, 140);
  const iv = setInterval(() => {
    n -= 1;
    if (n > 0) {
      countdownEl.textContent = String(n);
      beep(440, 140);
    } else {
      clearInterval(iv);
      countdownEl.textContent = "GO!";
      beep(880, 220);
      setTimeout(() => { countdownEl.hidden = true; }, 450);
      beginPlay();
    }
  }, 700);
}

function beginPlay() {
  state.phase = "playing";
  pauseBtn.disabled = false;
  pauseBtn.textContent = "Pause";
  statusEl.textContent = "Click the targets — dodge the bombs!";
  state.lastTick = performance.now();
  cancelAnimationFrame(state.rafId);
  state.rafId = requestAnimationFrame(tick);
  scheduleSpawn(120);
}

function tick(now) {
  if (state.phase !== "playing") return;
  const dt = (now - state.lastTick) / 1000;
  state.lastTick = now;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    updateHud();
    finishRound();
    return;
  }
  updateHud();
  state.rafId = requestAnimationFrame(tick);
}

function scheduleSpawn(delay) {
  clearTimeout(state.spawnTimer);
  state.spawnTimer = setTimeout(() => {
    if (state.phase !== "playing") return;
    if (state.targets.size < MAX_TARGETS) spawnTarget();
    scheduleSpawn(spawnInterval() * (0.75 + Math.random() * 0.5));
  }, delay);
}

function spawnTarget() {
  const roll = Math.random();
  const kind = roll < 0.08 ? "gold" : roll < 0.20 ? "bomb" : "normal";
  const size = kind === "gold" ? 54 : kind === "bomb" ? 72 : 84 - 22 * progress();
  const rect = arena.getBoundingClientRect();
  const margin = size / 2 + 8;
  const x = margin + Math.random() * Math.max(10, rect.width - margin * 2);
  const y = margin + Math.random() * Math.max(10, rect.height - margin * 2);

  const el = document.createElement("div");
  el.className = `target target-${kind}`;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", kind === "bomb" ? "Bomb — do not click" : "Target");

  const id = state.nextId++;
  const life = targetLifetime(kind);
  const timer = setTimeout(() => expireTarget(id), life);
  state.targets.set(id, { el, kind, timer, x, y });
  state.spawned += 1;

  el.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    hitTarget(id);
  });
  arena.appendChild(el);
}

function removeTarget(id, cssClass) {
  const target = state.targets.get(id);
  if (!target) return null;
  clearTimeout(target.timer);
  state.targets.delete(id);
  target.el.classList.add(cssClass);
  setTimeout(() => target.el.remove(), 220);
  return target;
}

function floatText(x, y, text, cssClass = "") {
  const el = document.createElement("div");
  el.className = `float-score ${cssClass}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  arena.appendChild(el);
  setTimeout(() => el.remove(), 820);
}

function hitTarget(id) {
  if (state.phase !== "playing") return;
  const target = state.targets.get(id);
  if (!target) return;
  const { kind, x, y } = target;
  removeTarget(id, "leaving");

  if (kind === "bomb") {
    state.score = Math.max(0, state.score - 30);
    state.combo = 0;
    state.bombsHit += 1;
    floatText(x, y, "−30", "negative");
    flashEl.hidden = false;
    setTimeout(() => { flashEl.hidden = true; }, 160);
    beep(140, 260, "sawtooth", 0.1);
  } else {
    const base = kind === "gold" ? 50 : 10;
    const gained = base * multiplier();
    state.score += gained;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.hits += 1;
    if (kind === "gold") state.goldHits += 1;
    floatText(x, y, `+${gained}`, kind === "gold" ? "golden" : "");
    beep(kind === "gold" ? 1320 : 660 + multiplier() * 90, 120);
  }
  updateHud();
}

function expireTarget(id) {
  const target = state.targets.get(id);
  if (!target) return;
  const { kind } = target;
  removeTarget(id, "expired");
  if (state.phase === "playing" && kind !== "bomb") {
    state.misses += 1;
    if (state.combo > 0) statusEl.textContent = "Missed — combo reset!";
    state.combo = 0;
    updateHud();
  }
}

function clearTargets() {
  for (const target of state.targets.values()) {
    clearTimeout(target.timer);
    target.el.remove();
  }
  state.targets.clear();
  clearTimeout(state.spawnTimer);
}

function pauseGame() {
  if (state.phase === "playing") {
    state.phase = "paused";
    clearTimeout(state.spawnTimer);
    for (const target of state.targets.values()) clearTimeout(target.timer);
    pauseBtn.textContent = "Resume";
    statusEl.textContent = "Paused. Targets are frozen — resume when ready.";
  } else if (state.phase === "paused") {
    state.phase = "playing";
    pauseBtn.textContent = "Pause";
    statusEl.textContent = "Click the targets — dodge the bombs!";
    state.lastTick = performance.now();
    state.rafId = requestAnimationFrame(tick);
    // Give surviving targets a fresh lifetime so pausing is never a trap.
    for (const [id, target] of state.targets) {
      target.timer = setTimeout(() => expireTarget(id), targetLifetime(target.kind));
    }
    scheduleSpawn(spawnInterval());
  }
}

function finishRound() {
  state.phase = "finished";
  clearTargets();
  cancelAnimationFrame(state.rafId);
  pauseBtn.disabled = true;
  statusEl.textContent = "Round over — save your score or play again.";
  beep(523, 180); setTimeout(() => beep(659, 180), 160); setTimeout(() => beep(784, 320), 320);

  if (state.score > loadBest()) {
    try { localStorage.setItem(BEST_KEY, String(state.score)); } catch { /* ignore */ }
    bestEl.textContent = String(state.score);
  }

  const attempts = state.hits + state.misses + state.bombsHit;
  const accuracy = attempts ? Math.round((state.hits / attempts) * 100) : 0;
  finalScoreEl.textContent = String(state.score);
  resultStatsEl.textContent =
    `${state.hits} hits · ${accuracy}% accuracy · best combo ${state.bestCombo} · ` +
    `${state.goldHits} golden · ${state.bombsHit} bombs`;
  resultModal.hidden = false;
  playerNameInput.value = "";
  playerNameInput.focus();
}

/* ---------- events ---------- */

startBtn.addEventListener("click", startCountdown);
restartBtn.addEventListener("click", startCountdown);
pauseBtn.addEventListener("click", pauseGame);

soundBtn.addEventListener("click", () => {
  state.soundOn = !state.soundOn;
  soundBtn.textContent = `Sound: ${state.soundOn ? "on" : "off"}`;
  soundBtn.setAttribute("aria-pressed", String(state.soundOn));
});

document.getElementById("save-score").addEventListener("click", () => {
  const name = playerNameInput.value.trim() || "Anonymous";
  const scores = loadScores();
  scores.push({ name, score: state.score, date: new Date().toISOString() });
  scores.sort((a, b) => b.score - a.score);
  saveScores(scores);
  renderLeaderboard();
  resultModal.hidden = true;
  statusEl.textContent = `Saved! ${name} scored ${state.score} pts.`;
  overlay.style.display = "flex";
  document.getElementById("overlay-title").textContent = "Play again?";
  startBtn.textContent = "Start game";
});

document.getElementById("play-again").addEventListener("click", startCountdown);

document.getElementById("clear-scores").addEventListener("click", () => {
  saveScores([]);
  try { localStorage.removeItem(BEST_KEY); } catch { /* ignore */ }
  bestEl.textContent = "0";
  renderLeaderboard();
});

playerNameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") document.getElementById("save-score").click();
});

document.addEventListener("keydown", (event) => {
  if (event.code !== "Space") return;
  if (document.activeElement === playerNameInput) return;
  event.preventDefault();
  if (state.phase === "idle" || state.phase === "finished") startCountdown();
  else if (state.phase === "playing" || state.phase === "paused") pauseGame();
});

updateHud();
