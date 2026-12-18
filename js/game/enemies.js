// js/game/enemies.js
var TYPES = {
  scout: { hp: 2, points: 100, speed: 95, size: 1, range: 60, tell: 0.45, cool: 1.4, damage: 1 },
  soldier: { hp: 4, points: 250, speed: 70, size: 1.2, range: 380, tell: 0.6, cool: 2.6, damage: 1 },
  heavy: { hp: 10, points: 600, speed: 42, size: 1.65, range: 520, tell: 0.95, cool: 3.2, damage: 2 },
  boss: { hp: 60, points: 5e3, speed: 30, size: 2.6, range: 2e3, tell: 1, cool: 1.8, damage: 2 }
};
var P = WORLD.play;
var nextId = 1;
function makeEnemy(spec, wave) {
  const T = TYPES[spec.type];
  const top = spec.edge === "top";
  const x = top ? lerp(P.x0 + 80, P.x1 - 80, spec.pos) : WORLD.w + 60;
  const y = top ? P.y0 : lerp(P.y0, P.y1, spec.pos);
  const hp = T.hp * (1 + 0.08 * (wave - 1));
  return {
    size: (T.size - 1) * 22,
    stun: 0,
    id: nextId++,
    type: spec.type,
    x,
    y,
    px: x,
    py: y,
    hp,
    max: hp,
    born: 0,
    hurt: 0,
    speed: T.speed * Math.min(1.6, 1 + 0.03 * (wave - 1)),
    mode: "walk",
    t: 0,
    cool: 1,
    attack: null,
    turn: 0
  };
}
// Nearest living target for enemy `e`. `targets` is either one object (the player or a
// decoy, exactly as before) or an array of {x, y, out?} players; entries marked `out`
// (dead / spectating) and empty slots are skipped. Returns null when nobody is left.
function pickTarget(e, targets) {
  if (!Array.isArray(targets)) return targets || null;
  let best = null, bestD = Infinity;
  for (const t of targets) {
    if (!t || t.out) continue;
    const d = (t.x - e.x) ** 2 + (t.y - e.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}
// Guest side of a shared room: a mirror of one of the host's enemies (see online.js).
// `net` marks it as host-owned; `tx`/`ty` is the latest position the host reported.
function makeNetEnemy(d) {
  const T = TYPES[d.type];
  return {
    size: (T.size - 1) * 22,
    stun: d.stun,
    id: d.id,
    type: d.type,
    x: d.x,
    y: d.y,
    px: d.x,
    py: d.y,
    tx: d.x,
    ty: d.y,
    hp: d.hp,
    max: d.max,
    born: d.born,
    hurt: d.hurt,
    speed: T.speed,
    mode: d.mode,
    t: d.t,
    cool: 0,
    attack: d.attack,
    turn: 0,
    net: true
  };
}
// Guest side, once per fixed step: ease mirrored enemies toward the host's position and
// tick their timers so telegraphs/fades animate between 18 Hz snapshots. Keeps px/py
// one step behind x/y so the renderer's interpolation stays smooth.
function stepNetEnemies(list, dt) {
  const k = 1 - Math.exp(-20 * dt);
  for (const e of list) {
    e.px = e.x;
    e.py = e.y;
    if (e.tx !== void 0) {
      if (Math.hypot(e.tx - e.x, e.ty - e.y) > 160) {
        e.x = e.px = e.tx;
        e.y = e.py = e.ty;
      } else {
        e.x += (e.tx - e.x) * k;
        e.y += (e.ty - e.y) * k;
      }
    }
    e.born += dt;
    e.t += dt;
    e.hurt = Math.max(0, e.hurt - dt);
  }
}
var aim = (s, a) => Object.assign(s, { x2: s.x + Math.cos(a) * 1500, y2: s.y + Math.sin(a) * 1500 });
function plan(e, p) {
  const T = TYPES[e.type], d = Math.hypot(p.x - e.x, p.y - e.y);
  if (e.type === "boss") {
    const k = e.turn++ % 3, a = Math.atan2(p.y - e.y, p.x - e.x);
    if (k === 1) return { kind: "summon", x: e.x, y: e.y, r: 120 };
    if (k === 2) return { kind: "circle", x: e.x, y: e.y, r: 260 };
    return aim({ kind: "line", x: e.x, y: e.y, r: 20, a0: a - 0.45, a1: a + 0.45 }, a - 0.45);
  }
  if (e.type === "scout") return { kind: "circle", x: p.x, y: p.y, r: 46 };
  if (e.type === "soldier") {
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    return { kind: "line", x: e.x, y: e.y, x2: e.x + Math.cos(a) * 1500, y2: e.y + Math.sin(a) * 1500, r: 14 };
  }
  return d < 150 ? { kind: "circle", x: e.x, y: e.y, r: 160 } : { kind: "circle", x: p.x, y: p.y, r: 80 };
}
// `targets`: a single player/decoy object, or an array of players (see pickTarget).
function updateEnemies(list, targets, dt, strikes) {
  const born = [];
  for (const e of list) {
    const T = TYPES[e.type];
    e.px = e.x;
    e.py = e.y;
    e.born += dt;
    e.t += dt;
    e.hurt = Math.max(0, e.hurt - dt);
    e.cool = Math.max(0, e.cool - dt);
    const onScreen = e.x < P.x1;
    if (e.stun > 0) {
      e.stun -= dt;
      e.mode = "walk";
      e.attack = null;
      continue;
    }
    const player = pickTarget(e, targets);
    if (!player) continue;
    const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.mode === "walk") {
      if (onScreen && d <= T.range && e.cool <= 0) {
        e.mode = "tell";
        e.t = 0;
        e.attack = plan(e, player);
      } else if (d > (e.type === "boss" ? 330 : e.type === "soldier" ? T.range * 0.85 : 45) || !onScreen) {
        e.x += dx / d * e.speed * dt;
        e.y = clamp(e.y + dy / d * e.speed * dt, P.y0, P.y1);
      }
    } else if (e.mode === "tell" && e.t >= T.tell) {
      e.mode = "fire";
      e.t = 0;
      if (e.attack.kind === "summon") for (const pos of [0.15, 0.5, 0.85]) born.push(makeEnemy({ type: "scout", edge: "right", pos }, 1));
      else if (e.attack.a0 === void 0) strikes.push({ ...e.attack, damage: T.damage, src: e });
    } else if (e.mode === "fire" && e.attack.a0 !== void 0 && e.t < 0.9) {
      const s = e.attack;
      strikes.push({ ...aim(s, lerp(s.a0, s.a1, e.t / 0.9)), damage: T.damage, src: e });
    } else if (e.mode === "fire" && e.t >= 0.18) {
      e.mode = "walk";
      e.cool = T.cool;
      e.attack = null;
    }
  }
  list.push(...born);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (d < 44) {
      const k = (44 - d) / d * 0.25;
      a.x -= dx * k;
      b.x += dx * k;
      a.y = clamp(a.y - dy * k, P.y0, P.y1);
      b.y = clamp(b.y + dy * k, P.y0, P.y1);
    }
  }
}
function shapePath(ctx2, a) {
  ctx2.beginPath();
  if (a.kind !== "line") ctx2.ellipse(a.x, a.y, a.r, a.r * 0.6, 0, 0, Math.PI * 2);
  else {
    ctx2.moveTo(a.x, a.y - 30);
    ctx2.lineTo(a.x2, a.y2 - 30);
  }
}
function drawTelegraph(ctx2, e) {
  const a = e.attack;
  if (!a) return;
  ctx2.save();
  shapePath(ctx2, a);
  if (e.mode === "tell") {
    ctx2.strokeStyle = "#ff4252";
    ctx2.lineWidth = 3;
    ctx2.setLineDash([12, 8]);
    ctx2.stroke();
    if (a.a1 !== void 0) {
      const end = aim({ ...a }, a.a1);
      shapePath(ctx2, end);
      ctx2.stroke();
    }
    if (a.kind !== "line") {
      ctx2.globalAlpha = 0.25 * e.t / TYPES[e.type].tell;
      ctx2.fillStyle = "#ff4252";
      ctx2.fill();
    }
  } else if (a.kind === "line") {
    ctx2.strokeStyle = "#ffd08a";
    ctx2.lineWidth = a.r;
    ctx2.stroke();
  } else {
    ctx2.fillStyle = "rgba(255,190,110,.6)";
    ctx2.fill();
  }
  ctx2.restore();
}
function drawEnemy(ctx2, e, alpha, time) {
  const T = TYPES[e.type];
  const x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha), s = T.size * depthScale(y);
  const step2 = e.mode === "walk" ? Math.sin(time * 0.012 + e.id) * 5 : 0;
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.globalAlpha = clamp(e.born * 2, 0, 1);
  ctx2.fillStyle = "rgba(0,0,0,.35)";
  ctx2.beginPath();
  ctx2.ellipse(0, 0, 28 * s, 8 * s, 0, 0, 7);
  ctx2.fill();
  ctx2.scale(s, s);
  ctx2.strokeStyle = "#3f8f8a";
  ctx2.lineWidth = 6;
  ctx2.lineJoin = "round";
  for (const [hip, foot, lift] of [[-14, -28, step2], [0, 4, -step2], [14, 28, step2]]) {
    ctx2.beginPath();
    ctx2.moveTo(hip, -36);
    ctx2.lineTo(foot * 1.1, -22);
    ctx2.lineTo(foot, Math.min(0, lift));
    ctx2.stroke();
  }
  ctx2.fillStyle = e.hurt > 0 ? "#fff" : e.type === "boss" ? "#5c2430" : e.type === "heavy" ? "#7d3f2c" : "#a65a3a";
  ctx2.beginPath();
  ctx2.ellipse(0, -46, 26, 17, 0, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.fillStyle = e.mode === "tell" ? "#ff4252" : "#ffc14d";
  ctx2.fillRect(-18, -50, 24, 6);
  if (e.type === "soldier") {
    ctx2.fillStyle = "#d8d2c4";
    ctx2.fillRect(-6, -74, 8, 14);
    ctx2.fillRect(-22, -74, 24, 7);
  }
  if (e.type === "heavy") {
    ctx2.fillStyle = "#4d2a22";
    ctx2.fillRect(-34, -68, 18, 14);
    ctx2.fillRect(16, -68, 18, 14);
  }
  if (e.type === "boss") {
    ctx2.fillStyle = "#d8d2c4";
    for (const i of [-24, -4, 16]) {
      ctx2.beginPath();
      ctx2.moveTo(i, -60);
      ctx2.lineTo(i + 5, -82);
      ctx2.lineTo(i + 10, -60);
      ctx2.fill();
    }
  }
  if (e.hp < e.max) {
    ctx2.fillStyle = "#111";
    ctx2.fillRect(-22, -86, 44, 5);
    ctx2.fillStyle = "#6fe0a0";
    ctx2.fillRect(-22, -86, 44 * clamp(e.hp / e.max, 0, 1), 5);
  }
  ctx2.restore();
}
