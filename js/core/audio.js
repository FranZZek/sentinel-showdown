// js/core/audio.js
var ac;
var master;
var noise;
var timer = 0;
var next = 0;
var step = 0;
var wanted = false;
var last2 = {};
var enabled = () => getSave().settings.sound;
function ready() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return false;
  if (!ac) {
    ac = new C();
    master = ac.createGain();
    master.gain.value = 0.4;
    master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === "suspended") ac.resume();
  return true;
}
function play(src, out, t, len, vol) {
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(1e-3, t + len);
  out.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + len);
}
function tone(type, f, to, len, vol, delay = 0, at = ac.currentTime + delay) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  o.frequency.exponentialRampToValueAtTime(to, at + len);
  play(o, o, at, len, vol);
}
function hiss(f, len, vol, delay = 0) {
  const s = ac.createBufferSource(), band = ac.createBiquadFilter();
  s.buffer = noise;
  band.type = "bandpass";
  band.frequency.value = f;
  s.connect(band);
  play(s, band, ac.currentTime + delay, len, vol);
}
var SFX = {
  hit: () => hiss(900, 0.07, 0.5),
  swing: () => hiss(2200, 0.1, 0.25),
  throw: () => tone("triangle", 500, 950, 0.1, 0.2),
  laser: () => tone("sawtooth", 1400, 220, 0.18, 0.2),
  zap: () => {
    hiss(3500, 0.3, 0.7);
    tone("square", 90, 40, 0.35, 0.3);
  },
  teleport: () => {
    tone("sine", 200, 1800, 0.16, 0.35);
    tone("sine", 1800, 300, 0.2, 0.25, 0.1);
  },
  shield: () => {
    tone("triangle", 330, 660, 0.25, 0.35);
    tone("triangle", 495, 990, 0.25, 0.2);
  },
  pickup: () => {
    tone("square", 660, 660, 0.08, 0.2);
    tone("square", 990, 990, 0.14, 0.2, 0.08);
  },
  click: () => tone("square", 700, 500, 0.04, 0.15),
  hurt: () => tone("sawtooth", 220, 60, 0.25, 0.5),
  boom: () => {
    tone("sine", 150, 35, 0.35, 0.8);
    hiss(400, 0.25, 0.5);
  },
  enemy: () => tone("square", 300, 120, 0.16, 0.12),
  roar: () => {
    tone("sawtooth", 110, 38, 1.3, 0.6);
    tone("sawtooth", 117, 42, 1.3, 0.5);
    hiss(250, 1.1, 0.7);
  },
  ult: () => {
    tone("sawtooth", 110, 880, 0.5, 0.35);
    hiss(1200, 0.6, 0.5, 0.1);
  },
  over: () => [440, 330, 220, 147].forEach((f, i) => tone("triangle", f, f * 0.97, 0.35, 0.4, i * 0.18))
};
function sfx(name) {
  if (!SFX[name] || !enabled() || !ready()) return;
  const t = ac.currentTime;
  if (t - (last2[name] ?? -9) < (name === "enemy" ? 0.25 : 0.06)) return;
  last2[name] = t;
  SFX[name]();
}
var BASS = [55, 55, 55, 65.4, 55, 55, 49, 51.9];
function schedule() {
  next = Math.max(next, ac.currentTime);
  for (; next < ac.currentTime + 0.25; next += 0.21, step++) {
    const f = BASS[(step >> 2) % BASS.length];
    tone("sawtooth", f * 2, f * 2, 0.18, 0.1, 0, next);
    if (step % 4 === 0) tone("sine", 120, 40, 0.2, 0.4, 0, next);
    if (step % 16 === 10) tone("square", f * 8, f * 7.5, 0.5, 0.05, 0, next);
  }
}
function music(v) {
  wanted = v;
  clearInterval(timer);
  timer = 0;
  if (v && enabled() && ready()) timer = setInterval(schedule, 100);
}
function setSound(v) {
  if (master) master.gain.value = v ? 0.4 : 0;
  if (!v) {
    clearInterval(timer);
    timer = 0;
  } else if (wanted && !timer) music(true);
}
function initAudio() {
  const unlock = () => {
    if (enabled()) ready();
  };
  document.addEventListener("pointerdown", unlock);
  document.addEventListener("keydown", unlock);
  document.addEventListener("click", (e) => {
    if (e.target.closest("button, .switch") && !e.target.closest("#touch-ui")) sfx("click");
  });
}
