// js/core/progress.js
var $2 = (sel, root = document) => root.querySelector(sel);
var fmt = (n) => Number(n).toLocaleString("en-US");
var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var modeLabel = (m) => m === "hardcore" ? "Hardcore" : "Classic";
var body = $2("#progress-body");
var filters = { hero: "all", mode: "all" };
function statCards(save) {
  const s = save.stats;
  const cards = [
    ["Personal best", fmt(s.bestScore), "gold"],
    ["Best wave", s.bestWave || "0", ""],
    ["Runs played", fmt(s.runs), ""],
    ["Sentinels destroyed", fmt(s.kills), ""]
  ];
  return `<div class="stat-grid">${cards.map(([k, v, c]) => `<div class="stat-card ${c}"><span class="stat-val">${v}</span><span class="stat-key">${k}</span></div>`).join("")}</div>`;
}
function heroTable(save) {
  const rows = HERO_LIST.map((h) => {
    const unlocked = save.unlocked.heroes.includes(h.id);
    const st = save.stats.byHero[h.id];
    return `<li class="hero-row ${unlocked ? "" : "locked"}">
      <span class="hero-dot" aria-hidden="true">${unlocked ? "&#9733;" : "&#128274;"}</span>
      <span class="hero-name">${esc(h.short || h.name)}</span>
      <span class="hero-meta">${unlocked ? st ? `${st.runs} run${st.runs === 1 ? "" : "s"} &middot; wave ${st.bestWave}` : "Not played yet" : "Locked"}</span>
      <span class="hero-best">${st ? fmt(st.best) : "&ndash;"}</span>
    </li>`;
  }).join("");
  return `<h3>Best score per hero</h3><ul class="hero-list">${rows}</ul>`;
}
function unlockTracker(save) {
  const items = Object.entries(UNLOCK_RULES).map(([id, rule]) => {
    const done = save.unlocked.heroes.includes(id);
    const { cur, ratio } = ruleProgress(rule, save.stats);
    const pct = done ? 100 : Math.round(ratio * 100);
    const label = done ? "Unlocked" : `${fmt(Math.min(cur, rule.value))} / ${fmt(rule.value)}`;
    return `<li class="unlock ${done ? "done" : ""}">
      <div class="unlock-top"><strong>${esc(heroName(id, true))}</strong><span>${label}</span></div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(heroName(id, true))} unlock progress"><i style="width:${pct}%"></i></div>
      <small>${esc(rule.text)}</small>
    </li>`;
  }).join("");
  return `<h3>Unlock tracker</h3><ul class="unlock-list">${items}</ul>`;
}
function achievementList(save) {
  const got = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).length;
  const items = ACHIEVEMENTS.map((a) => {
    const date = save.achievements[a.id];
    return `<li class="ach ${date ? "done" : ""}">
      <span class="ach-icon" aria-hidden="true">${date ? "&#127942;" : "&#9675;"}</span>
      <div><strong>${esc(a.name)}</strong><span>${esc(a.desc)}</span>
        ${a.costume ? `<small>Costume reward: ${esc(a.costume)}</small>` : ""}</div>
      <span class="ach-date">${date ? esc(date) : ""}</span>
    </li>`;
  }).join("");
  return `<h3>Achievements <span class="count">${got} / ${ACHIEVEMENTS.length}</span></h3><ul class="ach-list">${items}</ul>`;
}
function leaderboard() {
  const heroOpts = ['<option value="all">All heroes</option>', ...HERO_LIST.map((h) => `<option value="${h.id}" ${filters.hero === h.id ? "selected" : ""}>${esc(h.short || h.name)}</option>`)].join("");
  const modeOpts = [["all", "All modes"], ["classic", "Classic"], ["hardcore", "Hardcore"]].map(([v, l]) => `<option value="${v}" ${filters.mode === v ? "selected" : ""}>${l}</option>`).join("");
  const rows = getLeaderboard({ hero: filters.hero, mode: filters.mode, limit: 10 });
  const table = rows.length ? `<div class="table-wrap"><table class="board">
        <thead><tr><th>#</th><th>Player</th><th>Hero</th><th>Mode</th><th class="r">Wave</th><th class="r">Score</th><th>Date</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr class="${i === 0 ? "top" : ""}">
          <td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(heroName(r.hero, true))}</td>
          <td><span class="tag ${r.mode}">${modeLabel(r.mode)}</span></td>
          <td class="r">${r.wave}</td><td class="r">${fmt(r.score)}</td><td>${esc(r.date)}</td></tr>`).join("")}</tbody>
      </table></div>` : `<p class="empty">No runs yet for this filter. Play a round to get on the board!</p>`;
  return `<h3>Leaderboard <span class="count">top 10</span></h3>
    <div class="filters">
      <label>Hero <select id="lb-hero">${heroOpts}</select></label>
      <label>Mode <select id="lb-mode">${modeOpts}</select></label>
    </div>${table}`;
}
function resetSection() {
  return `<div class="danger-zone"><div><strong>Reset progress</strong><span>Deletes scores, unlocks and achievements. Settings are kept.</span></div>
    <button class="danger-btn" id="btn-reset" type="button">Reset data</button></div>`;
}
function render() {
  const save = load(true);
  const keepScroll = body.parentElement.scrollTop;
  body.innerHTML = [
    statCards(save),
    '<div class="two-col"><section>' + leaderboard() + "</section><section>" + heroTable(save) + "</section></div>",
    '<div class="two-col"><section>' + unlockTracker(save) + "</section><section>" + achievementList(save) + "</section></div>",
    resetSection()
  ].join("");
  body.parentElement.scrollTop = keepScroll;
}
function initProgress() {
  on("screen", (name) => {
    if (name === "progress") render();
  });
  body.addEventListener("change", (e) => {
    if (e.target.id === "lb-hero") {
      filters.hero = e.target.value;
      render();
      $2("#lb-hero").focus();
    }
    if (e.target.id === "lb-mode") {
      filters.mode = e.target.value;
      render();
      $2("#lb-mode").focus();
    }
  });
  const dlg = $2("#dlg-reset");
  body.addEventListener("click", (e) => {
    if (e.target.id === "btn-reset") {
      dlg.showModal();
      $2("#dlg-cancel").focus();
    }
  });
  $2("#dlg-cancel").addEventListener("click", () => dlg.close());
  $2("#dlg-confirm").addEventListener("click", () => {
    resetProgress();
    dlg.close();
    filters.hero = "all";
    filters.mode = "all";
    render();
    toast("Progress reset");
  });
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
  render();
}
