// js/ui/intro.js
var CUES = [
  { time: 0, shot: "march", caption: "The machines are coming" },
  { time: 2.93, shot: "leader", caption: "Cyclo: “Lamps up, everyone. With me!”" },
  { time: 5.34, shot: "beam", caption: "" },
  { time: 8.68, shot: "buckler", caption: "" },
  { time: 11.52, shot: "leap", caption: "" },
  { time: 14.35, shot: "montage", caption: "" },
  { time: 18.11, shot: "charge", caption: "Hold the line!" }
];
var END = 22.07;
var HITS = [1.09, 2.04, 2.93, 4.83, 6.13, 9.66, 10.12, 10.61, 12.91, 14.35, 16.65, 18.11, 20.2, 20.99, 21.62];
var HOLD = 0.5;
var INTRO_SONG = "assets/audio/intro-song.mp3";
function hero(ctx2, id, x, y, size, t, face = 0) {
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(size, size);
  drawHero(ctx2, { hero: id, noLabel: true, combat: { inv: 0 }, player: { face, vx: 60, vy: 0, swing: t % 1 > 0.75 ? 0.2 : 0 } }, 0, 0, t * 1e3, HEROES[id].aura);
  ctx2.restore();
}
function machine(ctx2, i, x, y, size, t) {
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(size, size);
  drawEnemy(ctx2, { id: i, type: i % 5 === 2 ? "heavy" : i % 2 ? "soldier" : "scout", x: 0, y: 0, px: 0, py: 0, mode: "walk", born: 1, hurt: 0, hp: 1, max: 1 }, 1, t * 1e3);
  ctx2.restore();
}
function blast(ctx2, x, y, k) {
  if (k <= 0 || k >= 1) return;
  ctx2.save();
  ctx2.globalAlpha = 1 - k;
  ctx2.fillStyle = "#ffc14d";
  for (let i = 0; i < 14; i++) ctx2.fillRect(x + Math.cos(i * 2.4) * k * 130, y + Math.sin(i * 2.4) * k * 90, 10, 10);
  ctx2.restore();
}
function scene(ctx2, t, reduce2) {
  const i = CUES.findLastIndex((c) => t >= c.time), cue = CUES[i], l = t - cue.time;
  const m = reduce2 ? 1.2 : l, at = reduce2 ? cue.time + 1.2 : t;
  const bg = ctx2.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, "#120f22");
  bg.addColorStop(1, "#6b3b30");
  ctx2.fillStyle = bg;
  ctx2.fillRect(0, 0, 1280, 720);
  ctx2.save();
  if (!reduce2) {
    const hit = HITS.findLast((h) => t >= h), punch = hit === void 0 ? 0 : Math.max(0, 1 - (t - hit) / 0.22);
    const z = 1 + l * 0.03 + punch * punch * 0.05, k = Math.max(0, 0.25 - l) * 40;
    ctx2.translate(640 + Math.sin(t * 90) * k, 360);
    ctx2.scale(z, z);
    ctx2.translate(-640, -360);
  }
  ctx2.fillStyle = "#1a1626";
  for (let k = 0; k < 12; k++) ctx2.fillRect(k * 115 - 40, 330 - k * 67 % 170, 90, 300);
  ctx2.fillStyle = "#231a20";
  ctx2.fillRect(-100, 520, 1480, 300);
  if (cue.shot === "march") for (let k = 0; k < 9; k++) machine(ctx2, k, 150 + k * 233 % 1e3, 480 + k % 3 * 70 + m * 14, 1 + k % 3 * 0.5 + m * 0.15, at);
  if (cue.shot === "leader") hero(ctx2, "cyclops", 640, 830, 8 + m * 0.4, at);
  if (cue.shot === "beam") {
    for (let k = 0; k < 5; k++) {
      const x = 560 + k * 150;
      if (m < 0.8 + k * 0.2) machine(ctx2, k, x, 570, 1.6, at);
      blast(ctx2, x, 500, m - 0.8 - k * 0.2);
    }
    hero(ctx2, "cyclops", 200, 590, 3, at);
    if (m > 0.6) {
      ctx2.fillStyle = "#ffe9a6";
      ctx2.fillRect(280, 368, Math.min(1e3, (m - 0.6) * 750), 26);
    }
  }
  if (cue.shot === "buckler") {
    const pts = [[260, 440], [800, 330], [1080, 480], [620, 520], [260, 440]];
    const k = Math.max(0, Math.min(3.999, (m - 0.5) / 0.48)), n = Math.floor(k), f = k - n;
    pts.slice(1, 4).forEach(([x2, y2], j) => {
      machine(ctx2, j + 1, x2, y2 + 70, 1.6, at);
      blast(ctx2, x2, y2, k - j - 1);
    });
    hero(ctx2, "captain", 190, 600, 3.2, at);
    const x = pts[n][0] + (pts[n + 1][0] - pts[n][0]) * f, y = pts[n][1] + (pts[n + 1][1] - pts[n][1]) * f;
    ctx2.strokeStyle = "#8fe3ff";
    ctx2.lineWidth = 12;
    ctx2.beginPath();
    ctx2.arc(x, y, 30, 0, 7);
    ctx2.stroke();
  }
  if (cue.shot === "leap") {
    const k = Math.min(1, m / 1.4);
    for (let j = 0; j < 4; j++) {
      const x = 330 + j * 210;
      if (k < 1) machine(ctx2, j, x, 590, 1.5, at);
      blast(ctx2, x, 540, m - 1.4);
    }
    hero(ctx2, "beast", 100 + k * 540, 600 - Math.sin(k * Math.PI) * 430, 3.5, at);
    if (k === 1) {
      ctx2.strokeStyle = "#c4e86b";
      ctx2.lineWidth = 8;
      ctx2.beginPath();
      ctx2.ellipse(640, 600, (m - 1.4) * 600, (m - 1.4) * 130, 0, 0, 7);
      ctx2.stroke();
    }
  }
  if (cue.shot === "montage") {
    const ids = ["gambit", "mystique", "nightcrawler", "yelena", "shangchi", "mrfantastic", "thor", "steve"];
    const show2 = reduce2 ? ids : [ids[Math.min(7, Math.floor(l / 0.47))]];
    show2.forEach((id, j) => hero(ctx2, id, reduce2 ? 90 + j * 157 : 640, reduce2 ? 600 : 650, reduce2 ? 1.8 : 5.5, at));
  }
  if (cue.shot === "charge") {
    ctx2.fillStyle = "#0d0912";
    const rise = 560 - Math.min(1, m / 2) * 330;
    ctx2.beginPath();
    ctx2.ellipse(960, rise, 170, 105, 0, 0, 7);
    ctx2.fill();
    ctx2.fillRect(850, rise, 40, 420);
    ctx2.fillRect(1030, rise, 40, 420);
    ctx2.fillStyle = "#ffc14d";
    ctx2.fillRect(885, rise - 12, 130, 18);
    Object.keys(HEROES).forEach((id, j) => hero(ctx2, id, 40 + j * 62 + m * 55, 600 + j % 3 * 35, 1.3, at + j * 0.1));
  }
  ctx2.restore();
  if (!reduce2) {
    const hit = HITS.findLast((h) => t >= h);
    if (hit !== void 0 && t - hit < 0.18) {
      ctx2.fillStyle = `rgba(255,236,200,${0.14 * (1 - (t - hit) / 0.18)})`;
      ctx2.fillRect(0, 0, 1280, 720);
    }
  }
  ctx2.textAlign = "center";
  ctx2.fillStyle = "#fff";
  ctx2.font = "bold 34px system-ui, sans-serif";
  ctx2.fillText(cue.caption, 640, 695);
  if (t >= 20.2) {
    ctx2.font = "bold 82px system-ui, sans-serif";
    ctx2.fillStyle = "#ffd36b";
    ctx2.fillText("Sentinel Showdown", 640, 110);
  }
  const dark = Math.max(1 - t / 0.6, (t - 21.6) / 0.47);
  if (dark > 0) {
    ctx2.fillStyle = `rgba(0,0,0,${Math.min(0.92, dark)})`;
    ctx2.fillRect(0, 0, 1280, 720);
  }
}
function playIntro({ sound, reduce: reduce2, shared = false, onDone = () => {}, onSkip = () => {} }) {
  const box = document.createElement("div");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", shared ? "Shared room opening sequence" : "Opening sequence");
  box.style.cssText = "position:fixed;inset:0;z-index:1000;background:#000;display:flex;align-items:center;justify-content:center;touch-action:pan-x pan-y";
  box.innerHTML = '<canvas width="1280" height="720" style="width:100%;height:100%;object-fit:contain"></canvas><div style="position:absolute;top:calc(14px + env(safe-area-inset-top,0px));left:12px;max-width:calc(100% - 170px);padding:9px 12px;border:1px solid rgba(242,182,50,.45);border-radius:9px;background:rgba(6,11,20,.78);color:#ffd36b;font:800 11px/1.35 system-ui,sans-serif;letter-spacing:.08em">' + (shared ? 'ANY PLAYER CAN SKIP FOR THE WHOLE ROOM' : 'OPENING SEQUENCE') + '</div><button id="intro-skip" type="button" aria-label="' + (shared ? 'Skip intro for everyone' : 'Skip intro') + '" style="position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:12px;min-width:132px;min-height:48px;padding:0 14px;font:bold 15px system-ui;border:1px solid #ffd36b;border-radius:10px;background:linear-gradient(180deg,#ffd36b,#f2b632);color:#17120a;cursor:pointer">' + (shared ? 'Skip for everyone' : 'Skip intro') + '</button>';
  document.body.append(box);
  const ctx2 = box.querySelector("canvas").getContext("2d");
  const skipButton = box.querySelector("#intro-skip");
  let song = null;
  if (sound) {
    song = new Audio(INTRO_SONG);
    song.play()?.catch(() => {});
  }
  let start = performance.now();
  let raf3 = 0, done = false;
  const finish = (skipped = false) => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf3);
    song?.pause();
    window.removeEventListener("keydown", key, true);
    box.remove();
    if (activeIntroStop === stopFromRoom) activeIntroStop = null;
    if (skipped) onSkip();
    onDone();
  };
  const stopFromRoom = () => finish(false);
  activeIntroStop = stopFromRoom;
  const key = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === "KeyT") console.log("cue time", ((performance.now() - start) / 1e3).toFixed(2));
    if (["Space", "Enter", "Escape", "NumpadEnter"].includes(e.code)) finish(true);
  };
  window.addEventListener("keydown", key, true);
  skipButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    finish(true);
  });
  const tick = (now) => {
    if (song && !song.paused && song.currentTime > 0) start = now - song.currentTime * 1e3;
    const t = Math.max(0, (now - start) / 1e3);
    scene(ctx2, Math.min(t, END), reduce2);
    if (t >= END + HOLD) finish(false);
    else raf3 = requestAnimationFrame(tick);
  };
  raf3 = requestAnimationFrame(tick);
}
