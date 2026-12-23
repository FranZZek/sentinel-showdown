// js/multiplayer/party.js
var session = { mode: "classic", party: null, online: null };
var activeIntroStop = null;
var onlineIntroPending = false;
var newSeed = () => Date.now() >>> 0 || 1;
var NAME_KEY = "sshow-name";
var cleanName = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 12).trim();
var savedName = () => {
  try {
    return cleanName(localStorage.getItem(NAME_KEY));
  } catch {
    return "";
  }
};
var playerName = () => session.party ? session.party.names[session.party.results.length] : cleanName(document.getElementById("on-name")?.value) || savedName() || "Player";
var el = (tag, text, parent, cls) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  parent?.append(e);
  return e;
};
var button = (text, parent, fn) => {
  const b = el("button", text, parent, "small-btn");
  b.type = "button";
  b.style.cssText = "min-height:48px;margin:4px";
  b.onclick = fn;
  return b;
};
var field = (label, parent) => {
  const i = el("input", "", parent);
  i.placeholder = label;
  i.setAttribute("aria-label", label);
  i.style.cssText = "min-height:48px;width:100%;margin:4px 0;padding:0 10px;font-size:16px";
  return i;
};
function closeModal() {
  document.getElementById("modal")?.remove();
}
function modal(title) {
  closeModal();
  const back2 = el("div", "", document.body);
  back2.id = "modal";
  back2.setAttribute("role", "dialog");
  back2.style.cssText = "position:fixed;inset:0;z-index:900;background:rgba(8,10,20,.9);color:#fff;display:flex;overflow:auto;padding:16px;text-align:center";
  const card = el("div", "", back2);
  card.style.cssText = "margin:auto;max-width:420px;width:100%";
  el("h2", title, card);
  return card;
}
function initParty() {
  const root = document.getElementById("party-setup");
  const draw = () => {
    root.textContent = "";
    const p = session.party;
    if (p) {
      el("h3", `${playerName()}, pick your hero (${p.results.length + 1} of ${p.names.length})`, root);
      button("Cancel party", root, () => {
        session.party = null;
        draw();
      });
      return;
    }
    const mode = button("", root, () => {
      session.mode = session.mode === "classic" ? "hardcore" : "classic";
      draw();
    });
    mode.textContent = session.mode === "classic" ? "Mode: Classic, 3 hearts" : "Mode: Hardcore, 1 hit, score x2";
    const names = field("Party names, 2 to 6, separated by commas", root);
    const note = el("p", "", root);
    button("Start party", root, () => {
      const list = names.value.split(",").map((n) => n.trim().slice(0, 16)).filter(Boolean);
      if (list.length < 2 || list.length > 6) {
        note.textContent = "Enter 2 to 6 names.";
        return;
      }
      session.party = { names: list, results: [], seed: newSeed(), mode: session.mode };
      draw();
    });
    const code = field("Paste a friend’s share code", root);
    button("Compare", root, () => {
      try {
        const [n, h, score2, seed, m] = JSON.parse(decodeURIComponent(atob(code.value.trim())));
        note.textContent = `${n} scored ${Number(score2).toLocaleString()} with ${HEROES[h].name} (${m}, seed ${Number(seed)}).`;
      } catch {
        note.textContent = "That code could not be read. Copy the whole code and try again.";
      }
    });
  };
  draw();
  return draw;
}
function podium(actions2) {
  const p = session.party, card = modal("Podium");
  [...p.results].sort((a, b) => b.score - a.score).forEach((r, i) => el("p", `${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${r.name} (${HEROES[r.hero].name}): ${r.score.toLocaleString()}`, card));
  button("Rematch", card, () => {
    p.results = [];
    p.seed = newSeed();
    actions2.choose();
  });
  button("Menu", card, () => {
    session.party = null;
    actions2.menu();
  });
}
function showGameOver(state2, actions2) {
  const c = state2.combat, score2 = total(c), name = playerName(), card = modal("Game over");
  if (c.result?.newRecord) el("h3", "New record!", card).style.color = "#6fe0a0";
  for (const [label, v] of [["Kills", c.parts.kill], ["Wave bonuses", c.parts.wave], ["Survival", Math.floor(c.alive) * 10]]) el("p", `${label}: ${v.toLocaleString()}`, card);
  if (c.mode === "hardcore") el("p", "Hardcore: x2", card);
  el("h3", `${name}: ${score2.toLocaleString()} (wave ${Math.max(1, state2.waves.n)})`, card);
  const code = btoa(encodeURIComponent(JSON.stringify([name, state2.hero, score2, state2.waves.seed, c.mode])));
  const out = field("Share code", card);
  out.value = code;
  out.readOnly = true;
  out.onfocus = () => out.select();
  const p = session.party;
  if (p) {
    p.results.push({ name, hero: state2.hero, score: score2 });
    const last4 = p.results.length === p.names.length;
    button(last4 ? "Show podium" : `Next: ${playerName()}`, card, () => last4 ? podium(actions2) : actions2.choose());
  } else {
    button("Retry", card, actions2.retry);
    button(window.sentinelOnlineInRoom?.() ? "Back to room" : "Change hero", card, actions2.choose);
    button("Menu", card, actions2.menu);
  }
  card.tabIndex = -1;
  card.style.outline = "none";
  card.focus();
  card.style.pointerEvents = "none";
  setTimeout(() => {
    card.style.pointerEvents = "";
  }, 600);
}
