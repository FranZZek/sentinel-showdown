// js/ui/background.js
var canvas = document.getElementById("bg");
var ctx = canvas.getContext("2d");
var W = 0;
var H = 0;
var dpr = 1;
var dust = [];
var t0 = performance.now();
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.round(Math.min(90, Math.max(30, W * H / 16e3)));
  dust = Array.from({ length: count }, () => newDust(true));
  if (reduce) drawFrame(0);
}
function newDust(anywhere) {
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : H + 10,
    r: 0.6 + Math.random() * 2.2,
    vx: -8 - Math.random() * 18,
    // drift left on the wind
    vy: -4 - Math.random() * 10,
    a: 0.12 + Math.random() * 0.35
  };
}
function drawSentinel(time) {
  const u = Math.min(W * 0.9, H * 0.62);
  const portrait = H > W;
  const cx = portrait ? W * 0.5 : W * 0.72;
  const cy = portrait ? H * 0.58 : H * 0.62;
  const pulse = reduce ? 0.75 : 0.55 + 0.45 * Math.sin(time * 22e-4);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = portrait ? 0.55 : 0.8;
  const body2 = ctx.createLinearGradient(0, -u * 0.1, 0, u * 0.7);
  body2.addColorStop(0, "#16213a");
  body2.addColorStop(1, "#070c16");
  ctx.fillStyle = body2;
  ctx.beginPath();
  ctx.moveTo(-u * 0.78, u * 0.7);
  ctx.lineTo(-u * 0.62, u * 0.12);
  ctx.quadraticCurveTo(-u * 0.5, -u * 0.02, -u * 0.22, -u * 0.02);
  ctx.lineTo(u * 0.22, -u * 0.02);
  ctx.quadraticCurveTo(u * 0.5, -u * 0.02, u * 0.62, u * 0.12);
  ctx.lineTo(u * 0.78, u * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#1b2947";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * u * 0.58, u * 0.14, u * 0.2, u * 0.1, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#0c1528";
  ctx.fillRect(-u * 0.09, -u * 0.12, u * 0.18, u * 0.14);
  const head = ctx.createLinearGradient(-u * 0.2, -u * 0.55, u * 0.2, -u * 0.1);
  head.addColorStop(0, "#2b3a5e");
  head.addColorStop(0.5, "#1a2745");
  head.addColorStop(1, "#0d1628");
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.moveTo(-u * 0.18, -u * 0.1);
  ctx.lineTo(-u * 0.24, -u * 0.38);
  ctx.quadraticCurveTo(-u * 0.22, -u * 0.62, 0, -u * 0.66);
  ctx.quadraticCurveTo(u * 0.22, -u * 0.62, u * 0.24, -u * 0.38);
  ctx.lineTo(u * 0.18, -u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(143,163,192,.18)";
  ctx.lineWidth = Math.max(1, u * 6e-3);
  ctx.beginPath();
  ctx.moveTo(0, -u * 0.66);
  ctx.lineTo(0, -u * 0.42);
  ctx.stroke();
  ctx.fillStyle = "#04070d";
  ctx.beginPath();
  ctx.moveTo(-u * 0.17, -u * 0.34);
  ctx.lineTo(u * 0.17, -u * 0.34);
  ctx.lineTo(u * 0.13, -u * 0.22);
  ctx.lineTo(-u * 0.13, -u * 0.22);
  ctx.closePath();
  ctx.fill();
  const ex = 0, ey = -u * 0.28, er = u * 0.045;
  const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, er * (4 + pulse * 3));
  glow.addColorStop(0, `rgba(77,255,154,${0.55 * pulse})`);
  glow.addColorStop(1, "rgba(77,255,154,0)");
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ex, ey, er * 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(160,255,200,${0.6 + 0.4 * pulse})`;
  ctx.beginPath();
  ctx.arc(ex, ey, er, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawFrame(time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0a1220");
  g.addColorStop(0.55, "#101b30");
  g.addColorStop(1, "#1b1420");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const haze = ctx.createRadialGradient(W * 0.5, H * 1.05, 0, W * 0.5, H * 1.05, Math.max(W, H) * 0.7);
  haze.addColorStop(0, "rgba(224,100,40,.28)");
  haze.addColorStop(1, "rgba(224,100,40,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);
  drawSentinel(time);
  for (const d of dust) {
    ctx.globalAlpha = d.a;
    ctx.fillStyle = "#e8d9c2";
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
var last = performance.now();
var raf = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1e3);
  last = now;
  if (!reduce) {
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < -10 || d.y < -10) dust[i] = Object.assign(newDust(false), { x: Math.random() * (W + 40) });
    }
  }
  drawFrame(now - t0);
  if (!reduce) raf = requestAnimationFrame(loop);
}
function startBackground() {
  cancelAnimationFrame(raf);
  if (!active) return;
  last = performance.now();
  if (reduce) drawFrame(0);
  else raf = requestAnimationFrame(loop);
}
var reduce = false;
var active = true;
function initBackground(reduceMotion) {
  reduce = reduceMotion;
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 150));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else startBackground();
  });
  resize();
  startBackground();
}
function setReduce(v) {
  if (v !== reduce) {
    reduce = v;
    startBackground();
  }
}
function setActive(v) {
  active = v;
  if (v) startBackground();
  else cancelAnimationFrame(raf);
}
