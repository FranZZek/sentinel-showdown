// js/ui/ui.js
var $ = (sel, root = document) => root.querySelector(sel);
var $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
var screens = new Map($$(".screen").map((el2) => [el2.dataset.screen, el2]));
var stack = [];
var current = null;
var listeners = { change: [], screen: [] };
function on(evt, fn) {
  listeners[evt].push(fn);
}
function show(name, { push = true } = {}) {
  const next2 = screens.get(name);
  if (!next2 || name === current) return;
  if (current) screens.get(current).classList.remove("active");
  if (push) stack.push(name);
  current = name;
  next2.classList.add("active");
  next2.scrollTop = 0;
  requestAnimationFrame(() => {
    if (next2.hasAttribute("data-nofocus")) {
      if (document.activeElement) document.activeElement.blur();
      return;
    }
    const first = $(".menu-btn.primary, .back-btn", next2) || $("button, input", next2);
    if (first) first.focus({ preventScroll: true });
  });
  listeners.screen.forEach((fn) => fn(name));
}
function home() {
  stack.length = 0;
  show("menu");
}
function back() {
  if (stack.length <= 1) return;
  stack.pop();
  const prev = stack[stack.length - 1];
  show(prev, { push: false });
}
var toastTimer = 0;
function toast(msg, ms = 2200) {
  const el2 = $("#toast");
  el2.textContent = msg;
  el2.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el2.classList.remove("show"), ms);
}
var getSettings = () => load().settings;
function applySettings() {
  document.documentElement.dataset.reduceMotion = String(getSettings().reduceMotion);
  listeners.change.forEach((fn) => fn(getSettings()));
}
function initSettings() {
  const sound = $("#set-sound");
  const motion = $("#set-motion");
  sound.checked = getSettings().sound;
  motion.checked = getSettings().reduceMotion;
  const battle = $("#set-battle");
  battle.checked = getSettings().backgroundBattle;
  battle.addEventListener("change", () => {
    setSetting("backgroundBattle", battle.checked);
    applySettings();
  });
  sound.addEventListener("change", () => {
    setSetting("sound", sound.checked);
    applySettings();
  });
  motion.addEventListener("change", () => {
    setSetting("reduceMotion", motion.checked);
    applySettings();
  });
  $("#btn-replay-intro").addEventListener("click", () => {
    setIntroSeen(false);
    toast("Intro will play on your next Play");
  });
  applySettings();
}
function initUI() {
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) {
      show(go.dataset.go);
      return;
    }
    if (e.target.closest("[data-back]")) back();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (current !== "game" && !document.querySelector("dialog[open]")) back();
      return;
    }
    if (current === "menu" && ["ArrowDown", "ArrowUp", "w", "W", "s", "S"].includes(e.key)) {
      const btns = $$(".menu-btn", screens.get("menu"));
      let i = btns.indexOf(document.activeElement);
      const down = e.key === "ArrowDown" || e.key === "s" || e.key === "S";
      i = i < 0 ? 0 : (i + (down ? 1 : -1) + btns.length) % btns.length;
      btns[i].focus();
      e.preventDefault();
    }
  });
  initSettings();
  show("menu");
}
// ---- Shared rooms: spectator bar + match-over scoreboard (part 2) ----
// A player who dies while teammates are still alive watches them from the game screen.
// `handlers`: { prev, next, leave }. Hidden again when the match ends or the game screen closes.
function showSpectatorBar(handlers) {
  let bar = document.getElementById("spectator-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "spectator-bar";
    bar.style.cssText = "position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:850;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:96vw";
    for (const [key, label] of [["prev", "◀ Prev"], ["next", "Next ▶"], ["leave", "Leave match"]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.dataset.act = key;
      b.className = "small-btn";
      b.style.cssText = "min-height:44px;padding:0 16px";
      bar.append(b);
    }
    document.body.append(bar);
  }
  for (const b of bar.querySelectorAll("button")) b.onclick = () => handlers[b.dataset.act]?.();
  bar.querySelector('[data-act="leave"]').textContent = handlers.leaveLabel || "Leave match";
  bar.hidden = false;
}
function hideSpectatorBar() {
  const bar = document.getElementById("spectator-bar");
  if (bar) bar.hidden = true;
}
// Shared scoreboard + statistics, shown to every player when the whole room is out.
// `result`: { reason, wave, kills, time, you, players: [{ id, name, hero, score, wave, kills, maxCombo, bosses, out }] }
function showMatchOver(result, actions2) {
  hideSpectatorBar();
  const card = modal(result.reason === "host-left" ? "Host left the match" : "Match over");
  card.style.maxWidth = "560px";
  const mins = Math.floor(result.time / 60), secs = Math.floor(result.time % 60);
  el("p", `Team result: wave ${Math.max(1, result.wave)}  ·  ${result.kills.toLocaleString()} kills  ·  ${mins}:${String(secs).padStart(2, "0")} survived`, card);
  const wrap = el("div", "", card);
  wrap.style.cssText = "overflow-x:auto;margin:8px 0";
  const table = el("table", "", wrap);
  table.style.cssText = "width:100%;border-collapse:collapse;font-size:15px;text-align:left";
  const addRow = (cells, head, mine) => {
    const tr = el("tr", "", table);
    cells.forEach((v, i) => {
      const td = el(head ? "th" : "td", String(v), tr);
      td.style.cssText = `padding:6px 8px;white-space:nowrap;border-bottom:1px solid rgba(255,255,255,.15);text-align:${i > 1 ? "right" : "left"}${mine ? ";color:#ffd36b;font-weight:700" : ""}`;
    });
  };
  addRow(["#", "Player", "Score", "Wave", "Kills", "Combo"], true, false);
  result.players.forEach((p, i) => addRow([
    i + 1,
    `${p.name} (${HEROES[p.hero]?.name || p.hero})`,
    p.score.toLocaleString(),
    p.wave,
    p.kills,
    `x${p.maxCombo}`
  ], false, p.id === result.you));
  const top = result.players[0];
  if (top) el("h3", `Top score: ${top.name}, ${top.score.toLocaleString()}`, card);
  button(window.sentinelOnlineInRoom?.() ? "Back to room" : "Play menu", card, actions2.choose);
  button("Main menu", card, actions2.menu);
  card.tabIndex = -1;
  card.style.outline = "none";
  card.focus();
  card.style.pointerEvents = "none";
  setTimeout(() => {
    card.style.pointerEvents = "";
  }, 600);
}
