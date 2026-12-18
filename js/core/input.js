// js/core/input.js
var DEADZONE = 0.2;
var ACTIONS = ["attack", "ability1", "ability2", "ultimate"];
var KEY_MAP = {
  KeyJ: "attack",
  KeyK: "ability1",
  KeyQ: "ability1",
  KeyL: "ability2",
  KeyE: "ability2",
  Space: "ultimate"
};
var MOVE_KEYS = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  up: ["KeyW", "ArrowUp"],
  down: ["KeyS", "ArrowDown"]
};
var keys = /* @__PURE__ */ new Set();
var held = { attack: false };
var latched = { attack: false, ability1: false, ability2: false, ultimate: false };
var joy = { x: 0, y: 0 };
var pad = { x: 0, y: 0, attack: false, prev: [] };
var mouseDown = false;
var btnEls = {};
var lastCd = {};
var input = {
  enabled: false,
  // game is running and not paused: movement/actions are read
  screenActive: false,
  // game screen is visible: pause keys work
  touchMode: false,
  // show on-screen controls
  override: null,
  // test hook: { moveX, moveY } replaces real input
  onPause: null,
  // callback for Esc / P / gamepad Start / pause button
  onTouchMode: null,
  // callback when touch controls get switched on
  aim: { x: 0, y: 0, t: 0, active: false },
  // mouse aim in logical coordinates
  init({ canvas: canvas3, touchRoot, pauseBtn, screen }) {
    this.canvas = canvas3;
    this.screen = screen;
    window.addEventListener("keydown", (e) => {
      if (!this.screenActive) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (!e.repeat && this.onPause) this.onPause();
        e.preventDefault();
        return;
      }
      if (!this.enabled) return;
      const isMove = Object.values(MOVE_KEYS).some((list) => list.includes(e.code));
      const act = KEY_MAP[e.code];
      if (!isMove && !act) return;
      e.preventDefault();
      if (e.repeat) return;
      keys.add(e.code);
      if (act) latched[act] = true;
    });
    window.addEventListener("keyup", (e) => {
      keys.delete(e.code);
    });
    window.addEventListener("blur", () => this.reset());
    const toLogical = (e) => {
      const r = canvas3.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * WORLD.w, y: (e.clientY - r.top) / r.height * WORLD.h };
    };
    canvas3.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const p = toLogical(e);
      this.aim.x = p.x;
      this.aim.y = p.y;
      this.aim.t = performance.now();
      this.aim.active = true;
    });
    canvas3.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || !this.enabled) return;
      mouseDown = true;
      held.attack = true;
      latched.attack = true;
      const p = toLogical(e);
      this.aim.x = p.x;
      this.aim.y = p.y;
      this.aim.t = performance.now();
      this.aim.active = true;
    });
    window.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse" && mouseDown) {
        mouseDown = false;
        held.attack = false;
      }
    });
    screen.addEventListener("contextmenu", (e) => e.preventDefault());
    screen.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" && !this.touchMode) this.setTouchMode(true);
    }, { capture: true });
    pauseBtn.addEventListener("click", () => {
      if (this.onPause) this.onPause();
    });
    buildTouchUI(touchRoot, this);
    const coarse = window.matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch");
    this.setTouchMode(coarse);
  },
  setTouchMode(on2) {
    if (this.touchMode === on2) return;
    this.touchMode = on2;
    this.screen.classList.toggle("touch", on2);
    if (this.onTouchMode) this.onTouchMode(on2);
  },
  /** Clear everything that is "held" (on pause, blur, leaving the screen). */
  reset() {
    keys.clear();
    mouseDown = false;
    held.attack = false;
    joy.x = joy.y = 0;
    pad.x = pad.y = 0;
    pad.attack = false;
    for (const a of ACTIONS) latched[a] = false;
    for (const el2 of Object.values(btnEls)) el2.classList.remove("down");
    if (this._resetJoy) this._resetJoy();
  },
  /** Called once per fixed update step. */
  consume() {
    if (this.override) return { moveX: this.override.moveX, moveY: this.override.moveY, attack: false, ability1: false, ability2: false, ultimate: false };
    pollGamepad(this);
    const down = (list) => list.some((c) => keys.has(c));
    let kx = (down(MOVE_KEYS.right) ? 1 : 0) - (down(MOVE_KEYS.left) ? 1 : 0);
    let ky = (down(MOVE_KEYS.down) ? 1 : 0) - (down(MOVE_KEYS.up) ? 1 : 0);
    const km = Math.hypot(kx, ky);
    if (km > 1) {
      kx /= km;
      ky /= km;
    }
    let mx = kx, my = ky, best = km;
    for (const src of [joy, pad]) {
      const m = Math.hypot(src.x, src.y);
      if (m > best) {
        best = m;
        mx = src.x;
        my = src.y;
      }
    }
    const out = {
      moveX: mx,
      moveY: my,
      attack: held.attack || keys.has("KeyJ") || pad.attack || latched.attack,
      ability1: latched.ability1,
      ability2: latched.ability2,
      ultimate: latched.ultimate
    };
    for (const a of ACTIONS) latched[a] = false;
    return out;
  },
  /** Update the cooldown ring (0 = ready .. 1 = just used) and the "ready" glow on a touch button. */
  setCooldown(name, ratio, ready2 = false) {
    const el2 = btnEls[name];
    if (!el2) return;
    const key = name + ratio.toFixed(2) + ready2;
    if (lastCd[name] === key) return;
    lastCd[name] = key;
    el2.style.setProperty("--cd", ratio.toFixed(3));
    el2.classList.toggle("ready", ready2);
  },
  /** Small shake on a button, e.g. ultimate pressed while not charged. */
  denied(name) {
    const el2 = btnEls[name];
    if (!el2) return;
    el2.classList.remove("denied");
    void el2.offsetWidth;
    el2.classList.add("denied");
  }
};
function pollGamepad(api) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = [...pads].find((p) => p && p.connected);
  if (!gp) {
    pad.x = pad.y = 0;
    pad.attack = false;
    return;
  }
  let x = gp.axes[0] || 0, y = gp.axes[1] || 0;
  if (gp.buttons[14] && gp.buttons[14].pressed) x = -1;
  if (gp.buttons[15] && gp.buttons[15].pressed) x = 1;
  if (gp.buttons[12] && gp.buttons[12].pressed) y = -1;
  if (gp.buttons[13] && gp.buttons[13].pressed) y = 1;
  const m = Math.hypot(x, y);
  if (m < DEADZONE) {
    pad.x = pad.y = 0;
  } else {
    const s = Math.min(1, (m - DEADZONE) / (1 - DEADZONE)) / m;
    pad.x = x * s;
    pad.y = y * s;
  }
  const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  pad.attack = b(0);
  const edge = (i, fn) => {
    if (b(i) && !pad.prev[i]) fn();
  };
  edge(2, () => {
    latched.ability1 = true;
  });
  edge(3, () => {
    latched.ability2 = true;
  });
  edge(7, () => {
    latched.ultimate = true;
  });
  edge(5, () => {
    latched.ultimate = true;
  });
  edge(9, () => {
    if (api.onPause) api.onPause();
  });
  pad.prev = gp.buttons.map((btn) => btn.pressed);
}
function buildTouchUI(root, api) {
  root.innerHTML = `
    <div class="joy-zone"><div class="joy-base"><div class="joy-knob"></div></div></div>
    <div class="btn-cluster">
      <button type="button" tabindex="-1" class="tbtn t-ultimate" data-act="ultimate" aria-label="Ultimate"><b>ULT</b></button>
      <button type="button" tabindex="-1" class="tbtn t-ability2" data-act="ability2" aria-label="Ability 2"><b>2</b></button>
      <button type="button" tabindex="-1" class="tbtn t-ability1" data-act="ability1" aria-label="Ability 1"><b>1</b></button>
      <button type="button" tabindex="-1" class="tbtn t-attack" data-act="attack" aria-label="Attack"><b>ATK</b></button>
    </div>`;
  for (const el2 of root.querySelectorAll(".tbtn")) {
    const act = el2.dataset.act;
    btnEls[act] = el2;
    el2.addEventListener("pointerdown", (e) => {
      if (!api.enabled) return;
      e.preventDefault();
      el2.setPointerCapture(e.pointerId);
      el2.classList.add("down");
      latched[act] = true;
      if (act === "attack") held.attack = true;
    });
    const up = () => {
      el2.classList.remove("down");
      if (act === "attack") held.attack = mouseDown;
    };
    el2.addEventListener("pointerup", up);
    el2.addEventListener("pointercancel", up);
    el2.addEventListener("lostpointercapture", up);
  }
  const zone = root.querySelector(".joy-zone");
  const base = root.querySelector(".joy-base");
  const knob = root.querySelector(".joy-knob");
  let id = null, ox = 0, oy = 0;
  const reset = () => {
    id = null;
    joy.x = joy.y = 0;
    base.classList.remove("active");
    base.style.left = base.style.top = base.style.bottom = "";
    knob.style.transform = "";
  };
  api._resetJoy = reset;
  zone.addEventListener("pointerdown", (e) => {
    if (!api.enabled || id !== null) return;
    e.preventDefault();
    id = e.pointerId;
    zone.setPointerCapture(id);
    const r = zone.getBoundingClientRect();
    const half = base.offsetWidth / 2;
    ox = Math.min(Math.max(e.clientX - r.left, half + 8), r.width - half - 8);
    oy = Math.min(Math.max(e.clientY - r.top, half + 8), r.height - half - 8);
    base.style.left = ox - half + "px";
    base.style.top = oy - half + "px";
    base.style.bottom = "auto";
    base.classList.add("active");
    move(e);
  });
  const move = (e) => {
    const r = zone.getBoundingClientRect();
    const dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy;
    const radius = base.offsetWidth / 2;
    const len = Math.hypot(dx, dy);
    const k = len > radius ? radius / len : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const m = Math.min(1, len / radius);
    if (m < 0.12) {
      joy.x = joy.y = 0;
    } else {
      joy.x = dx / len * m;
      joy.y = dy / len * m;
    }
  };
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId === id) move(e);
  });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) zone.addEventListener(t, (e) => {
    if (e.pointerId === id) reset();
  });
}
