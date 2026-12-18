// js/game/skirmish.js
function createSkirmish(seed, excludeHeroId, still = false) {
  const rnd = mulberry32((seed ^ 24301) >>> 0);
  const ids = Object.keys(HEROES).filter((i) => i !== excludeHeroId);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const count = 6 + Math.floor(rnd() * 3);
  const squad = ids.slice(0, count).map((id, i) => {
    const x = 80 + (i + 0.5) * 1120 / count;
    return {
      id,
      home: x,
      x,
      y: 310 + rnd() * 35,
      t: rnd() * 2,
      mode: 0,
      // 0 advance, 1 attack, 2 pose
      fake: { hero: id, noLabel: true, combat: { inv: 0 }, player: { face: 0, vx: 0, vy: 0, swing: 0 } }
    };
  });
  const bots = Array.from({ length: 8 }, (_, i) => ({ x: 200 + i * 150 + rnd() * 80, y: 312 + rnd() * 32, hp: 2 + Math.floor(rnd() * 3), dead: 0, hurt: 0, soldier: rnd() < 0.4 }));
  let flashIn = 4 + rnd() * 5, flash = 0, slow = 0, last4 = 0, limit = 8;
  function update2(dt) {
    if (still) return;
    flash = Math.max(0, flash - dt);
    if ((flashIn -= dt) <= 0) {
      flash = 0.35;
      flashIn = 5 + rnd() * 6;
    }
    for (const b of bots) {
      b.hurt = Math.max(0, b.hurt - dt);
      if (b.dead > 0) {
        if ((b.dead -= dt) <= 0) {
          b.x = 1300;
          b.hp = 2 + Math.floor(rnd() * 3);
        }
      } else if (b.x > 90) b.x -= 18 * dt;
      else b.x = 1300;
    }
    for (const h of squad) {
      const p = h.fake.player;
      h.t -= dt;
      p.swing = Math.max(0, p.swing - dt);
      p.vx = h.mode === 0 ? 60 : 0;
      if (h.mode === 0) h.x += 14 * dt;
      if (h.x > h.home + 40) h.x = h.home - 40;
      if (h.t > 0) continue;
      h.mode = (h.mode + 1) % 3;
      h.t = [1.2, 0.5, 0.8][h.mode] + rnd() * 0.6;
      if (h.mode !== 1) continue;
      let best = null;
      for (const b of bots) if (b.dead <= 0 && (!best || Math.abs(b.x - h.x) < Math.abs(best.x - h.x))) best = b;
      h.target = best;
      if (!best) continue;
      p.face = best.x < h.x ? Math.PI : 0;
      p.swing = 0.3;
      best.hurt = 0.15;
      if (--best.hp <= 0) best.dead = 1 + rnd() * 2;
    }
  }
  function attackFx(ctx2, h, time) {
    const b = h.target, hero2 = HEROES[h.id], y = h.y - 22, k = 1 - Math.max(0, h.t) / 1.1;
    ctx2.strokeStyle = ctx2.fillStyle = hero2.hi;
    ctx2.lineWidth = 3;
    const a = hero2.attack;
    if (a.type === "beam") {
      ctx2.beginPath();
      ctx2.moveTo(h.x, y);
      ctx2.lineTo(b.x, b.y - 18);
      ctx2.stroke();
    } else if (a.type === "shot") {
      ctx2.beginPath();
      ctx2.arc(h.x + (b.x - h.x) * Math.min(1, k * 1.6), y, 5 + (a.back ? 3 : 0), 0, 7);
      ctx2.stroke();
    } else {
      ctx2.beginPath();
      ctx2.arc(h.x, y, 30, h.fake.player.face - 1 + k, h.fake.player.face + 0.4 + k);
      ctx2.stroke();
    }
    if (h.id === "thor" || h.id === "steve") {
      ctx2.beginPath();
      ctx2.ellipse(b.x, b.y, 10 + k * 30, 4 + k * 9, 0, 0, 7);
      ctx2.stroke();
    }
    if (h.id === "nightcrawler" || h.id === "mystique") {
      ctx2.globalAlpha = 0.4;
      for (let i = 0; i < 4; i++) ctx2.fillRect(h.x - 18 + i * 10, y - 20 + (time / 30 + i * 9) % 30, 6, 6);
      ctx2.globalAlpha = 1;
    }
  }
  function draw(ctx2, time, offsetX) {
    const gap = time - last4;
    last4 = time;
    if (gap > 0 && gap < 250) {
      slow = gap > 1e3 / 45 ? slow + gap : 0;
      if (slow > 2e3) limit = 3;
    }
    ctx2.save();
    ctx2.translate(offsetX, 0);
    ctx2.fillStyle = "rgba(18,12,26,.55)";
    ctx2.beginPath();
    ctx2.ellipse(1010, 120, 70, 42, 0, 0, 7);
    ctx2.fill();
    ctx2.fillRect(955, 140, 14, 170);
    ctx2.fillRect(1003, 150, 14, 160);
    ctx2.fillRect(1051, 140, 14, 170);
    ctx2.fillStyle = "#ffc14d";
    ctx2.fillRect(975, 114, 50, 7);
    if (flash > 0) {
      ctx2.globalAlpha = flash * 2;
      ctx2.strokeStyle = "#ffd08a";
      ctx2.lineWidth = 6;
      ctx2.beginPath();
      ctx2.moveTo(975, 118);
      ctx2.lineTo(420, 310);
      ctx2.stroke();
      ctx2.globalAlpha = flash * 0.4;
      ctx2.fillStyle = "#ffd08a";
      ctx2.fillRect(-60, 0, 1400, 350);
      ctx2.globalAlpha = 1;
    }
    for (const b of bots) {
      if (b.dead > 0) {
        if (b.dead > 0.6) {
          ctx2.fillStyle = "rgba(80,70,80,.6)";
          ctx2.beginPath();
          ctx2.arc(b.x, b.y - 10 - (3 - b.dead) * 6, 9, 0, 7);
          ctx2.fill();
          ctx2.fillStyle = "#ffc14d";
          for (let i = 0; i < 3; i++) ctx2.fillRect(b.x + Math.sin(time * 0.02 + i * 2) * 14, b.y - 12 - i * 6, 3, 3);
        }
        continue;
      }
      ctx2.strokeStyle = "#3f8f8a";
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.moveTo(b.x - 11, b.y);
      ctx2.lineTo(b.x, b.y - 18);
      ctx2.lineTo(b.x + 11, b.y);
      ctx2.stroke();
      ctx2.fillStyle = b.hurt > 0 ? "#fff" : "#8a4a34";
      ctx2.beginPath();
      ctx2.ellipse(b.x, b.y - 22, 12, 8, 0, 0, 7);
      ctx2.fill();
      ctx2.fillStyle = "#ffc14d";
      ctx2.fillRect(b.x - 9, b.y - 24, 11, 3);
      if (b.soldier) {
        ctx2.fillStyle = "#d8d2c4";
        ctx2.fillRect(b.x - 10, b.y - 33, 12, 4);
      }
    }
    for (let i = 0; i < squad.length && i < limit; i++) {
      const h = squad[i];
      ctx2.save();
      ctx2.translate(h.x, h.y);
      ctx2.scale(0.65, 0.65);
      drawHero(ctx2, h.fake, 0, 0, still ? 0 : time + i * 400, HEROES[h.id].aura);
      ctx2.restore();
      if (h.mode === 1 && h.target && !still) attackFx(ctx2, h, time);
    }
    ctx2.restore();
  }
  return { update: update2, draw };
}
