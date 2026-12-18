// js/game/pickups.js
var pool = (n) => Array.from({ length: n }, () => ({ t: 0, x: 0, y: 0, vx: 0, vy: 0, color: "", text: "" }));
var KINDS = { heart: ["♥", "#ff5266"], ult: ["⚡", "#4fb3ff"], shield: ["S", "#6fe0a0"], double: ["x2", "#ffd36b"] };
function dropPickup(state2) {
  const rnd = mulberry32((state2.waves.seed ^ Math.imul(state2.waves.n, 2246822507)) >>> 0), P3 = WORLD.play;
  const kind = Object.keys(KINDS)[Math.floor(rnd() * 4)];
  state2.combat.pickups.push({ kind, x: lerp(P3.x0 + 120, P3.x1 - 120, rnd()), y: lerp(P3.y0 + 30, P3.y1 - 30, rnd()), t: 12 });
}
function updatePickups(state2, dt) {
  const c = state2.combat, p = state2.player;
  c.shield = Math.max(0, c.shield - dt);
  c.double = Math.max(0, c.double - dt);
  if (c.pickups.length) c.pickups = c.pickups.filter((k) => {
    k.t -= dt;
    if (Math.hypot(p.x - k.x, p.y - k.y) > 40) return k.t > 0;
    if (k.kind === "heart") c.hearts = Math.min(c.max, c.hearts + 1);
    if (k.kind === "ult") state2.ult = 100;
    if (k.kind === "shield") c.shield = 5;
    if (k.kind === "double") c.double = 8;
    burst(state2, k.x, k.y - 20, KINDS[k.kind][1]);
    sfx("pickup");
    return false;
  });
  for (const s of c.sparks) if (s.t > 0) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 500 * dt;
    s.t -= dt;
  }
  for (const n of c.nums) if (n.t > 0) {
    n.y -= 50 * dt;
    n.t -= dt;
  }
}
function burst(state2, x, y, color, n = 8) {
  if (state2.reduce) return;
  for (const s of state2.combat.sparks) {
    if (n <= 0) break;
    if (s.t > 0) continue;
    s.x = x;
    s.y = y;
    s.color = color;
    s.t = 0.4;
    s.vx = (Math.random() - 0.5) * 360;
    s.vy = -Math.random() * 280;
    n--;
  }
}
function popup(state2, x, y, value) {
  for (const s of state2.combat.nums) if (s.t <= 0) {
    s.x = x;
    s.y = y;
    s.text = value;
    s.t = 0.6;
    return;
  }
}
function drawPickups(ctx2, state2) {
  const c = state2.combat;
  ctx2.save();
  ctx2.textAlign = "center";
  ctx2.textBaseline = "middle";
  ctx2.font = "bold 22px system-ui, sans-serif";
  for (const k of c.pickups) {
    if (k.t < 3 && Math.floor(k.t * 6) % 2) continue;
    const [label, color] = KINDS[k.kind];
    ctx2.fillStyle = "rgba(10,14,26,.85)";
    ctx2.strokeStyle = color;
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    ctx2.arc(k.x, k.y - 20, 20, 0, 7);
    ctx2.fill();
    ctx2.stroke();
    ctx2.fillStyle = color;
    ctx2.fillText(label, k.x, k.y - 19);
  }
  for (const s of c.sparks) if (s.t > 0) {
    ctx2.fillStyle = s.color;
    ctx2.fillRect(s.x - 2, s.y - 2, 5, 5);
  }
  ctx2.lineWidth = 4;
  ctx2.strokeStyle = "#000";
  ctx2.fillStyle = "#fff";
  for (const n of c.nums) if (n.t > 0) {
    ctx2.strokeText(n.text, n.x, n.y);
    ctx2.fillText(n.text, n.x, n.y);
  }
  ctx2.restore();
}
