// js/game/render.js
var { w: W2, h: H2, horizon: HZ, play: P2 } = WORLD;
function mulberry322(a) {
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function buildSkyline(rnd, { minW, maxW, minH, maxH, ruin, windows, cap, from = -140, to = W2 + 140 }) {
  const items = [];
  for (let x = from; x < to; x += 0) {
    const w = minW + rnd() * (maxW - minW);
    let h = minH + rnd() * (maxH - minH);
    if (cap && x + w > cap[0] && x < cap[1]) h = Math.min(h, cap[2]);
    const n = 3 + Math.floor(rnd() * 4);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const broken = ruin && rnd() < 0.4 ? rnd() * 0.5 : 0;
      pts.push([w * i / n, -h * (0.78 + rnd() * 0.22 - broken)]);
    }
    const wins = [];
    if (windows) {
      for (let wy = 14; wy < h - 10; wy += 22) for (let wx = 8; wx < w - 12; wx += 18) {
        if (rnd() < 0.07) wins.push([wx, -wy - 8, rnd() < 0.5 ? 0.9 : 0.5]);
      }
    }
    items.push({ x, w, pts, wins });
    x += w * (0.55 + rnd() * 0.55);
  }
  return items;
}
function buildScenery() {
  const rnd = mulberry322(20261213);
  const cracks = [];
  for (let i = 0; i < 9; i++) {
    const pts = [[rnd() * W2, HZ + 30 + rnd() * (H2 - HZ - 40)]];
    for (let k = 0; k < 4; k++) {
      const [px, py] = pts[pts.length - 1];
      pts.push([px + (rnd() - 0.5) * 120, py + rnd() * 26]);
    }
    cracks.push(pts);
  }
  const rubble = [];
  for (let x = -60; x < W2 + 60; x += 0) {
    const w = 60 + rnd() * 120, h = 14 + rnd() * 34;
    rubble.push({ x, w, h, peak: 0.2 + rnd() * 0.6 });
    x += w * (0.6 + rnd() * 0.5);
  }
  return {
    far: buildSkyline(rnd, { minW: 50, maxW: 110, minH: 60, maxH: 170, ruin: false, windows: false }),
    mid: buildSkyline(rnd, { minW: 70, maxW: 150, minH: 110, maxH: 250, ruin: true, windows: true, cap: [780, 1080, 140] }),
    cracks,
    rubble,
    smoke: [{ x: 210, s: 1 }, { x: 520, s: 0.8 }, { x: 760, s: 1.2 }, { x: 1090, s: 0.9 }]
  };
}
function createRenderer(canvas3) {
  const ctx2 = canvas3.getContext("2d", { alpha: false });
  const scenery = buildScenery();
  function resize2(cssW, cssH, ratio) {
    canvas3.width = Math.max(1, Math.round(cssW * ratio));
    canvas3.height = Math.max(1, Math.round(cssH * ratio));
    const s = canvas3.width / W2;
    ctx2.setTransform(s, 0, 0, s, 0, 0);
  }
  const layer = (w, h, paint) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"));
    return c;
  };
  const radial = (size, r0, r1, inner, outer) => layer(size, size, (g) => {
    const f = g.createRadialGradient(size / 2, size / 2, r0, size / 2, size / 2, r1);
    f.addColorStop(0, inner);
    f.addColorStop(1, outer);
    g.fillStyle = f;
    g.fillRect(0, 0, size, size);
  });
  const puff = radial(64, 0, 32, "rgba(36,28,36,1)", "rgba(36,28,36,0)");
  const ember = radial(120, 0, 60, "rgba(255,120,40,.35)", "rgba(255,120,40,0)");
  const vignette = layer(320, 180, (g) => {
    const f = g.createRadialGradient(160, 90, 81, 160, 90, 240);
    f.addColorStop(0, "rgba(0,0,0,0)");
    f.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = f;
    g.fillRect(0, 0, 320, 180);
  });
  const order = [];
  let sky;
  function paintSky(ctx3) {
    const g = ctx3.createLinearGradient(0, 0, 0, HZ + 20);
    g.addColorStop(0, "#080e1b");
    g.addColorStop(0.55, "#2a2336");
    g.addColorStop(0.85, "#7a4a38");
    g.addColorStop(1, "#c0753a");
    ctx3.fillStyle = g;
    ctx3.fillRect(0, 0, W2, HZ + 20);
    const sun = ctx3.createRadialGradient(W2 * 0.3, HZ - 10, 0, W2 * 0.3, HZ - 10, 420);
    sun.addColorStop(0, "rgba(255,170,90,.55)");
    sun.addColorStop(1, "rgba(255,170,90,0)");
    ctx3.fillStyle = sun;
    ctx3.fillRect(0, 0, W2, HZ + 20);
  }
  function drawSky() {
    sky ||= layer(W2, HZ + 20, paintSky);
    ctx2.drawImage(sky, 0, 0);
  }
  function drawSkyline(items, offX, base, color, winColor) {
    ctx2.save();
    ctx2.translate(offX, 0);
    ctx2.fillStyle = color;
    for (const b of items) {
      ctx2.beginPath();
      ctx2.moveTo(b.x, base);
      for (const [px, py] of b.pts) ctx2.lineTo(b.x + px, base + py);
      ctx2.lineTo(b.x + b.w, base);
      ctx2.closePath();
      ctx2.fill();
    }
    if (winColor) {
      for (const b of items) for (const [wx, wy, a] of b.wins) {
        ctx2.globalAlpha = a * 0.55;
        ctx2.fillStyle = winColor;
        ctx2.fillRect(b.x + wx, base + wy, 6, 8);
      }
      ctx2.globalAlpha = 1;
    }
    ctx2.restore();
  }
  function drawFarSentinel(offX, time) {
    const cx = 930 + offX, base = HZ + 6, u = 400;
    const pulse = 0.55 + 0.45 * Math.sin(time * 22e-4);
    ctx2.save();
    ctx2.translate(cx, base);
    const g = ctx2.createLinearGradient(0, -u, 0, 0);
    g.addColorStop(0, "#2a3454");
    g.addColorStop(1, "#1b2038");
    ctx2.fillStyle = g;
    ctx2.beginPath();
    ctx2.moveTo(-u * 0.3, 0);
    ctx2.lineTo(-u * 0.34, -u * 0.5);
    ctx2.quadraticCurveTo(-u * 0.3, -u * 0.95, 0, -u);
    ctx2.quadraticCurveTo(u * 0.3, -u * 0.95, u * 0.34, -u * 0.5);
    ctx2.lineTo(u * 0.3, 0);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = "#080b15";
    ctx2.beginPath();
    ctx2.moveTo(-u * 0.22, -u * 0.58);
    ctx2.lineTo(u * 0.22, -u * 0.58);
    ctx2.lineTo(u * 0.17, -u * 0.4);
    ctx2.lineTo(-u * 0.17, -u * 0.4);
    ctx2.closePath();
    ctx2.fill();
    const ey = -u * 0.49;
    const glow = ctx2.createRadialGradient(0, ey, 0, 0, ey, 70);
    glow.addColorStop(0, `rgba(77,255,154,${0.6 * pulse})`);
    glow.addColorStop(1, "rgba(77,255,154,0)");
    ctx2.fillStyle = glow;
    ctx2.beginPath();
    ctx2.arc(0, ey, 70, 0, 6.2832);
    ctx2.fill();
    ctx2.fillStyle = `rgba(170,255,210,${0.6 + 0.4 * pulse})`;
    ctx2.beginPath();
    ctx2.arc(0, ey, 11, 0, 6.2832);
    ctx2.fill();
    ctx2.restore();
    const fog = ctx2.createLinearGradient(0, base - u, 0, base);
    fog.addColorStop(0, "rgba(60,40,50,.0)");
    fog.addColorStop(1, "rgba(120,70,50,.35)");
    ctx2.fillStyle = fog;
    ctx2.fillRect(cx - u * 0.5, base - u, u, u);
  }
  function drawSmoke(offX, time) {
    for (const p of scenery.smoke) {
      for (let i = 0; i < 9; i++) {
        const t = (time * 4e-5 * (0.6 + p.s) + i / 9) % 1;
        const x = p.x + offX + Math.sin(time * 4e-4 + i + p.x) * 14 + t * 70, y = HZ + 8 - t * 230 * p.s, r = (16 + t * 52) * p.s;
        ctx2.globalAlpha = (1 - t) * 0.2;
        ctx2.drawImage(puff, x - r, y - r, r * 2, r * 2);
      }
      ctx2.globalAlpha = 1;
      ctx2.drawImage(ember, p.x + offX - 60 * p.s, HZ + 4 - 60 * p.s, 120 * p.s, 120 * p.s);
    }
  }
  function drawGround(offX) {
    const g = ctx2.createLinearGradient(0, HZ, 0, H2);
    g.addColorStop(0, "#3a2c30");
    g.addColorStop(0.25, "#241d27");
    g.addColorStop(1, "#0b0910");
    ctx2.fillStyle = g;
    ctx2.fillRect(0, HZ, W2, H2 - HZ);
    ctx2.lineWidth = 1;
    ctx2.strokeStyle = "rgba(160,175,205,.07)";
    ctx2.beginPath();
    for (let i = 1; i <= 9; i++) {
      const y = HZ + (H2 - HZ) * Math.pow(i / 9, 1.8);
      ctx2.moveTo(0, y);
      ctx2.lineTo(W2, y);
    }
    const vx = W2 / 2 + offX * 0.4;
    for (let x = -900; x <= W2 + 900; x += 170) {
      ctx2.moveTo(vx + (x - W2 / 2) * 0.04, HZ);
      ctx2.lineTo(x, H2);
    }
    ctx2.stroke();
    ctx2.strokeStyle = "rgba(0,0,0,.4)";
    ctx2.lineWidth = 2;
    for (const c of scenery.cracks) {
      ctx2.beginPath();
      ctx2.moveTo(c[0][0], c[0][1]);
      for (const [x, y] of c.slice(1)) ctx2.lineTo(x, y);
      ctx2.stroke();
    }
    ctx2.strokeStyle = "rgba(224,40,60,.28)";
    ctx2.lineWidth = 2;
    ctx2.setLineDash([14, 12]);
    ctx2.strokeRect(P2.x0 - 22, P2.y0 - 30, P2.x1 - P2.x0 + 44, P2.y1 - P2.y0 + 60);
    ctx2.setLineDash([]);
  }
  function drawDust(time) {
    ctx2.fillStyle = "rgba(232,217,194,.5)";
    for (let i = 0; i < 46; i++) {
      const seed = i * 97.13;
      const x = ((seed * 7.3 - time * (0.012 + i % 5 * 4e-3)) % (W2 + 40) + W2 + 40) % (W2 + 40) - 20;
      const y = HZ + 20 + seed * 3.1 % (H2 - HZ - 20) + Math.sin(time * 1e-3 + i) * 6;
      ctx2.globalAlpha = 0.12 + i % 4 * 0.07;
      ctx2.beginPath();
      ctx2.arc(x, y, 1 + i % 3 * 0.7, 0, 6.2832);
      ctx2.fill();
    }
    ctx2.globalAlpha = 1;
  }
  function drawForeground(offX) {
    ctx2.save();
    ctx2.translate(offX, 0);
    ctx2.fillStyle = "#04060b";
    for (const r of scenery.rubble) {
      ctx2.beginPath();
      ctx2.moveTo(r.x, H2 + 2);
      ctx2.lineTo(r.x + r.w * 0.1, H2 - r.h * 0.5);
      ctx2.lineTo(r.x + r.w * r.peak, H2 - r.h);
      ctx2.lineTo(r.x + r.w * 0.9, H2 - r.h * 0.4);
      ctx2.lineTo(r.x + r.w, H2 + 2);
      ctx2.closePath();
      ctx2.fill();
    }
    ctx2.fillRect(-60, 430, 74, 300);
    ctx2.fillRect(W2 - 14, 380, 90, 350);
    ctx2.strokeStyle = "#04060b";
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(-30, 430);
    ctx2.lineTo(-12, 392);
    ctx2.moveTo(-8, 430);
    ctx2.lineTo(8, 404);
    ctx2.moveTo(W2 + 10, 380);
    ctx2.lineTo(W2 + 24, 340);
    ctx2.stroke();
    ctx2.restore();
  }
  function drawEffect(e, time) {
    const k = e.t / e.life;
    ctx2.save();
    if (e.type === "slash") {
      const r = 46 + 60 * easeOut(k) * e.scale;
      ctx2.strokeStyle = e.color;
      ctx2.globalAlpha = 1 - k;
      ctx2.lineWidth = 16 * (1 - k) + 2;
      ctx2.lineCap = "round";
      ctx2.shadowColor = e.color;
      ctx2.shadowBlur = 18;
      ctx2.beginPath();
      ctx2.arc(e.x, e.y - 18 * e.scale, r, e.angle - 0.95, e.angle + 0.95);
      ctx2.stroke();
    } else if (e.type === "pulse" || e.type === "ultimate") {
      const maxR = e.type === "ultimate" ? 1100 : 230;
      const r = 20 + maxR * easeOut(k);
      ctx2.globalAlpha = (1 - k) * (e.type === "ultimate" ? 0.9 : 0.7);
      ctx2.strokeStyle = e.color;
      ctx2.lineWidth = (e.type === "ultimate" ? 18 : 8) * (1 - k) + 1;
      ctx2.shadowColor = e.color;
      ctx2.shadowBlur = 20;
      ctx2.beginPath();
      ctx2.ellipse(e.x, e.y + 14, r, r * 0.42, 0, 0, 6.2832);
      ctx2.stroke();
      ctx2.shadowBlur = 0;
      ctx2.globalAlpha *= 0.25;
      ctx2.fillStyle = e.color;
      ctx2.fill();
    } else if (e.type === "ghost") {
      ctx2.globalAlpha = (1 - k) * 0.45;
      ctx2.fillStyle = e.color;
      ctx2.beginPath();
      ctx2.arc(e.x, e.y - 16 * e.scale, 27 * e.scale, 0, 6.2832);
      ctx2.fill();
    }
    ctx2.restore();
  }
  const easeOut = (k) => 1 - (1 - k) * (1 - k);
  function drawPlayer(pl, x, y, time, state2) {
    const s = depthScale(y);
    const r = 28 * s;
    const speed = Math.hypot(pl.vx, pl.vy);
    const bob = speed > 20 ? -Math.abs(Math.sin(time * 0.016)) * 5 * s : Math.sin(time * 3e-3) * 2;
    const cy = y - r * 0.9 + bob;
    const col = pl.color, hi = pl.colorHi;
    ctx2.save();
    ctx2.fillStyle = "rgba(0,0,0,.5)";
    ctx2.beginPath();
    ctx2.ellipse(x, y + 6, r * 1.05, r * 0.36, 0, 0, 6.2832);
    ctx2.fill();
    const aura = ctx2.createRadialGradient(x, cy, r * 0.4, x, cy, r * 2.4);
    aura.addColorStop(0, hexA(col, 0.4));
    aura.addColorStop(1, hexA(col, 0));
    ctx2.fillStyle = aura;
    ctx2.beginPath();
    ctx2.arc(x, cy, r * 2.4, 0, 6.2832);
    ctx2.fill();
    const body2 = ctx2.createRadialGradient(x - r * 0.35, cy - r * 0.4, r * 0.1, x, cy, r);
    body2.addColorStop(0, hi);
    body2.addColorStop(1, col);
    ctx2.fillStyle = body2;
    ctx2.strokeStyle = "rgba(255,255,255,.85)";
    ctx2.lineWidth = 3 * s;
    ctx2.beginPath();
    ctx2.arc(x, cy, r, 0, 6.2832);
    ctx2.fill();
    ctx2.stroke();
    ctx2.strokeStyle = "rgba(0,0,0,.35)";
    ctx2.lineWidth = 2 * s;
    ctx2.beginPath();
    ctx2.arc(x, cy, r * 0.55, 0, 6.2832);
    ctx2.stroke();
    ctx2.fillStyle = "rgba(255,255,255,.9)";
    ctx2.beginPath();
    ctx2.arc(x, cy, r * 0.16, 0, 6.2832);
    ctx2.fill();
    const ax = x + Math.cos(pl.face) * (r + 12 * s), ay = cy + Math.sin(pl.face) * (r + 12 * s) * 0.9;
    ctx2.translate(ax, ay);
    ctx2.rotate(pl.face);
    ctx2.fillStyle = "#fff";
    ctx2.beginPath();
    ctx2.moveTo(10 * s, 0);
    ctx2.lineTo(-6 * s, -8 * s);
    ctx2.lineTo(-6 * s, 8 * s);
    ctx2.closePath();
    ctx2.fill();
    ctx2.restore();
    ctx2.save();
    ctx2.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx2.textAlign = "center";
    ctx2.fillStyle = "rgba(0,0,0,.55)";
    ctx2.fillText(pl.name, x + 1, cy - r - 16 * s + 1);
    ctx2.fillStyle = "#fff";
    ctx2.fillText(pl.name, x, cy - r - 16 * s);
    ctx2.restore();
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`;
  }
  function draw(state2, alpha, time) {
    const pl = state2.player;
    const px = lerp(pl.px, pl.x, alpha), py = lerp(pl.py, pl.y, alpha);
    const dx = px - W2 / 2;
    ctx2.save();
    if (state2.shake > 0.01 && !state2.reduce) ctx2.translate(Math.sin(time * 0.09) * state2.shake * 9, Math.cos(time * 0.11) * state2.shake * 7);
    drawSky(time);
    drawSkyline(scenery.far, -dx * 0.02, HZ + 6, "#3b2c3d");
    drawFarSentinel(-dx * 0.03, time);
    drawSkyline(scenery.mid, -dx * 0.05, HZ + 14, "#1a1626", "#ffb066");
    drawSmoke(-dx * 0.05, time);
    drawGround(-dx * 0.03);
    state2.skirmish?.draw(ctx2, time, -dx * 0.04);
    drawDust(time);
    for (const e of state2.effects) if (e.type === "pulse" || e.type === "ultimate" || e.type === "ghost") drawEffect(e, time);
    for (const e of state2.enemies) drawTelegraph(ctx2, e);
    order.length = 0;
    for (const e of state2.enemies) order.push(e);
    order.sort((m, n) => m.y - n.y);
    const characters = [{
      id: "local", y: py,
      draw: () => {
        if (state2.spectate) return;
        if (state2.combat.inv <= 0 || Math.floor(state2.combat.inv * 12) % 2)
          drawHero(ctx2, state2, px, py, time, getSave().wardrobe[state2.hero]?.aura || HEROES[state2.hero].aura);
      }
    }];
    for (const remote of (state2.remotePlayers || [])) {
      if (!HEROES[remote.hero] || remote.out) {
        if (!HEROES[remote.hero]) continue;
      }
      const rx = lerp(Number.isFinite(remote.px) ? remote.px : remote.x, remote.x, alpha);
      const ry = lerp(Number.isFinite(remote.py) ? remote.py : remote.y, remote.y, alpha);
      characters.push({ id: remote.id, y: ry, draw: () => {
        const proxy = {
          hero: remote.hero,
          skin: remote.skin || null,
          noLabel: true,
          haste: 0, explode: 0, ward: 0, mimic: 0, copy: null, decoy: null,
          player: { face: remote.face || 0, vx: remote.vx || 0, vy: remote.vy || 0, swing: remote.swing ? 0.18 : 0 },
          combat: { inv: 0 }
        };
        if (state2.spectate?.id === remote.id) {
          ctx2.save();
          ctx2.strokeStyle = "#ffd36b";
          ctx2.lineWidth = 3;
          ctx2.beginPath();
          ctx2.ellipse(rx, ry, 42 * depthScale(ry), 14 * depthScale(ry), 0, 0, 7);
          ctx2.stroke();
          ctx2.restore();
        }
        ctx2.save();
        ctx2.globalAlpha = remote.out ? 0.42 : 0.96;
        drawHero(ctx2, proxy, rx, ry, time, remote.aura || HEROES[remote.hero].aura);
        ctx2.restore();
        ctx2.save();
        ctx2.font = `700 ${Math.max(11, 14 * depthScale(ry))}px system-ui, sans-serif`;
        ctx2.textAlign = "center";
        ctx2.lineWidth = 3;
        ctx2.strokeStyle = "rgba(0,0,0,.85)";
        ctx2.fillStyle = remote.out ? "#aab3c2" : "#d7f4ff";
        const label = `${String(remote.name || "Player").slice(0, 12)}${remote.out ? " · OUT" : ""}`;
        ctx2.strokeText(label, rx, ry - 118 * depthScale(ry));
        ctx2.fillText(label, rx, ry - 118 * depthScale(ry));
        ctx2.restore();
      }});
    }
    characters.sort((a, b) => a.y - b.y);
    let enemyIndex = 0;
    for (const character of characters) {
      while (enemyIndex < order.length && order[enemyIndex].y <= character.y) {
        drawEnemy(ctx2, order[enemyIndex++], alpha, time);
      }
      character.draw();
    }
    while (enemyIndex < order.length) drawEnemy(ctx2, order[enemyIndex++], alpha, time);
    drawShots(ctx2, state2);
    for (const e of state2.effects) if (e.type === "beam") {
      ctx2.save();
      ctx2.translate(e.x, e.y - 30);
      ctx2.rotate(e.angle);
      ctx2.globalAlpha = Math.max(0, 1 - e.t / e.life);
      ctx2.fillStyle = e.color;
      ctx2.fillRect(20, -e.w / 2, e.len, e.w);
      ctx2.fillStyle = "#fff";
      ctx2.fillRect(20, -e.w / 6, e.len, e.w / 3);
      ctx2.restore();
    }
    drawPickups(ctx2, state2);
    if (state2.combat.shield > 0) {
      ctx2.save();
      ctx2.strokeStyle = "#6fe0a0";
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.arc(px, py - 30, 44, 0, 7);
      ctx2.stroke();
      ctx2.restore();
    }
    if (state2.waves.banner > 0) {
      ctx2.save();
      ctx2.fillStyle = "#ffd36b";
      ctx2.textAlign = "center";
      ctx2.font = "bold 56px system-ui, sans-serif";
      ctx2.fillText(`Wave ${state2.waves.n}`, W2 / 2, 200);
      ctx2.restore();
    }
    for (const e of state2.effects) if (e.type === "slash") drawEffect(e, time);
    if (state2.aim.on) {
      ctx2.save();
      ctx2.strokeStyle = "rgba(255,255,255,.75)";
      ctx2.lineWidth = 2;
      const { x, y } = state2.aim;
      ctx2.beginPath();
      ctx2.arc(x, y, 11, 0, 6.2832);
      ctx2.moveTo(x - 18, y);
      ctx2.lineTo(x - 6, y);
      ctx2.moveTo(x + 6, y);
      ctx2.lineTo(x + 18, y);
      ctx2.moveTo(x, y - 18);
      ctx2.lineTo(x, y - 6);
      ctx2.moveTo(x, y + 6);
      ctx2.lineTo(x, y + 18);
      ctx2.stroke();
      ctx2.restore();
    }
    drawForeground(-dx * 0.05);
    ctx2.drawImage(vignette, -20, -20, W2 + 40, H2 + 40);
    if (state2.flash > 0.01) {
      ctx2.fillStyle = `rgba(255,245,220,${clamp(state2.flash, 0, 1) * 0.65})`;
      ctx2.fillRect(-20, -20, W2 + 40, H2 + 40);
    }
    drawHud(ctx2, state2);
    ctx2.restore();
  }
  return { resize: resize2, draw };
}
