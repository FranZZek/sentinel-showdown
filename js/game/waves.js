// js/game/waves.js
function mulberry32(a) {
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var BREATHER = 5;
var MAX_ON_SCREEN = 30;
function buildWave(seed, n) {
  const rnd = mulberry32((seed ^ Math.imul(n, 2654435761)) >>> 0);
  let at = 0.4;
  const list = Array.from({ length: 4 + 2 * n }, () => {
    const r = rnd();
    const type = n >= 6 && r < 0.18 ? "heavy" : n >= 3 && r < 0.5 ? "soldier" : "scout";
    const edge = rnd() < 0.7 ? "right" : "top";
    const s = { type, edge, pos: rnd(), at };
    at += 0.35 + rnd() * 0.6;
    return s;
  });
  if (n % 5 === 0) list.unshift({ type: "boss", edge: "right", pos: 0.5, at: 0 });
  return list;
}
var createWaves = (seed) => ({ seed, n: 0, t: 0, queue: [], rest: 1.5, banner: 0 });
function updateWaves(w, dt, alive, spawn) {
  w.banner = Math.max(0, w.banner - dt);
  if (!w.queue.length && !alive) {
    if (w.rest <= 0) w.rest = BREATHER;
    w.rest -= dt;
    if (w.rest <= 0) {
      w.n++;
      w.t = 0;
      w.queue = buildWave(w.seed, w.n);
      w.banner = 2;
    }
    return;
  }
  w.t += dt;
  while (w.queue.length && w.queue[0].at <= w.t && alive < MAX_ON_SCREEN) {
    spawn(w.queue.shift(), w.n);
    alive++;
  }
}
