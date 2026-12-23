// js/game/combat.js
var INVULN = 1.2;
function createCombat(mode = "classic") {
  const max = mode === "hardcore" ? 1 : 3;
  return {
    mode,
    max,
    hearts: max,
    inv: 0,
    points: 0,
    alive: 0,
    combo: 1,
    streak: 0,
    maxCombo: 1,
    kills: 0,
    cleared: 0,
    hitThisWave: false,
    noDamageWave: false,
    parts: { kill: 0, wave: 0 },
    pickups: [],
    sparks: pool(120),
    nums: pool(32),
    shield: 0,
    double: 0,
    stop: 0,
    red: 0,
    bosses: 0,
    over: false,
    overT: 0,
    result: null
  };
}
var total = (c) => Math.floor((c.points + Math.floor(c.alive) * 10) * (c.mode === "hardcore" ? 2 : 1));
// `by` = who landed the hit: "host" (also single player) or a guest's peer id. A guest's
// mirrored enemy (`e.net`) is never damaged locally: the hit goes to the host, which owns the
// enemy, and only the host's snapshots/kill messages change it. Feedback (flash, number, sound)
// still plays right away so combat feels instant.
function hit(state2, e, dmg, ult = false, by = "host") {
  if (e.net) window.sentinelOnlineSendHit?.(e.id, dmg, ult);
  else {
    e.hp -= dmg;
    e.byUlt = ult;
    e.lastHitBy = by;
  }
  e.hurt = 0.1;
  if (by === "host") state2.combat.stop = 0.05;
  burst(state2, e.x, e.y - 40, "#ffc14d", 3);
  popup(state2, e.x, e.y - 80, Math.max(1, Math.round(dmg * 10)));
  sfx("hit");
}
// Score one kill for the local player (combo, streak, points, ultimate charge).
// Single player / host kills come from reap(); a guest's kills arrive as `kill` messages from the host.
function creditKill(state2, type, byUlt = false, base = TYPES[type].points) {
  const c = state2.combat;
  if (c.over) return;
  const gain = base * c.combo * (c.double > 0 ? 2 : 1);
  if (type === "boss") c.bosses++;
  c.points += gain;
  c.parts.kill += gain;
  c.kills++;
  c.streak++;
  c.combo = Math.min(5, 1 + Math.floor(c.streak / 5));
  c.maxCombo = Math.max(c.maxCombo, c.combo);
  if (!byUlt) state2.ult = Math.min(100, state2.ult + 8);
}
function reap(state2) {
  let live = 0;
  for (const e of state2.enemies) {
    // `e.net` = a guest's mirror of a host-owned enemy: only the host's snapshots
    // can remove it, so local hits must not reap it (or score it) here.
    if (e.hp > 0 || e.net) {
      state2.enemies[live++] = e;
      continue;
    }
    burst(state2, e.x, e.y - 40, "#ff8a4d", 10);
    if (e.type === "boss") sfx("boom");
    if (e.type === "boss") {
      state2.shake = 1;
      burst(state2, e.x, e.y - 80, "#ff8a4d", 60);
    }
    // Room host: tell everyone who got the kill. Whoever landed the last hit is credited;
    // only the host's own kills score here, guests score theirs when the message arrives.
    const by = e.lastHitBy || "host";
    window.sentinelOnlineSendKill?.(e.id, by, e.type, TYPES[e.type].points, !!e.byUlt);
    if (by === "host") creditKill(state2, e.type, e.byUlt);
  }
  state2.enemies.length = live;
}
function touches(h, p) {
  if (h.kind === "circle") return ((p.x - h.x) / h.r) ** 2 + ((p.y - h.y) / (h.r * 0.6)) ** 2 <= 1;
  const vx = h.x2 - h.x, vy = h.y2 - h.y;
  const t = Math.max(0, Math.min(1, ((p.x - h.x) * vx + (p.y - h.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(p.x - h.x - vx * t, p.y - h.y - vy * t) <= h.r / 2 + 18;
}
// The local player takes `damage` from an enemy strike. Used for strikes the local simulation
// found (single player / host) and for `damage` notices the host sends a guest.
// Returns false (ignored: invulnerable/shielded), true (hurt or ward spent) or "dead".
function takeBlow(state2, damage) {
  const c = state2.combat;
  if (c.over || c.inv > 0 || c.shield > 0) return false;
  if (state2.ward > 0) {
    state2.ward--;
    c.inv = 0.6;
    sfx("shield");
    return true;
  }
  c.hearts = Math.max(0, c.hearts - damage);
  c.inv = INVULN;
  c.stop = 0.06;
  c.red = 1;
  sfx("hurt");
  c.combo = 1;
  c.streak = 0;
  c.hitThisWave = true;
  state2.shake = Math.max(state2.shake, 0.6);
  state2.ult = Math.min(100, state2.ult + 10);
  if (!c.hearts) {
    endRun(state2);
    return "dead";
  }
  return true;
}
// Host only: apply a hit a guest reported (online.js validates the packet first).
function applyRemoteHit(state2, id, dmg, ult, by) {
  const e = state2.enemies.find((n) => n.id === id);
  if (e && !e.net && e.hp > 0) hit(state2, e, dmg, ult, by);
}
// Host only: apply a guest's stun / knockback to an enemy (bosses are immune, as for local casts).
function applyRemoteControl(state2, id, stun, dx, dy) {
  const e = state2.enemies.find((n) => n.id === id);
  if (!e || e.net || e.hp <= 0 || e.type === "boss") return;
  if (stun > 0) e.stun = Math.max(e.stun, stun);
  if (dx || dy) {
    e.x += dx;
    e.y = clamp(e.y + dy, WORLD.play.y0, WORLD.play.y1);
  }
}
function updateCombat(state2, dt) {
  const c = state2.combat, w = state2.waves;
  c.alive += dt;
  c.inv = Math.max(0, c.inv - dt);
  c.red = Math.max(0, c.red - dt * 2);
  updatePickups(state2, dt);
  if (state2.reflect > 0) {
    for (const h of state2.strikes) if (h.kind === "line" && touches(h, state2.player)) hit(state2, h.src, 1);
  }
  if (c.inv <= 0 && c.shield <= 0) {
    const blow = state2.strikes.find((h) => touches(h, state2.player));
    if (blow && takeBlow(state2, blow.damage) === "dead") return;
  }
  if (c.shield > 0 && state2.strikes.some((h) => touches(h, state2.player))) sfx("shield");
  if (w.n > c.cleared && !w.queue.length && !state2.enemies.length) {
    const bonus = w.n * 500 + (c.hitThisWave ? 0 : 1e3);
    c.points += bonus;
    c.parts.wave += bonus;
    c.cleared = w.n;
    c.noDamageWave ||= !c.hitThisWave;
    c.hitThisWave = false;
    dropPickup(state2);
  }
}
function endRun(state2) {
  const c = state2.combat;
  if (c.over) return;
  c.over = true;
  sfx("over");
  // In a room a fallen player can still be revived, so the run is saved only when it really ends.
  if (!window.sentinelOnlineIsHost?.() && !window.sentinelOnlineIsGuest?.()) recordRun(state2);
}
function recordRun(state2) {
  const c = state2.combat;
  if (!c.over || c.result) return;
  c.result = addRun({
    name: state2.playerName,
    hero: state2.hero,
    mode: c.mode,
    wave: state2.waves.n,
    score: total(c),
    kills: c.kills,
    bosses: c.bosses,
    maxCombo: c.maxCombo,
    noDamageWave: c.noDamageWave,
    seed: state2.waves.seed
  });
}
function drawHud(ctx2, state2) {
  const c = state2.combat;
  ctx2.save();
  const text = (s, x, y, size, color = "#fff", align = "center") => {
    ctx2.font = `bold ${size}px system-ui, sans-serif`;
    ctx2.textAlign = align;
    ctx2.lineWidth = 4;
    ctx2.strokeStyle = "rgba(0,0,0,.7)";
    ctx2.strokeText(s, x, y);
    ctx2.fillStyle = color;
    ctx2.fillText(s, x, y);
  };
  for (let i = 0; i < c.max; i++) text(i < c.hearts ? "♥" : "♡", 36 + i * 44, 52, 44, "#ff5266");
  text(`${total(c).toLocaleString()}`, 640, 48, 36);
  text(`Wave ${Math.max(1, state2.waves.n)}   Combo x${c.combo}`, 640, 80, 22, "#ffd36b");
  ctx2.fillStyle = "rgba(0,0,0,.6)";
  ctx2.fillRect(24, 68, 220, 14);
  ctx2.fillStyle = state2.ult >= 100 ? "#ffd36b" : "#4fb3ff";
  ctx2.fillRect(26, 70, 216 * state2.ult / 100, 10);
  if (c.red > 0) {
    ctx2.strokeStyle = `rgba(255,40,60,${c.red * 0.6})`;
    ctx2.lineWidth = 50;
    ctx2.strokeRect(0, 0, 1280, 720);
  }
  if (c.shield > 0) text(`Shield ${Math.ceil(c.shield)}s`, 24, 112, 20, "#6fe0a0", "left");
  if (c.double > 0) text(`Score x2 ${Math.ceil(c.double)}s`, 24, 138, 20, "#ffd36b", "left");
  if (!c.over) {
    const kit = HEROES[state2.hero].kit;
    const keys = ["ability1", "ability2"].map((k, i) => `${"KL"[i]} ${kit[i]}: ${state2.cd[k] > 0 ? state2.cd[k].toFixed(1) + "s" : "ready"}`);
    keys.push(`Space ${kit[2]}: ${state2.ult >= 100 ? "ready" : Math.floor(state2.ult) + "%"}`);
    text(keys.join("    "), 24, 700, 18, "#fff", "left");
  }
  if (c.over && state2.spectate && !state2.matchResult) {
    text(state2.spectate.name ? `Spectating: ${state2.spectate.name}` : "Waiting for the match result...", 640, 130, 28, "#d7f4ff");
    text("You are out. If a teammate survives this wave, you come back.", 640, 160, 18, "#aab3c2");
  }
  if (state2.countdown > 0) text(state2.countdown > 0.6 ? `${Math.ceil((state2.countdown - 0.6) / 0.8)}` : "Assemble!", 640, 300, 90, "#ffd36b");
  ctx2.restore();
}
