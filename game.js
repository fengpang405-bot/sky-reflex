"use strict";
/*
 * Sky Reflex — 60-second reaction mini-game (v3).
 * Cloud9 x JetBrains Hackathon, Category 3 (Event Mini-Game).
 * Zero dependencies: DOM targets + canvas particles + WebAudio synth.
 */
const $ = (id) => document.getElementById(id);
const arena = $("arena"), fx = $("fx"), ctx = fx.getContext("2d");
const els = {
  time: $("time"), score: $("score"), combo: $("combo"), best: $("best"),
  timebar: $("timebar-fill"), flame: $("flame-fill"), hudTime: $("hud-time"), hudCombo: $("hud-combo"),
  overlay: $("overlay"), countdown: $("countdown"), flash: $("flash"),
  startBtn: $("start-btn"), soundBtn: $("sound-btn"), soundBtn2: $("sound-btn-2"),
  pauseBtn: $("pause-btn"), restartBtn: $("restart-btn"), modeDesc: $("mode-desc"), dailyBtn: $("daily-btn"),
  status: $("status"), phaseBanner: $("phase-banner"), feverBanner: $("fever-banner"), toasts: $("toasts"),
  leaderboard: $("leaderboard"), lbEmpty: $("leaderboard-empty"), clearScores: $("clear-scores"),
  achievements: $("achievements"),
  modal: $("result-modal"), finalScore: $("final-score"), statGrid: $("stat-grid"),
  resultTitle: $("result-title"), resultRank: $("result-rank"), resultEmoji: $("result-emoji"),
  resultAch: $("result-achievements"), playerName: $("player-name"),
  saveScore: $("save-score"), playAgain: $("play-again"),
};

/* ---------------- config ---------------- */
const ROUND = 60;
const PHASES = [
  { name: "🌅 DAWN",  until: 45, spawn: 820, life: 1500, size: 76 },
  { name: "☀️ NOON",  until: 30, spawn: 660, life: 1280, size: 70 },
  { name: "🌇 DUSK",  until: 15, spawn: 510, life: 1080, size: 64 },
  { name: "🌌 NIGHT", until: 0,  spawn: 390, life: 900,  size: 58 },
];
const TYPES = {
  normal:  { pts: 10,  icon: "",   scale: 1,    color: "#38bdf8" },
  gold:    { pts: 50,  icon: "★",  scale: .78,  color: "#fbbf24" },
  rainbow: { pts: 100, icon: "✦",  scale: .72,  color: "#e879f9" },
  clock:   { pts: 15,  icon: "⏱", scale: .85,  color: "#34d399" },
  ice:     { pts: 15,  icon: "❄",  scale: .85,  color: "#67e8f9" },
  bomb:    { pts: -30, icon: "💣", scale: .92,  color: "#fb7185" },
};
const ACHIEVEMENTS = [
  { id: "first",   icon: "🎯", name: "First Flight",  desc: "Hit your first target",        test: s => s.hits >= 1 },
  { id: "combo10", icon: "🔥", name: "On Fire",       desc: "10-hit combo chain",           test: s => s.bestChain >= 10 },
  { id: "combo25", icon: "🌋", name: "Inferno",       desc: "25-hit combo chain",           test: s => s.bestChain >= 25 },
  { id: "gold3",   icon: "⭐", name: "Star Catcher",  desc: "Catch 3 golden stars",         test: s => s.gold >= 3 },
  { id: "rainbow", icon: "🌈", name: "Rainbow Hunter",desc: "Catch a rainbow orb",          test: s => s.rainbow >= 1 },
  { id: "bull",    icon: "🎪", name: "Bullseye Pro",  desc: "5 bullseye hits",              test: s => s.bullseyes >= 5 },
  { id: "fever",   icon: "⚡", name: "Fever Pitch",   desc: "Trigger FEVER mode",           test: s => s.fevers >= 1 },
  { id: "score1k", icon: "👑", name: "Sky Royalty",   desc: "Score 1,000+ in one round",    test: s => s.score >= 1000 },
];
const RANKS = [
  [1600, "👑", "LEGENDARY REFLEXES"], [1100, "🏆", "SKY CHAMPION"], [750, "🥇", "SHARPSHOOTER"],
  [450, "🥈", "QUICK DRAW"], [220, "🥉", "WARMING UP"], [0, "🐣", "ROOKIE PILOT"],
];

const DIFFS = {
  chill:   { label: "Chill",   spawn: 1.3,  life: 1.35, size: 1.12, score: 1,   desc: "Chill pace — bigger, slower targets. Great first flight." },
  classic: { label: "Classic", spawn: 1,    life: 1,    size: 1,    score: 1,   desc: "Classic pace — the booth standard." },
  turbo:   { label: "Turbo",   spawn: .72,  life: .78,  size: .9,   score: 1.5, desc: "Turbo pace — faster, smaller targets, 1.5× points." },
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const demoMode = new URLSearchParams(location.search).has("demo");
function safeParse(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
  catch { return fallback; }
}
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------------- state ---------------- */
let state = "idle"; // idle | countdown | playing | paused | over
let score, timeLeft, chain, multiplier, phaseIdx, feverUntil, slowUntil;
let stats, targets, spawnTimer, rafId, lastTick, soundOn = true;
let particles = [], rings = [];
let difficulty = DIFFS[localStorage.getItem("skyreflex-diff")] ? localStorage.getItem("skyreflex-diff") : "classic";
let dailyMode = false, gameRand = Math.random;
let countdownGen = 0, scoreSaved = false, lastHudTenth = -1;
const unlocked = new Set(safeParse("skyreflex-ach", []));
const bestKey = () => "skyreflex-best-" + difficulty + (dailyMode ? "-daily" : "");
let best = +(localStorage.getItem(bestKey()) || localStorage.getItem("skyreflex-best") || 0);
els.best.textContent = best;
function refreshBest() {
  best = +(localStorage.getItem(bestKey()) || 0);
  els.best.textContent = best;
}

/* ---------------- stars backdrop ---------------- */
(() => {
  const box = $("stars");
  for (let i = 0; i < 90; i++) {
    const s = document.createElement("i");
    const sz = Math.random() * 2.2 + .6;
    s.style.cssText = `left:${Math.random()*100}%;top:${Math.random()*70}%;width:${sz}px;height:${sz}px;--d:${2+Math.random()*3.5}s;animation-delay:${-Math.random()*4}s`;
    box.appendChild(s);
  }
})();

/* ---------------- audio (WebAudio synth) ---------------- */
let AC = null, master = null;
function audio() {
  if (!AC) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      AC = new Ctor();
      master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination);
    } catch { return null; }
  }
  if (AC.state === "suspended") AC.resume();
  return AC;
}
function tone(freq, dur = .14, type = "sine", vol = .5, slideTo = null, delay = 0) {
  if (!soundOn) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
}
function noise(dur = .35, vol = .6, freq = 400) {
  if (!soundOn) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime;
  const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = "lowpass";
  f.frequency.setValueAtTime(freq * 4, t); f.frequency.exponentialRampToValueAtTime(freq, t + dur);
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(t);
}
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
const sfx = {
  hit(chainN, bull) {
    const base = PENTA[Math.min(chainN, PENTA.length - 1)];
    tone(base, .16, "triangle", .55);
    tone(base * 2, .1, "sine", .22);
    if (bull) { tone(base * 3, .22, "sine", .3); tone(base * 4, .3, "sine", .18, null, .05); }
  },
  gold()  { [1318.5, 1568, 2093, 2637].forEach((f, i) => tone(f, .22, "triangle", .4, null, i * .06)); },
  rainbow(){ [1046.5, 1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => tone(f, .3, "sine", .38, null, i * .055)); },
  clock() { tone(880, .12, "square", .18); tone(1174.7, .2, "square", .18, null, .1); },
  ice()   { tone(2349, .5, "sine", .32, 1174.7); tone(3520, .4, "sine", .14, 1760, .05); },
  bomb()  { noise(.45, .8, 160); tone(140, .45, "sawtooth", .5, 42); },
  miss()  { tone(220, .18, "sine", .2, 164); },
  count(final) { tone(final ? 1046.5 : 659.25, final ? .5 : .2, "triangle", .5); },
  fever() { [659.25, 880, 1108.7, 1318.5, 1760].forEach((f, i) => tone(f, .34, "sawtooth", .2, null, i * .07)); noise(.5, .15, 3000); },
  phase() { tone(783.99, .3, "triangle", .35); tone(1174.66, .42, "triangle", .35, null, .12); },
  ach()   { [1568, 2093].forEach((f, i) => tone(f, .3, "triangle", .32, null, i * .09)); },
  end()   { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, .55, "triangle", .42, null, i * .16)); },
  ui()    { tone(880, .08, "triangle", .25); },
};

/* ---------------- canvas FX ---------------- */
let arenaW = 0, arenaH = 0;
function sizeFx() {
  const r = arena.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  arenaW = r.width; arenaH = r.height;
  fx.width = r.width * dpr; fx.height = r.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", sizeFx);
function burst(x, y, color, n = 26, power = 1) {
  if (reducedMotion) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 260) * power;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      life: .55 + Math.random() * .5, age: 0, size: 2 + Math.random() * 4.5,
      color: Math.random() < .25 ? "#ffffff" : color, grav: 520 });
  }
  rings.push({ x, y, r: 8, max: 64 * power, age: 0, life: .42, color });
}
function confetti() {
  if (reducedMotion) return;
  const r = { width: arenaW };
  const colors = ["#38bdf8", "#fbbf24", "#e879f9", "#34d399", "#fb7185", "#fff"];
  for (let i = 0; i < 160; i++)
    particles.push({ x: Math.random() * r.width, y: -12 - Math.random() * 90,
      vx: (Math.random() - .5) * 90, vy: 90 + Math.random() * 170,
      life: 2.2 + Math.random(), age: 0, size: 3 + Math.random() * 5,
      color: colors[i % colors.length], grav: 130, spin: Math.random() * 9 });
}
let lastFx = performance.now();
function fxLoop(now) {
  const dt = Math.min((now - lastFx) / 1000, .05); lastFx = now;
  if (!particles.length && !rings.length) { requestAnimationFrame(fxLoop); return; }
  ctx.clearRect(0, 0, arenaW, arenaH);
  particles = particles.filter(p => (p.age += dt) < p.life);
  for (const p of particles) {
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  rings = rings.filter(g => (g.age += dt) < g.life);
  for (const g of rings) {
    const k = g.age / g.life;
    ctx.globalAlpha = (1 - k) * .9; ctx.strokeStyle = g.color; ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (g.max - g.r) * (1 - (1 - k) ** 2), 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(fxLoop);
}
sizeFx(); requestAnimationFrame(fxLoop);

/* ---------------- helpers ---------------- */
const rand = (a, b) => a + gameRand() * (b - a);
function popEl(el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
function floatScore(x, y, text, color, big) {
  const el = document.createElement("div");
  el.className = "float-score"; el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px;color:${color};font-size:${big ? 34 : 23}px`;
  arena.appendChild(el); setTimeout(() => el.remove(), 980);
}
function toast(html) {
  const el = document.createElement("div");
  el.className = "toast"; el.innerHTML = html;
  els.toasts.appendChild(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 420); }, 2600);
}
function flash(kind) {
  els.flash.className = "flash" + (kind ? " " + kind : "");
  els.flash.hidden = false;
  setTimeout(() => els.flash.hidden = true, 190);
}
function checkAchievements() {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!unlocked.has(a.id) && a.test({ ...stats, score })) {
      unlocked.add(a.id); fresh.push(a);
      toast(`${a.icon} Achievement: <b>${a.name}</b>`);
      sfx.ach();
    }
  }
  if (fresh.length) {
    localStorage.setItem("skyreflex-ach", JSON.stringify([...unlocked]));
    renderAchievements();
  }
  return fresh;
}
function renderAchievements() {
  els.achievements.innerHTML = ACHIEVEMENTS.map(a =>
    `<li class="${unlocked.has(a.id) ? "unlocked" : ""}"><b>${a.icon} ${a.name}</b>${a.desc}</li>`).join("");
}
renderAchievements();

/* ---------------- leaderboard ---------------- */
const loadScores = () => safeParse("skyreflex-scores", []);
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function renderLeaderboard() {
  const list = loadScores();
  els.lbEmpty.style.display = list.length ? "none" : "";
  const medals = ["🥇", "🥈", "🥉"];
  els.leaderboard.innerHTML = list.map((s, i) =>
    `<li><span class="name">${medals[i] || ""} ${esc(s.name)}${s.tag ? ` <small class="tag">${esc(s.tag)}</small>` : ""}</span><span class="pts">${s.score}</span></li>`).join("");
}
renderLeaderboard();
els.clearScores.onclick = () => { localStorage.removeItem("skyreflex-scores"); renderLeaderboard(); sfx.ui(); };

/* ---------------- game flow ---------------- */
function reset() {
  score = 0; timeLeft = ROUND; chain = 0; multiplier = 1; phaseIdx = 0;
  feverUntil = 0; slowUntil = 0; targets = [];
  stats = { hits: 0, misses: 0, empty: 0, gold: 0, rainbow: 0, bombs: 0, bullseyes: 0,
            bestChain: 0, fevers: 0, clocks: 0, ices: 0, spawned: 0 };
  scoreSaved = false; lastHudTenth = -1;
  if (dailyMode) {
    const d = new Date();
    gameRand = mulberry32(d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate());
  } else gameRand = Math.random;
  arena.querySelectorAll(".target,.float-score").forEach(e => e.remove());
  arena.className = "arena phase-0";
  els.feverBanner.hidden = true;
  updateHud(true);
}
function updateHud(resetBar) {
  const tenth = Math.round(Math.max(0, timeLeft) * 10);
  if (tenth !== lastHudTenth || resetBar) {
    lastHudTenth = tenth;
    els.time.textContent = (tenth / 10).toFixed(1);
    els.timebar.style.transform = `scaleX(${Math.min(1, Math.max(0, timeLeft / ROUND))})`;
  }
  els.score.textContent = score;
  els.combo.textContent = "×" + multiplier + (chain > 1 ? ` · ${chain}` : "");
  els.flame.style.transform = `scaleX(${multiplier >= 5 ? 1 : (chain % 5) / 5})`;
  els.hudTime.classList.toggle("danger", state === "playing" && timeLeft <= 10);
  els.hudCombo.classList.toggle("hot", multiplier >= 3);
  if (resetBar) els.flame.style.transform = "scaleX(0)";
}
function startCountdown() {
  const gen = ++countdownGen;
  reset();
refreshBest();
if (demoMode) {
  // Attract / screenshot mode (?demo=1): jump straight into a lively mid-game scene.
  els.overlay.style.display = "none";
  beginPlay();
  score = 640; chain = 17; multiplier = 4; timeLeft = 38.4;
  stats.hits = 31; stats.bestChain = 17;
  const demoTargets = [["gold", .22, .3], ["normal", .45, .52], ["rainbow", .68, .28],
                       ["normal", .82, .55], ["bomb", .58, .74], ["clock", .3, .72], ["normal", .88, .24]];
  for (const [type, fxr, fyr] of demoTargets) {
    const cfg = TYPES[type], size = 70 * cfg.scale;
    const el = document.createElement("button");
    el.type = "button"; el.tabIndex = -1;
    el.className = "target " + type;
    el.style.cssText = `left:${arenaW * fxr}px;top:${arenaH * fyr}px;width:${size}px;height:${size}px;--size:${size}px`;
    el.innerHTML = `<span class="ring"></span><span class="body">${cfg.icon}</span>`;
    arena.appendChild(el);
    targets.push({ el, type, x: arenaW * fxr, y: arenaH * fyr, size, born: performance.now(), life: 60000 });
  }
  burst(arenaW * .45, arenaH * .52, "#38bdf8", 30, 1.2);
  floatScore(arenaW * .45, arenaH * .44, "+40", "#38bdf8", true);
  updateHud(true);
}
  state = "countdown";
  els.overlay.style.display = "none";
  els.modal.hidden = true;
  els.pauseBtn.disabled = true; els.restartBtn.disabled = false;
  els.status.textContent = "Get ready…";
  audio();
  let n = 3;
  const step = () => {
    if (state !== "countdown" || gen !== countdownGen) return;
    els.countdown.hidden = false;
    els.countdown.textContent = n > 0 ? n : "GO!";
    els.countdown.classList.remove("tick"); void els.countdown.offsetWidth;
    els.countdown.classList.add("tick");
    sfx.count(n === 0);
    if (n-- > 0) setTimeout(step, 780);
    else setTimeout(() => { if (gen !== countdownGen) return; els.countdown.hidden = true; beginPlay(); }, 620);
  };
  step();
}
function beginPlay() {
  state = "playing";
  els.pauseBtn.disabled = false;
  els.status.textContent = localStorage.getItem("skyreflex-played")
    ? "Tap the orbs — chain your combo!"
    : "👆 Tap blue orbs · ⭐ stars = big points · 💣 avoid bombs!";
  showPhase(0);
  lastTick = performance.now();
  cancelAnimationFrame(rafId); rafId = requestAnimationFrame(tick);
  scheduleSpawn(120);
}
function showPhase(i) {
  phaseIdx = i;
  arena.classList.remove("phase-0", "phase-1", "phase-2", "phase-3");
  arena.classList.add("phase-" + i);
  els.phaseBanner.textContent = PHASES[i].name + (i ? " — FASTER!" : "");
  els.phaseBanner.hidden = false;
  if (i) sfx.phase();
  setTimeout(() => els.phaseBanner.hidden = true, 1700);
}
function tick(now) {
  if (state !== "playing") return;
  const dt = Math.min((now - lastTick) / 1000, .06); lastTick = now;
  const slow = now < slowUntil;
  timeLeft -= dt * (slow ? .45 : 1);
  const wantPhase = PHASES.findIndex(p => timeLeft > p.until);
  const idx = wantPhase === -1 ? 3 : wantPhase;
  if (idx !== phaseIdx) showPhase(idx);
  const fever = now < feverUntil;
  arena.classList.toggle("fever", fever);
  els.feverBanner.hidden = !fever;
  updateHud();
  if (timeLeft <= 0) { timeLeft = 0; updateHud(); endGame(); return; }
  rafId = requestAnimationFrame(tick);
}
function pickType() {
  const r = gameRand(), late = phaseIdx >= 2;
  if (r < .012) return "rainbow";
  if (r < .055) return "gold";
  if (r < .095) return "clock";
  if (r < .13) return "ice";
  if (r < (late ? .27 : .22)) return "bomb";
  return "normal";
}
function scheduleSpawn(delay) {
  clearTimeout(spawnTimer);
  spawnTimer = setTimeout(spawn, delay);
}
function spawn() {
  if (state !== "playing") return;
  const phase = PHASES[phaseIdx];
  const slow = performance.now() < slowUntil;
  if (targets.length < 7) {
    const type = pickType(), cfg = TYPES[type], diff = DIFFS[difficulty];
    const size = phase.size * cfg.scale * diff.size * rand(.92, 1.1);
    const margin = size / 2 + 14;
    let x, y, tries = 0;
    do {
      x = rand(margin, arenaW - margin);
      y = rand(margin + 64, arenaH - margin - 58);
    } while (++tries < 12 && targets.some(t => Math.hypot(t.x - x, t.y - y) < size * 1.25));
    const el = document.createElement("button");
    el.type = "button"; el.tabIndex = -1;
    el.className = "target " + type;
    el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--size:${size}px`;
    el.innerHTML = `<span class="ring"></span><span class="body">${cfg.icon}</span>`;
    el.setAttribute("aria-label", type + " target");
    const t = { el, type, x, y, size, born: performance.now(),
                life: phase.life * diff.life * (type === "gold" || type === "rainbow" ? .72 : 1) * (slow ? 1.7 : 1) };
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault(); hitTarget(t, e);
    });
    arena.appendChild(el);
    targets.push(t);
    stats.spawned++;
    t.expireTimer = setTimeout(() => expireTarget(t), t.life);
    t.warnTimer = setTimeout(() => el.classList.add("expiring"), Math.max(0, t.life - 320));
  }
  const feverBoost = performance.now() < feverUntil ? .72 : 1;
  scheduleSpawn(phase.spawn * DIFFS[difficulty].spawn * feverBoost * rand(.72, 1.28) * (slow ? 1.5 : 1));
}
function removeTarget(t) {
  clearTimeout(t.expireTimer); clearTimeout(t.warnTimer);
  targets = targets.filter(o => o !== t);
  t.el.remove();
}
function breakCombo(why) {
  if (chain >= 5) floatScore(arena.clientWidth / 2, 90, "COMBO LOST", "#fb7185", false);
  chain = 0; multiplier = 1;
  if (why) els.status.textContent = why;
}
function expireTarget(t) {
  if (state !== "playing" || !targets.includes(t)) return;
  removeTarget(t);
  if (t.type !== "bomb") {
    stats.misses++;
    if (chain >= 3) sfx.miss();
    breakCombo("Missed one — combo reset. Keep going!");
    updateHud();
  }
}
function triggerFever() {
  feverUntil = performance.now() + 5000;
  stats.fevers++;
  els.status.textContent = "⚡ FEVER! Double points for 5 seconds!";
  sfx.fever(); flash("good"); confetti(); navigator.vibrate?.(40);
}
function hitTarget(t, e) {
  if (state !== "playing" || !targets.includes(t)) return;
  const cfg = TYPES[t.type];
  const rect = arena.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  removeTarget(t);
  burst(t.x, t.y, cfg.color, t.type === "bomb" ? 40 : 28, t.type === "rainbow" ? 1.7 : 1);

  if (t.type === "bomb") {
    stats.bombs++;
    score = Math.max(0, score + cfg.pts);
    breakCombo("💣 Boom! −30 and combo reset.");
    floatScore(t.x, t.y, "−30", "#fb7185", true);
    arena.classList.remove("shake"); void arena.offsetWidth; arena.classList.add("shake");
    flash(); sfx.bomb(); navigator.vibrate?.(90); updateHud(); return;
  }

  chain++; stats.hits++;
  stats.bestChain = Math.max(stats.bestChain, chain);
  const newMult = Math.min(5, 1 + Math.floor(chain / 5));
  if (newMult > multiplier) {
    multiplier = newMult;
    toast(`🔥 Combo ×${multiplier}!`);
    if (multiplier === 5) triggerFever();
  }
  if (chain > 25 && chain % 15 === 10 && performance.now() >= feverUntil) triggerFever();
  const dist = Math.hypot(px - t.x, py - t.y);
  const bullseye = dist < t.size * .17;
  if (bullseye) stats.bullseyes++;
  const fever = performance.now() < feverUntil;
  let pts = Math.round(cfg.pts * multiplier * (fever ? 2 : 1) * DIFFS[difficulty].score);
  if (bullseye) pts += 5 * multiplier;
  score += pts;

  if (t.type === "gold") { stats.gold++; sfx.gold(); flash("good"); }
  else if (t.type === "rainbow") { stats.rainbow++; sfx.rainbow(); flash("good"); confetti(); }
  else if (t.type === "clock") { stats.clocks++; timeLeft = Math.min(ROUND + 9, timeLeft + 3); sfx.clock(); floatScore(t.x, t.y - 34, "+3s ⏱", "#34d399", true); }
  else if (t.type === "ice") { stats.ices++; slowUntil = performance.now() + 3200; sfx.ice(); flash("ice"); els.status.textContent = "❄ Slow-mo! Time crawls for 3 seconds."; }
  else sfx.hit(chain, bullseye);
  if (bullseye && t.type === "normal") floatScore(t.x, t.y - 36, "BULLSEYE!", "#fde68a", false);
  floatScore(t.x, t.y, "+" + pts, cfg.color, pts >= 100);
  popEl(els.score); if (chain % 5 === 0) popEl(els.combo);
  checkAchievements();
  updateHud();
}
arena.addEventListener("pointerdown", (e) => {
  if (state !== "playing" || e.target.closest(".target,.overlay")) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  stats.empty++;
  const rect = arena.getBoundingClientRect();
  burst(e.clientX - rect.left, e.clientY - rect.top, "#94a3ff", 7, .45);
});
arena.addEventListener("contextmenu", e => e.preventDefault());
let feverLeft = 0, slowLeft = 0;
function pauseGame() {
  if (state === "playing") {
    state = "paused";
    clearTimeout(spawnTimer); cancelAnimationFrame(rafId);
    const now = performance.now();
    feverLeft = Math.max(0, feverUntil - now);
    slowLeft = Math.max(0, slowUntil - now);
    targets.forEach(t => { clearTimeout(t.expireTimer); clearTimeout(t.warnTimer);
      t.remaining = t.life - (now - t.born); });
    els.pauseBtn.textContent = "▶ Resume";
    els.status.textContent = "Paused. Take a breath.";
  } else if (state === "paused") {
    state = "playing";
    const now = performance.now();
    if (feverLeft) feverUntil = now + feverLeft;
    if (slowLeft) slowUntil = now + slowLeft;
    targets.forEach(t => { const left = Math.max(300, t.remaining);
      t.born = now - (t.life - left);
      t.expireTimer = setTimeout(() => expireTarget(t), left);
      t.warnTimer = setTimeout(() => t.el.classList.add("expiring"), Math.max(0, left - 320)); });
    els.pauseBtn.textContent = "⏸ Pause";
    els.status.textContent = "Go go go!";
    lastTick = performance.now();
    rafId = requestAnimationFrame(tick);
    scheduleSpawn(350);
  }
}
function endGame() {
  state = "over";
  clearTimeout(spawnTimer); cancelAnimationFrame(rafId);
  targets.slice().forEach(removeTarget);
  arena.classList.remove("fever"); els.feverBanner.hidden = true;
  els.pauseBtn.disabled = true;
  sfx.end(); confetti();
  const fresh = checkAchievements();
  localStorage.setItem("skyreflex-played", "1");
  if (score > best) { best = score; localStorage.setItem(bestKey(), best); els.best.textContent = best; }
  const [ , emoji, rank] = RANKS.find(([min]) => score >= min);
  els.resultEmoji.textContent = emoji;
  els.resultRank.textContent = rank;
  els.resultTitle.textContent = score >= 750 ? "Incredible flying!" : "Time's up!";
  const shots = stats.hits + stats.misses + stats.empty;
  const acc = shots ? Math.round(stats.hits / shots * 100) : 0;
  els.statGrid.innerHTML = [
    [stats.hits, "Hits"], [acc + "%", "Accuracy"], [stats.bestChain, "Best chain"],
    [stats.gold + stats.rainbow, "Stars"], [stats.bullseyes, "Bullseyes"], [stats.fevers, "Fevers"],
  ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  els.resultAch.textContent = fresh.length
    ? "🎖 New: " + fresh.map(a => a.icon + " " + a.name).join(" · ") : "";
  els.modal.hidden = false;
  // count-up animation
  const t0 = performance.now();
  (function count(now) {
    const k = Math.min(1, (now - t0) / 1100);
    els.finalScore.textContent = Math.round(score * (1 - (1 - k) ** 3));
    if (k < 1 && state === "over") requestAnimationFrame(count);
  })(t0);
  setTimeout(() => els.playerName.focus(), 350);
  els.status.textContent = "Round over — save your score or fly again!";
}
function saveScore() {
  if (scoreSaved) return;
  scoreSaved = true;
  const name = els.playerName.value.trim() || "Anonymous";
  const list = loadScores();
  list.push({ name, score, date: Date.now(),
              tag: DIFFS[difficulty].label + (dailyMode ? " · Daily" : "") });
  list.sort((a, b) => b.score - a.score);
  localStorage.setItem("skyreflex-scores", JSON.stringify(list.slice(0, 10)));
  renderLeaderboard();
  els.saveScore.disabled = true; els.saveScore.textContent = "✓ Saved";
  toast("🏆 Score saved to the leaderboard!");
  sfx.ach();
}

/* ---------------- controls ---------------- */
els.startBtn.onclick = () => { sfx.ui(); startCountdown(); };
els.restartBtn.onclick = () => { els.saveScore.disabled = false; els.saveScore.textContent = "Save score"; startCountdown(); };
els.playAgain.onclick = () => { els.saveScore.disabled = false; els.saveScore.textContent = "Save score"; startCountdown(); };
els.pauseBtn.onclick = pauseGame;
els.saveScore.onclick = saveScore;
els.playerName.addEventListener("keydown", e => { if (e.key === "Enter") saveScore(); });
function setSound(on) {
  soundOn = on;
  els.soundBtn.textContent = on ? "🔊 Sound on" : "🔇 Sound off";
  els.soundBtn2.textContent = on ? "🔊 Sound" : "🔇 Muted";
  els.soundBtn.setAttribute("aria-pressed", on);
  els.soundBtn2.setAttribute("aria-pressed", on);
}
els.soundBtn.onclick = () => { setSound(!soundOn); if (soundOn) sfx.ui(); };
els.soundBtn2.onclick = () => { setSound(!soundOn); if (soundOn) sfx.ui(); };
document.querySelectorAll(".mode-btn[data-diff]").forEach(btn => {
  const sync = () => {
    const active = btn.dataset.diff === difficulty;
    btn.classList.toggle("selected", active);
    btn.setAttribute("aria-pressed", active);
  };
  sync();
  btn.onclick = () => {
    difficulty = btn.dataset.diff;
    localStorage.setItem("skyreflex-diff", difficulty);
    document.querySelectorAll(".mode-btn[data-diff]").forEach(b => {
      const a = b.dataset.diff === difficulty;
      b.classList.toggle("selected", a); b.setAttribute("aria-pressed", a);
    });
    els.modeDesc.textContent = DIFFS[difficulty].desc;
    refreshBest(); sfx.ui();
  };
});
els.modeDesc.textContent = DIFFS[difficulty].desc;
els.dailyBtn.onclick = () => {
  dailyMode = !dailyMode;
  els.dailyBtn.classList.toggle("selected", dailyMode);
  els.dailyBtn.setAttribute("aria-pressed", dailyMode);
  els.modeDesc.textContent = dailyMode
    ? "📅 Daily Challenge — same target sequence for everyone today. Compare scores fairly!"
    : DIFFS[difficulty].desc;
  refreshBest(); sfx.ui();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") {
    pauseGame();
    els.status.textContent = "⏸ Auto-paused — press Resume when you're back.";
  }
});
addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.target.tagName === "INPUT" || e.target.tagName === "BUTTON") return;
  e.preventDefault();
  if (state === "idle" || state === "over") els.restartBtn.onclick();
  else if (state === "playing" || state === "paused") pauseGame();
});
reset();
