// js/game/heroes.js
var SOUND = { beam: "laser", sweep: "laser", seek: "laser", chain: "zap", nova: "zap", blink: "teleport", decoy: "teleport", mimic: "teleport", guard: "shield", ward: "shield", arc: "swing", dash: "swing", leap: "swing", shot: "throw", ring: "throw", pull: "throw", burst: "boom" };
var spare = [];
var HEROES = {
  cyclops: {
    name: "Cyclo",
    team: "Lamplighters",
    stats: { speed: 2, damage: 4, range: 5, cooldown: 3 },
    color: "#2f7f86",
    hi: "#ffe9a6",
    aura: "#ffd36b",
    kit: ["Optic Blast", "Ricochet", "Visor Off"],
    cds: [0.45, 4, 5],
    attack: { type: "beam", len: 460, w: 14, dmg: 1 },
    a1: { type: "beam", len: 1400, w: 46, dmg: 4 },
    a2: { type: "shot", speed: 700, dmg: 2, bounce: 4, pierce: true, life: 2 },
    ult: { type: "sweep", len: 1400, w: 40, dmg: 10, life: 1.2 }
  },
  beast: {
    name: "Beastly",
    team: "Wildwood",
    stats: { speed: 4, damage: 3, range: 1, cooldown: 4 },
    color: "#4f7a34",
    hi: "#c4e86b",
    aura: "#8fdc5a",
    kit: ["Pounce", "Roar", "Feral"],
    cds: [0.24, 4, 6],
    attack: { type: "arc", r: 100, dmg: 1 },
    a1: { type: "leap", r: 130, dmg: 2, stun: 1.5 },
    a2: { type: "burst", r: 200, dmg: 1, push: 140 },
    ult: { type: "buff", key: "haste", life: 6 }
  },
  captain: {
    name: "Captain Harbor",
    team: "Dockside",
    stats: { speed: 4, damage: 3, range: 3, cooldown: 3 },
    color: "#e07a2f",
    hi: "#8fe3ff",
    aura: "#4fd1c5",
    kit: ["Wing Dive", "Shield Block", "Wing Burst"],
    cds: [0.7, 4, 7],
    attack: { type: "shot", speed: 650, dmg: 2, back: 0.38, pierce: true, life: 1 },
    a1: { type: "dash", time: 0.4, dmg: 3 },
    a2: { type: "guard", life: 2 },
    ult: { type: "burst", r: 420, dmg: 12, push: 170 }
  },
  gambit: {
    name: "Gambler",
    team: "Tinkers",
    stats: { speed: 3, damage: 3, range: 4, cooldown: 3 },
    color: "#7b4bb3",
    hi: "#ffb347",
    aura: "#ff9f43",
    kit: ["Charged Card", "52 Pickup", "Full Charge"],
    cds: [0.5, 4, 6],
    attack: { type: "shot", speed: 620, dmg: 0.8, fan: 3, blast: 45, life: 0.8 },
    a1: { type: "shot", speed: 450, dmg: 4, fuse: 1, blast: 130, life: 1 },
    a2: { type: "ring", n: 16, speed: 480, dmg: 2, life: 0.7 },
    ult: { type: "buff", key: "explode", life: 8 }
  },
  mystique: {
    name: "Mystic",
    team: "Stagehands",
    stats: { speed: 4, damage: 3, range: 2, cooldown: 3 },
    color: "#8a2f55",
    hi: "#ffd1e1",
    aura: "#ffd1e1",
    kit: ["Spin Kick", "Shapeshift", "Perfect Disguise"],
    cds: [0.3, 9, 7],
    attack: { type: "arc", r: 105, dmg: 1 },
    a1: { type: "leap", r: 120, dmg: 3, stun: 1 },
    a2: { type: "decoy", life: 5 },
    ult: { type: "disguise", life: 6 }
  },
  nightcrawler: {
    name: "Night Courier",
    team: "Couriers",
    stats: { speed: 5, damage: 3, range: 1, cooldown: 4 },
    color: "#c9a227",
    hi: "#fff4c2",
    aura: "#fff4c2",
    kit: ["Teleport Strike", "Swap", "Bamf Barrage"],
    cds: [0.22, 3, 6],
    attack: { type: "arc", r: 95, dmg: 1 },
    a1: { type: "blink", dmg: 2 },
    a2: { type: "blink", dmg: 3, swap: true },
    ult: { type: "blink", dmg: 7, n: 5 }
  },
  yelena: {
    name: "Yel Tempo",
    team: "Buskers",
    stats: { speed: 4, damage: 4, range: 1, cooldown: 4 },
    color: "#20605a",
    hi: "#ff8fab",
    aura: "#ff8fab",
    kit: ["Sidearms", "Widow's Bite", "Red Room"],
    cds: [0.18, 4, 6],
    attack: { type: "arc", r: 95, dmg: 0.7 },
    a1: { type: "shot", speed: 900, dmg: 2, fan: 2, life: 0.9 },
    a2: { type: "chain", n: 1, dmg: 2, stun: 2.5 },
    ult: { type: "buff", key: "spin", life: 4 }
  },
  shangchi: {
    name: "Shang Riptide",
    team: "Swimmers",
    stats: { speed: 3, damage: 3, range: 3, cooldown: 3 },
    color: "#1d5fa8",
    hi: "#a8ecff",
    aura: "#a8ecff",
    kit: ["Ring Volley", "Ring Guard", "Ten Rings"],
    cds: [0.3, 4, 8],
    attack: { type: "arc", r: 120, dmg: 1 },
    a1: { type: "shot", speed: 620, dmg: 0.6, fan: 10, back: 0.45, pierce: true, life: 1 },
    a2: { type: "guard", life: 2.5 },
    ult: { type: "ring", n: 10, speed: 560, dmg: 9, back: 0.7, pierce: true, life: 1.6 }
  },
  mrfantastic: {
    name: "Mr. Stretch",
    team: "Anglers",
    stats: { speed: 2, damage: 3, range: 5, cooldown: 3 },
    color: "#55703a",
    hi: "#f2f0d8",
    aura: "#f2f0d8",
    kit: ["Stretch Grab", "Elastic Shield", "Giant Snare"],
    cds: [0.45, 4, 7],
    attack: { type: "beam", len: 340, w: 14, dmg: 1 },
    a1: { type: "pull", dmg: 1 },
    a2: { type: "guard", life: 2 },
    ult: { type: "burst", r: 480, dmg: 7, stun: 3 }
  },
  thor: {
    name: "Thunder Quarry",
    team: "Miners",
    stats: { speed: 2, damage: 5, range: 3, cooldown: 2 },
    color: "#6e5f54",
    hi: "#ffb703",
    aura: "#ffb703",
    kit: ["Lightning", "Stormbreaker", "Odinforce"],
    cds: [0.5, 5, 6],
    attack: { type: "arc", r: 135, dmg: 2 },
    a1: { type: "chain", n: 4, dmg: 3 },
    a2: { type: "shot", speed: 640, dmg: 3, back: 0.55, pierce: true, life: 1.4 },
    ult: { type: "nova", dmg: 14, stun: 1.5 }
  },
  steve: {
    name: "Stevie Crumb",
    team: "Bakers",
    stats: { speed: 2, damage: 5, range: 3, cooldown: 2 },
    color: "#b5653b",
    hi: "#fff1d6",
    aura: "#fff1d6",
    kit: ["Mjolnir", "Soldier Charge", "Borrowed Thunder"],
    cds: [0.5, 5, 6],
    attack: { type: "arc", r: 130, dmg: 2 },
    a1: { type: "shot", speed: 640, dmg: 3, back: 0.5, pierce: true, life: 1.2 },
    a2: { type: "dash", time: 0.35, dmg: 3 },
    ult: { type: "buff", key: "rain", life: 6 }
  }
};
var chosen = { id: "cyclops" };
var speedOf = (h) => 330 * (0.7 + 0.1 * h.stats.speed);
var cdOf = (h) => ({ attack: h.cds[0] * (1.3 - 0.1 * h.stats.cooldown), ability1: h.cds[1] * (1.3 - 0.1 * h.stats.cooldown), ability2: h.cds[2] * (1.3 - 0.1 * h.stats.cooldown) });
var dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function nearest(list, p) {
  let best, min = Infinity;
  for (const e of list) {
    const d = e.x < WORLD.w ? dist(e, p) : Infinity;
    if (d < min) {
      min = d;
      best = e;
    }
  }
  return best;
}
var power = (s, d) => d * (0.7 + 0.1 * HEROES[s.hero].stats.damage);
// Stun / knockback on enemy `e`. A guest's mirrored enemy (`e.net`) belongs to the host, so the
// request goes there as a `control` message ({ stun, dx, dy }); everywhere else it applies directly.
function relayControl(e, stun, dx = 0, dy = 0) {
  if (e.net) return window.sentinelOnlineSendControl?.(e.id, stun || 0, dx, dy);
  if (stun) e.stun = stun;
  if (dx || dy) {
    e.x += dx;
    e.y = clamp(e.y + dy, WORLD.play.y0, WORLD.play.y1);
  }
}
function area(s, at, r, dmg, o = {}) {
  for (const e of s.enemies) if (dist(e, at) <= r + e.size) {
    hit(s, e, dmg, o.ult);
    if (e.type === "boss") continue;
    let dx = 0, dy = 0;
    if (o.push) {
      const d = dist(e, at) || 1;
      dx = (e.x - at.x) / d * o.push;
      dy = (e.y - at.y) / d * o.push;
    }
    if (o.stun || o.push) relayControl(e, o.stun, dx, dy);
  }
}
function beam(s, a, angle, dmg, seen, ult) {
  const p = s.player, cos = Math.cos(angle), sin = Math.sin(angle);
  for (const e of s.enemies) {
    const dx = e.x - p.x, dy = e.y - p.y, along = dx * cos + dy * sin;
    if (seen.has(e) || along < 0 || along > a.len || Math.abs(dy * cos - dx * sin) > a.w / 2 + e.size) continue;
    seen.add(e);
    hit(s, e, dmg, ult);
  }
  s.effects.push({ type: "beam", x: p.x, y: p.y, angle, len: a.len, w: a.w, color: HEROES[s.hero].hi, t: 0, life: 0.14 });
}
function shoot(s, a, angle, from = s.player) {
  const o = spare.pop() || { seen: /* @__PURE__ */ new Set() };
  o.seen.clear();
  o.a = a;
  o.x = from.x;
  o.y = from.y;
  o.vx = Math.cos(angle) * a.speed;
  o.vy = Math.sin(angle) * a.speed;
  o.t = 0;
  o.bounce = a.bounce || 0;
  o.returning = false;
  s.shots.push(o);
}
function cast(s, a, ult = false) {
  const p = s.player, h = HEROES[s.hero], dmg = power(s, a.dmg || 0);
  p.swing = 0.18;
  sfx(SOUND[a.type]);
  if (a.type === "beam") beam(s, a, p.face, dmg, /* @__PURE__ */ new Set(), ult);
  if (a.type === "sweep") s.sweep = { a, t: 0, start: p.face, dmg, seen: /* @__PURE__ */ new Set() };
  if (a.type === "shot") for (let i = 0; i < (a.fan || 1); i++) shoot(s, a, p.face + (i - ((a.fan || 1) - 1) / 2) * 0.22);
  if (a.type === "ring") for (let i = 0; i < a.n; i++) shoot(s, a, i / a.n * Math.PI * 2);
  if (a.type === "arc") {
    for (const e of s.enemies) if (dist(e, p) <= a.r + e.size && Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - p.face) > 0.2) hit(s, e, dmg);
    s.effects.push({ type: "slash", x: p.x, y: p.y, angle: p.face, t: 0, life: 0.2, color: h.hi, scale: 1 });
  }
  if (a.type === "burst") {
    area(s, p, a.r, dmg, { ...a, ult });
    s.effects.push({ type: "pulse", x: p.x, y: p.y, t: 0, life: 0.55, color: h.hi });
    s.shake = 0.3;
  }
  if (a.type === "dash" || a.type === "leap") {
    p.dashT = a.time || 0.2;
    p.dashDir = p.face;
    s.dash = { a, dmg, seen: /* @__PURE__ */ new Set() };
  }
  if (a.type === "guard") s.combat.shield = s.reflect = a.life;
  if (a.type === "buff") s[a.key] = a.life;
  if (a.type === "seek") [...s.enemies].sort((m, n) => dist(m, p) - dist(n, p)).slice(0, a.n).forEach((e) => {
    hit(s, e, dmg, true);
    burst(s, e.x, e.y - 40, h.hi, 14);
    s.effects.push({ type: "beam", x: p.x, y: p.y, angle: Math.atan2(e.y - p.y, e.x - p.x), len: dist(e, p), w: 6, color: h.hi, t: 0, life: 0.4 });
  });
  if (a.type === "decoy") s.decoy = { x: p.x, y: p.y, t: a.life };
  if (a.type === "ward") s.ward = a.n;
  if (a.type === "disguise") s.combat.shield = s.haste = a.life;
  if (a.type === "nova") {
    area(s, p, 2e3, dmg, { ult, stun: a.stun });
    s.effects.push({ type: "ultimate", x: p.x, y: p.y, t: 0, life: 0.9, color: h.hi });
  }
  if (a.type === "pull") {
    const e = nearest(s.enemies, p);
    if (e) {
      if (e.type !== "boss") {
        const nx = clamp(p.x + Math.cos(p.face) * 70, WORLD.play.x0, WORLD.play.x1);
        if (e.net) relayControl(e, 1, nx - e.x, p.y - e.y);
        else {
          e.x = nx;
          e.y = p.y;
          e.stun = 1;
        }
      }
      hit(s, e, dmg);
    }
  }
  if (a.type === "chain" || a.type === "blink") {
    let from = p;
    const done = /* @__PURE__ */ new Set();
    for (let i = 0; i < (a.n || 1); i++) {
      const e = nearest(s.enemies.filter((n) => !done.has(n)), from);
      if (!e) break;
      done.add(e);
      hit(s, e, dmg, ult);
      if (a.stun && e.type !== "boss") relayControl(e, a.stun);
      if (a.type === "chain") s.effects.push({ type: "beam", x: from.x, y: from.y, angle: Math.atan2(e.y - from.y, e.x - from.x), len: dist(e, from), w: 7, color: h.hi, t: 0, life: 0.3 });
      else {
        const old = { x: p.x, y: p.y };
        burst(s, p.x, p.y - 30, h.hi, 10);
        p.x = p.px = clamp(e.x + (e.x > p.x ? 55 : -55), WORLD.play.x0, WORLD.play.x1);
        p.y = p.py = e.y;
        if (a.swap && e.type !== "boss") {
          if (e.net) relayControl(e, 0, old.x - e.x, old.y - e.y);
          else Object.assign(e, { x: old.x, y: old.y, px: old.x, py: old.y });
        }
        s.combat.inv = Math.max(s.combat.inv, 0.4);
      }
      from = e;
    }
  }
  reap(s);
}
function updateHero(s, dt) {
  const p = s.player;
  p.swing = Math.max(0, p.swing - dt);
  for (const k of ["haste", "explode", "reflect", "mimic", "spin", "rain"]) s[k] = Math.max(0, (s[k] || 0) - dt);
  if (s.decoy && (s.decoy.t -= dt) <= 0) s.decoy = null;
  s.pulse = (s.pulse || 0) - dt;
  if ((s.spin > 0 || s.rain > 0) && s.pulse <= 0) {
    s.pulse = s.spin > 0 ? 0.25 : 0.4;
    const at = s.spin > 0 ? p : s.enemies[Math.floor(Math.random() * s.enemies.length)];
    if (at) {
      area(s, at, s.spin > 0 ? 120 : 80, power(s, s.spin > 0 ? 1 : 4), { ult: true });
      burst(s, at.x, at.y - 30, HEROES[s.hero].hi, 12);
    }
  }
  if (s.sweep) {
    const w = s.sweep;
    w.t += dt;
    beam(s, w.a, w.start + w.t / w.a.life * Math.PI * 2, w.dmg, w.seen, true);
    if (w.t >= w.a.life) s.sweep = null;
  }
  if (s.dash) {
    const d = s.dash;
    if (d.a.type === "dash") {
      for (const e of s.enemies) if (!d.seen.has(e) && dist(e, p) < 60 + e.size) {
        d.seen.add(e);
        hit(s, e, d.dmg);
      }
    }
    if (p.dashT <= 0) {
      if (d.a.type === "leap") {
        area(s, p, d.a.r, d.dmg, d.a);
        s.shake = 0.5;
        sfx("boom");
        burst(s, p.x, p.y, HEROES[s.hero].hi, 16);
      }
      s.dash = null;
    }
  }
  let live = 0;
  for (const o of s.shots) {
    if (stepShot(s, o, dt)) s.shots[live++] = o;
    else spare.push(o);
  }
  s.shots.length = live;
  reap(s);
}
function stepShot(s, o, dt) {
  const p = s.player;
  const a = o.a;
  o.t += dt;
  if (a.back && o.t > a.back) {
    const d = dist(p, o) || 1;
    o.vx = (p.x - o.x) / d * a.speed;
    o.vy = (p.y - o.y) / d * a.speed;
    if (!o.returning) {
      o.returning = true;
      o.seen.clear();
    }
    if (d < 30) return false;
  }
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  if (o.bounce > 0) {
    const P3 = WORLD.play;
    if (o.x < P3.x0 || o.x > P3.x1) {
      o.vx *= -1;
      o.x = clamp(o.x, P3.x0, P3.x1);
      o.bounce--;
      o.seen.clear();
    }
    if (o.y < P3.y0 || o.y > P3.y1) {
      o.vy *= -1;
      o.y = clamp(o.y, P3.y0, P3.y1);
      o.bounce--;
      o.seen.clear();
    }
  }
  let e;
  for (const n of s.enemies) if (!o.seen.has(n) && dist(n, o) < 22 + n.size) {
    e = n;
    break;
  }
  const boom = a.blast && (e || o.t >= a.fuse) || s.explode > 0 && e;
  if (boom) {
    area(s, o, a.blast || 90, power(s, a.dmg));
    burst(s, o.x, o.y - 30, "#ff9f43", 14);
    return false;
  }
  if (e) {
    o.seen.add(e);
    hit(s, e, power(s, a.dmg));
    if (!a.pierce) return false;
  }
  return a.back ? o.t < 3 : o.t < a.life;
}
function drawShots(ctx2, s) {
  for (const o of s.shots) {
    const h = HEROES[s.hero];
    ctx2.save();
    ctx2.translate(o.x, o.y - 30);
    ctx2.rotate(o.t * 14);
    ctx2.strokeStyle = s.explode > 0 || o.a.blast ? "#ff6b35" : h.hi;
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    const r = s.hero === "shangchi" ? 10 : o.a.back ? 18 : 10;
    if (s.hero === "shangchi") ctx2.arc(0, 0, r, 0, 7);
    else for (let i = 0; i < 6; i++) ctx2.lineTo(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r);
    ctx2.closePath();
    ctx2.stroke();
    if (s.hero === "gambit") for (let i = 0; i < 6; i++) ctx2.strokeRect(Math.cos(i * 1.047) * 13 - 2, Math.sin(i * 1.047) * 13 - 2, 4, 4);
    ctx2.restore();
  }
}
function drawHero(ctx2, s, x, y, time, aura) {
  const h = s.skin ? { ...HEROES[s.hero], color: s.skin } : HEROES[s.hero], p = s.player, id = s.hero;
  const run = Math.hypot(p.vx, p.vy) > 30, step2 = run ? Math.sin(time * 0.016) * 9 : 0, bob = run ? 0 : Math.sin(time * 4e-3) * 2;
  const hurt = s.combat.inv > 0.9, side = Math.cos(p.face) < 0 ? -1 : 1, k = depthScale(y);
  const box = (c, ...r) => {
    ctx2.fillStyle = hurt ? "#fff" : c;
    ctx2.fillRect(...r);
  };
  const dot = (c, cx, cy, r) => {
    ctx2.fillStyle = hurt ? "#fff" : c;
    ctx2.beginPath();
    ctx2.arc(cx, cy, r, 0, 7);
    ctx2.fill();
  };
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(k, k);
  ctx2.strokeStyle = aura;
  ctx2.lineWidth = s.haste > 0 || s.explode > 0 ? 7 : 3;
  ctx2.beginPath();
  ctx2.ellipse(0, 0, 30, 10, 0, 0, 7);
  ctx2.stroke();
  ctx2.scale(side, 1);
  ctx2.translate(0, bob);
  box("#2b2f3d", -11 + step2, -24, 9, 24);
  box("#2b2f3d", 2 - step2, -24, 9, 24);
  const reach = p.swing > 0 ? 12 : 0;
  if (id === "cyclops") {
    ctx2.fillStyle = hurt ? "#fff" : h.color;
    ctx2.beginPath();
    ctx2.moveTo(-18, -14);
    ctx2.lineTo(0, -82);
    ctx2.lineTo(18, -14);
    ctx2.fill();
    dot("#e8c4a0", 3, -62, 8);
    box("#8a6a45", 17 + reach, -78, 4, 68);
    dot(h.hi, 19 + reach, -82, 9);
  } else if (id === "beast") {
    box("#6b4a2b", -20, -62, 40, 40);
    box(h.color, -20, -50, 40, 7);
    dot("#c99a72", 0, -72, 12);
    dot(h.hi, -6, -85, 6);
    dot(h.hi, 6, -87, 6);
    dot("#8b6238", -24 - reach / 2, -38, 11);
    dot("#8b6238", 24 + reach, -40, 11);
  } else if (id === "captain") {
    box("#59636e", -22, -60, 9, 28);
    box(h.color, -14, -62, 28, 40);
    dot("#8a5a3c", 0, -72, 10);
    box("#f4d35e", -13, -86, 26, 9);
    ctx2.strokeStyle = h.hi;
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    for (let i = 0; i < 6; i++) ctx2.lineTo(19 + reach + Math.cos(i * 1.047) * 14, -42 + Math.sin(i * 1.047) * 14);
    ctx2.closePath();
    ctx2.stroke();
  } else if (id !== "gambit") {
    box(h.color, -15, -58, 30, 36);
    dot("#c68e66", 0, -69, 11);
    const tx = 21 + reach;
    if (id === "mystique") {
      box("#1b1b22", -12, -96, 24, 20);
      box("#1b1b22", -18, -78, 36, 5);
      dot(h.hi, tx, -42, 8);
    }
    if (id === "nightcrawler") {
      box(h.color, -13, -84, 26, 9);
      box(h.color, 4, -78, 18, 4);
      box("#7a5230", -24, -50, 14, 22);
      box("#7a5230", tx, -56, 6, 24);
      box(h.hi, tx - 6, -34, 18, 10);
    }
    if (id === "yelena") {
      dot(h.hi, -2, -79, 9);
      box("#e9d8a6", tx - 4, -68, 4, 32);
      box("#e9d8a6", tx + 6, -68, 4, 32);
    }
    if (id === "shangchi") {
      dot(h.hi, 0, -76, 9);
      box(h.color, -13, -76, 26, 6);
      // Ten Rings: five on each forearm
      ctx2.strokeStyle = h.hi;
      ctx2.lineWidth = 2;
      for (const arm of [-tx, tx]) for (let i = 0; i < 5; i++) {
        ctx2.beginPath();
        ctx2.ellipse(arm, -54 + i * 6, 6, 2.5, 0, 0, 7);
        ctx2.stroke();
      }
    }
    if (id === "mrfantastic") {
      box("#d8c27a", -18, -82, 36, 6);
      box("#d8c27a", -10, -92, 20, 12);
      box("#8a6a45", tx, -96, 3, 70);
      box(h.hi, tx, -96, 22, 2);
    }
    if (id === "thor") {
      dot("#ffb703", 0, -79, 9);
      box("#4a3b30", -12, -80, 24, 6);
      box("#8a6a45", tx, -78, 5, 54);
      box("#b8bfc9", tx - 13, -80, 31, 7);
    }
    if (id === "steve") {
      dot("#fff", -6, -82, 8);
      dot("#fff", 6, -82, 8);
      box("#fff", -11, -80, 22, 7);
      box("#fff", -9, -52, 18, 30);
      box("#c8975b", tx - 6, -46, 32, 9);
    }
    for (let i = 0; i < (s.ward || 0); i++) dot(h.hi, Math.cos(time * 4e-3 + i * 2.09) * 34, -40 + Math.sin(time * 4e-3 + i * 2.09) * 34, 6);
  } else {
    box("#6b5137", -22, -40, 12, 20);
    box(h.color, -13, -52, 26, 30);
    dot("#d9a57c", 0, -64, 13);
    box("#c0392b", -14, -78, 26, 8);
    dot(h.hi, -3, -66, 5);
    dot(h.hi, 9, -66, 5);
    dot("#b8bfc9", 20 + reach, -38, 7);
  }
  ctx2.restore();
  ctx2.save();
  ctx2.font = "bold 14px system-ui, sans-serif";
  ctx2.textAlign = "center";
  ctx2.fillStyle = "#fff";
  if (!s.noLabel) ctx2.fillText(s.label || h.name, x, y - 102 * k);
  if (s.decoy) {
    ctx2.globalAlpha = 0.5;
    ctx2.fillStyle = h.color;
    ctx2.fillRect(s.decoy.x - 14, s.decoy.y - 60, 28, 60);
    ctx2.fillStyle = "#fff";
    ctx2.fillText("decoy", s.decoy.x, s.decoy.y - 68);
  }
  ctx2.restore();
}
