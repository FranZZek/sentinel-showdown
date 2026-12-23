// js/main.js
var $3 = (id) => document.getElementById(id);
var STEP = 1 / 60;
var MAX_FRAME = 0.25;
var MAX_STEPS = 5;
var Y_FACTOR = 0.72;
var DASH_SPEED = 900;
var state = newState();
function newState() {
  const { x0, x1, y0, y1 } = WORLD.play;
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  return {
    hero: chosen.id,
    maxCd: cdOf(HEROES[chosen.id]),
    shots: [],
    sweep: null,
    dash: null,
    decoy: null,
    ward: 0,
    mimic: 0,
    spin: 0,
    rain: 0,
    copy: null,
    haste: 0,
    explode: 0,
    reflect: 0,
    time: 0,
    shake: 0,
    flash: 0,
    ult: 0,
    cd: { attack: 0, ability1: 0, ability2: 0 },
    effects: [],
    reduce: getSettings().reduceMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    skirmish: null,
    countdown: 3,
    enemies: [],
    strikes: [],
    remotePlayers: [],
    matchResult: null,
    spectate: null,
    combat: createCombat(session.party?.mode || session.online?.mode || session.mode),
    playerName: playerName(),
    label: session.online ? window.sentinelOnlineMyName() : "",
    skin: look(chosen.id).skin,
    trail: look(chosen.id).trail,
    trailT: 0,
    waves: createWaves(session.party?.seed || session.online?.seed || Number(new URLSearchParams(location.search).get("seed")) || Date.now() >>> 0),
    aim: { on: false, x: 0, y: 0 },
    player: {
      x,
      y,
      px: x,
      py: y,
      vx: 0,
      vy: 0,
      face: 0,
      swing: 0,
      dashT: 0,
      dashDir: 0,
      name: HEROES[chosen.id].name,
      color: HEROES[chosen.id].color,
      colorHi: HEROES[chosen.id].hi
    }
  };
}
function addSkirmish() {
  state.skirmish = getSettings().backgroundBattle ? createSkirmish(state.waves.seed, state.hero, state.reduce) : null;
}
var actions = {
  retry: () => startGame(),
  choose: () => {
    closeModal();
    home();
    show("play");
    drawSetup();
  },
  menu: () => {
    closeModal();
    home();
    drawSetup();
  }
};
var drawSetup = () => {
};
// True while a shared room round is on screen (host or guest). False in single player.
var inSharedRound = () => !!(window.sentinelOnlineIsHost?.() || window.sentinelOnlineIsGuest?.());
// One step of the enemy/wave simulation. Guests only ease the host's mirrored enemies; the host
// (or single player) runs the real thing. Also used while the host is dead and spectating,
// because the host's machine must keep simulating for everyone still alive.
function stepEnemies(dt) {
  const c = state.combat, p = state.player;
  if (window.sentinelOnlineIsGuest?.()) {
    // Room guest: the host owns the enemies and waves. Just keep the mirrored copies moving smoothly.
    stepNetEnemies(state.enemies, dt);
    state.waves.banner = Math.max(0, state.waves.banner - dt);
  } else {
    // Room host: enemies chase the nearest living player (me or my decoy, plus remote players).
    // Single player (and a solo run after a room closes) passes just the player, as before.
    const targets = window.sentinelOnlineIsHost?.()
      ? [state.decoy || (c.over ? null : p), ...state.remotePlayers.filter((rp) => !rp.out)].filter(Boolean)
      : state.decoy || p;
    updateEnemies(state.enemies, targets, dt, state.strikes);
    updateWaves(state.waves, dt, state.enemies.length, (spec, n) => {
      if (spec.type === "boss") sfx("roar");
      state.enemies.push(makeEnemy(spec, n));
    });
    // Strikes that land on guests are sent to them as damage notices.
    if (window.sentinelOnlineIsHost?.()) window.sentinelOnlineHostStrikes?.(state.strikes);
  }
}
function tickEffects(dt) {
  for (const e of state.effects) {
    e.t += dt;
    if (e.type === "ghost") e.scale = 1;
  }
  let live = 0;
  for (const e of state.effects) if (e.t < e.life) state.effects[live++] = e;
  state.effects.length = live;
  state.shake = Math.max(0, state.shake - dt * 1.6);
  state.flash = Math.max(0, state.flash - dt * 2.2);
}
// A teammate survived the wave: bring me back where I fell, with 1 heart and brief protection.
function reviveLocal(wave) {
  const c = state.combat, p = state.player;
  if (!c.over || c.result || state.matchResult) return;
  Object.assign(c, { over: false, overT: 0, shown: false, hearts: 1, inv: 3, red: 0, stop: 0, shield: 0, double: 0, combo: 1, streak: 0, cleared: wave, hitThisWave: false });
  c.revives = (c.revives || 0) + 1;
  Object.assign(state, { spectate: null, ward: 0, haste: 0, explode: 0, reflect: 0, spin: 0, rain: 0 });
  state.cd = { attack: 0, ability1: 0, ability2: 0 };
  p.vx = p.vy = p.dashT = 0;
  hideSpectatorBar();
  input.reset();
  input.enabled = !paused;
  toast("Revived! Your team survived the wave.");
}
// ---- spectating: I am out, but teammates in the room are still fighting ----
function cycleSpectator(dir) {
  const list = state.remotePlayers.filter((r) => !r.out);
  if (!list.length || !state.spectate) return;
  const i = list.findIndex((r) => r.id === state.spectate.id);
  const n = list[((i + dir) % list.length + list.length) % list.length];
  state.spectate.id = n.id;
  state.spectate.name = n.name;
}
function spectate(dt) {
  const p = state.player;
  if (!state.spectate) {
    state.spectate = { id: null, name: "", on: true };
    input.reset();
    input.enabled = false;
    showSpectatorBar({ prev: () => cycleSpectator(-1), next: () => cycleSpectator(1), leave: () => actions.choose(), leaveLabel: window.sentinelOnlineIsHost?.() ? "End match for everyone" : "Leave match" });
  }
  p.px = p.x;
  p.py = p.y;
  state.shots.length = 0;
  state.sweep = state.dash = state.decoy = null;
  state.strikes.length = 0;
  stepEnemies(dt);
  reap(state);
  tickEffects(dt);
  const sp = state.spectate, alive = state.remotePlayers.filter((r) => !r.out);
  const cur = alive.find((r) => r.id === sp.id) || alive[0];
  sp.id = cur ? cur.id : null;
  sp.name = cur ? cur.name : "";
}
function update(dt) {
  if (state.skirmish) state.skirmish.update(dt);
  if (state.countdown > 0) {
    state.countdown -= dt;
    input.consume();
    return;
  }
  if (state.combat.stop > 0 && !state.combat.over) {
    state.combat.stop -= dt;
    for (const o of [state.player, ...state.enemies]) {
      o.px = o.x;
      o.py = o.y;
    }
    return;
  }
  const s = input.consume();
  const p = state.player;
  const c = state.combat;
  if (c.over) {
    c.overT += dt;
    // Others are still alive in my room: watch them (the host keeps simulating the enemies).
    if (inSharedRound() && !state.matchResult) return spectate(dt);
    if (state.spectate) {
      state.spectate = null;
      hideSpectatorBar();
    }
    if (state.matchResult && !c.matchSeen) {
      c.matchSeen = true;
      c.overT = 0;
    }
    p.px = p.x;
    p.py = p.y;
    for (const e of state.enemies) {
      e.px = e.x;
      e.py = e.y;
    }
    state.shake = state.flash = 0;
    if (c.overT > 0.6 && !c.shown) {
      c.shown = true;
      recordRun(state);
      input.reset();
      input.enabled = false;
      music(false);
      window.sentinelOnlineRunOver?.();
      if (state.matchResult) showMatchOver(state.matchResult, actions);
      else showGameOver(state, actions);
    }
    return;
  }
  state.time += dt;
  p.px = p.x;
  p.py = p.y;
  const aimOn = !input.touchMode && input.aim.active && performance.now() - input.aim.t < 2500;
  state.aim.on = aimOn;
  state.aim.x = input.aim.x;
  state.aim.y = input.aim.y;
  const mv = Math.hypot(s.moveX, s.moveY);
  if (aimOn) p.face = Math.atan2(input.aim.y - (p.y - 25), input.aim.x - p.x);
  else if (mv > 0.15) p.face = Math.atan2(s.moveY, s.moveX);
  for (const k of Object.keys(state.cd)) state.cd[k] = Math.max(0, state.cd[k] - dt);
  const hero2 = HEROES[state.hero], target = !aimOn && (attackMode.auto || s.attack || s.ability1 || s.ability2 || s.ultimate) && nearest(state.enemies, p);
  if (target) p.face = Math.atan2(target.y - p.y, target.x - p.x);
  if ((attackMode.auto || s.attack) && state.cd.attack <= 0) {
    state.cd.attack = state.maxCd.attack / (state.haste > 0 ? 3 : 1);
    cast(state, hero2.attack);
  }
  for (const [key, a] of [["ability1", hero2.a1], ["ability2", hero2.a2]])
    if (s[key] && state.cd[key] <= 0) {
      state.cd[key] = state.maxCd[key];
      cast(state, a);
    }
  if (s.ultimate) {
    if (state.ult >= 100) {
      state.ult = 0;
      state.flash = 0.7;
      state.shake = 0.9;
      sfx("ult");
      cast(state, hero2.ult, true);
    } else input.denied("ultimate");
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = Math.cos(p.dashDir) * DASH_SPEED;
    p.vy = Math.sin(p.dashDir) * DASH_SPEED * Y_FACTOR;
    state.effects.push({ type: "ghost", x: p.x, y: p.y, t: 0, life: 0.28, color: p.color, scale: 1 });
  } else {
    const k = 1 - Math.exp(-16 * dt);
    p.vx += (s.moveX * speedOf(hero2) - p.vx) * k;
    p.vy += (s.moveY * speedOf(hero2) * Y_FACTOR - p.vy) * k;
  }
  const { x0, x1, y0, y1 } = WORLD.play;
  p.x = clamp(p.x + p.vx * dt, x0, x1);
  p.y = clamp(p.y + p.vy * dt, y0, y1);
  if (p.x === x0 || p.x === x1) p.vx = 0;
  if (p.y === y0 || p.y === y1) p.vy = 0;
  state.strikes.length = 0;
  stepEnemies(dt);
  if (state.strikes.length) sfx("enemy");
  updateHero(state, dt);
  updateCombat(state, dt);
  if (state.trail !== "none" && Math.hypot(p.vx, p.vy) > 60 && (state.trailT -= dt) <= 0) {
    state.trailT = 0.06;
    if (state.trail === "ghost") state.effects.push({ type: "ghost", x: p.x, y: p.y, t: 0, life: 0.25, color: p.color, scale: 1 });
    else burst(state, p.x, p.y - 10, state.trail === "stars" ? "#fff" : "#ff9f43", 2);
  }
  tickEffects(dt);
}
var canvas2 = $3("game");
var renderer = createRenderer(canvas2);
var running = false;
var paused = false;
var raf2 = 0;
var last3 = null;
var acc = 0;
var frameCount = 0;
var steps = 0;
var fps = 0;
var ups = 0;
var statT = 0;
function frame(now) {
  raf2 = 0;
  if (!running || paused) return;
  if (last3 == null) last3 = now;
  const dt = Math.min(MAX_FRAME, Math.max(0, (now - last3) / 1e3));
  last3 = now;
  acc += dt;
  let n = 0;
  while (acc >= STEP - 1e-9 && n < MAX_STEPS) {
    update(STEP);
    acc -= STEP;
    n++;
  }
  if (n === MAX_STEPS) acc = 0;
  steps += n;
  frameCount++;
  renderer.draw(state, clamp(acc / STEP, 0, 1), now);
  syncTouchButtons();
  updateDebug(now);
  raf2 = requestAnimationFrame(frame);
}
function kick() {
  cancelAnimationFrame(raf2);
  last3 = null;
  acc = 0;
  raf2 = requestAnimationFrame(frame);
}
function syncTouchButtons() {
  input.setCooldown("attack", state.cd.attack / state.maxCd.attack);
  input.setCooldown("ability1", state.cd.ability1 / state.maxCd.ability1);
  input.setCooldown("ability2", state.cd.ability2 / state.maxCd.ability2);
  input.setCooldown("ultimate", 1 - state.ult / 100, state.ult >= 100);
}
function startGame() {
  closeModal();
  hideSpectatorBar();
  Object.assign(state, newState());
  window.sentinelOnlineRunStart?.();
  addSkirmish();
  running = true;
  paused = false;
  input.reset();
  input.screenActive = true;
  input.enabled = true;
  setActive(false);
  $3("pause-overlay").classList.remove("show");
  layout();
  restartHints();
  music(true);
  kick();
}
function stopGame() {
  recordRun(state); // leaving while knocked out still saves the run
  hideSpectatorBar();
  state.spectate = null;
  running = false;
  paused = false;
  music(false);
  cancelAnimationFrame(raf2);
  input.reset();
  input.screenActive = false;
  input.enabled = false;
  $3("pause-overlay").classList.remove("show");
  setActive(true);
}
function setPaused(v) {
  if (!running || v === paused || state.combat.over) return;
  paused = v;
  music(!v);
  input.enabled = !v;
  input.reset();
  $3("pause-overlay").classList.toggle("show", v);
  if (v) $3("btn-quit").querySelector(".btn-sub").textContent = window.sentinelOnlineInRoom?.() ? "Back to the room lobby" : "Return to the main menu";
  if (v) {
    cancelAnimationFrame(raf2);
    $3("btn-resume").focus();
  } else {
    document.activeElement && document.activeElement.blur();
    kick();
  }
}
function layout() {
  const viewport = window.visualViewport;
  const vw = Math.max(1, Math.floor(viewport?.width || window.innerWidth));
  const vh = Math.max(1, Math.floor(viewport?.height || window.innerHeight));
  const portrait = vh > vw;
  const scale = Math.min(vw / WORLD.w, vh / WORLD.h);
  const cssW = Math.max(1, Math.floor(WORLD.w * scale)), cssH = Math.max(1, Math.floor(WORLD.h * scale));
  const left = Math.floor((vw - cssW) / 2);
  const top = portrait && input.touchMode ? 52 : Math.floor((vh - cssH) / 2);
  const ratio = clamp(Math.min(window.devicePixelRatio || 1, 2, 2560 / cssW), 0.75, 2);
  canvas2.style.width = cssW + "px";
  canvas2.style.height = cssH + "px";
  canvas2.style.left = left + "px";
  canvas2.style.top = top + "px";
  renderer.resize(cssW, cssH, ratio);
  if (running) renderer.draw(state, 0, performance.now());
}
function restartHints() {
  for (const id of ["ctrl-hint", "rotate-hint"]) {
    const el2 = $3(id);
    el2.classList.remove("run");
    void el2.offsetWidth;
    el2.classList.add("run");
  }
}
var dbg = $3("debug");
var debugOn = new URLSearchParams(location.search).has("debug");
dbg.hidden = !debugOn;
window.addEventListener("keydown", (e) => {
  if (e.code === "F3" && input.screenActive) {
    debugOn = !debugOn;
    dbg.hidden = !debugOn;
    e.preventDefault();
  }
});
function updateDebug(now) {
  if (now - statT < 500) return;
  const secs = (now - statT) / 1e3;
  fps = Math.round(frameCount / secs);
  ups = Math.round(steps / secs);
  frameCount = 0;
  steps = 0;
  statT = now;
  if (debugOn) dbg.textContent = `${fps} fps  ${ups} updates/s  pos ${state.player.x.toFixed(0)},${state.player.y.toFixed(0)}  ${input.touchMode ? "touch" : "keys/mouse"}`;
}
function boot() {
  const osReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let reduce2 = osReduce || getSettings().reduceMotion;
  on("change", (s) => {
    reduce2 = osReduce || s.reduceMotion;
    setReduce(reduce2);
    setSound(s.sound);
  });
  initAudio();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
  });
  on("screen", (name) => {
    if (name === "game") startGame();
    else if (running) stopGame();
  });
  initBackground(reduce2);
  initUI();
  initProgress();
  drawSetup = initParty();
  initAttackToggle();
  initOnline();
  initWardrobe(on);
  input.init({ canvas: canvas2, touchRoot: $3("touch-ui"), pauseBtn: $3("btn-pause"), screen: $3("screen-game") });
  input.onPause = () => setPaused(!paused);
  input.onTouchMode = () => layout();
  for (const b of document.querySelectorAll("[data-hero]"))
    b.addEventListener("click", () => {
      const hero = b.dataset.hero;
      if (session.online && onlineIntroPending) {
        toast("The room intro is playing for everyone.");
        return;
      }
      chosen.id = hero;
      if (window.sentinelOnlineSelectHero?.(hero)) {
        for (const option of document.querySelectorAll("[data-hero]")) {
          const selected = option.dataset.hero === hero;
          option.classList.toggle("is-selected", selected);
          option.setAttribute("aria-pressed", String(selected));
        }
        return;
      }
      if (session.online || load().introSeen) return show("game");
      const { sound, reduceMotion } = getSettings();
      playIntro({
        sound,
        reduce: reduceMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onDone: () => {
          setIntroSeen(true);
          show("game");
        }
      });
    });
  $3("btn-resume").addEventListener("click", () => setPaused(false));
  $3("btn-quit").addEventListener("click", () => {
    stopGame();
    home();
    // Quitting a room run returns to the room lobby; leaving the room is a separate choice.
    if (window.sentinelOnlineInRoom?.()) show("play");
  });
  // A shared room round cannot be paused by one window losing focus: the host would freeze
  // everyone's enemies. (The pause button still works.) Single player is unchanged.
  window.addEventListener("keydown", (e) => {
    if (!state.spectate || state.matchResult || !state.combat.over) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") cycleSpectator(-1);
    else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") cycleSpectator(1);
  });
  window.addEventListener("blur", () => {
    if (!inSharedRound()) setPaused(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !inSharedRound()) setPaused(true);
  });
  window.addEventListener("resize", layout, { passive: true });
  window.addEventListener("orientationchange", () => setTimeout(layout, 150), { passive: true });
  window.visualViewport?.addEventListener("resize", layout, { passive: true });
  window.visualViewport?.addEventListener("scroll", layout, { passive: true });
  window.sentinelGame = {
    state,
    input,
    /** Simulate `seconds` of holding "right" at a given display rate and return the final x. */
    simulate(hz, seconds, jitter = 0) {
      const wasRunning = running;
      cancelAnimationFrame(raf2);
      Object.assign(state, newState(), { countdown: 0 });
      input.override = { moveX: 1, moveY: 0 };
      running = true;
      paused = false;
      last3 = null;
      acc = 0;
      let t = 1e3;
      frame(t);
      cancelAnimationFrame(raf2);
      const n = Math.round(hz * seconds);
      for (let i = 0; i < n; i++) {
        t += 1e3 / hz * (1 + (jitter ? (Math.random() - 0.5) * jitter : 0));
        frame(t);
        cancelAnimationFrame(raf2);
      }
      input.override = null;
      const x = state.player.x;
      Object.assign(state, newState());
      running = wasRunning;
      last3 = null;
      acc = 0;
      if (running && !paused) kick();
      return x;
    }
  };
}
boot();
