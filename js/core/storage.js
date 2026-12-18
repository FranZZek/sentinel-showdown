// js/core/storage.js
var SAVE_KEY = "sentinelShowdown.save";
var SAVE_VERSION = 3;
var MAX_RUNS = 300;
var HERO_LIST = [
  { id: "cyclops", name: "Cyclo" },
  { id: "beast", name: "Beastly" },
  { id: "captain", name: "Captain Harbor" },
  { id: "gambit", name: "Gambler" },
  { id: "nightcrawler", name: "Night Courier" },
  { id: "mystique", name: "Mystic" },
  { id: "yelena", name: "Yel Tempo" },
  { id: "shangchi", name: "Shang Riptide" },
  { id: "mrfantastic", name: "Mr. Stretch" },
  { id: "thor", name: "Thunder Quarry" },
  { id: "steve", name: "Stevie Crumb" }
];
var HERO_IDS = HERO_LIST.map((h) => h.id);
var heroName = (id, short = false) => {
  const h = HERO_LIST.find((x) => x.id === id);
  return h ? short && h.short ? h.short : h.name : id;
};
var STARTER_HEROES = ["cyclops", "beast", "captain"];
var MODES = ["classic", "hardcore"];
var UNLOCK_RULES = {
  mystique: { kind: "runs", value: 5, text: "Play 5 runs" },
  nightcrawler: { kind: "wave", value: 4, text: "Reach wave 4" },
  gambit: { kind: "wave", value: 5, text: "Reach wave 5" },
  yelena: { kind: "score", value: 1e4, text: "Score 10,000 in one run" },
  shangchi: { kind: "kills", value: 150, text: "Destroy 150 Sentinels in total" },
  mrfantastic: { kind: "wave", value: 8, text: "Reach wave 8" },
  thor: { kind: "score", value: 25e3, text: "Score 25,000 in one run" },
  steve: { kind: "wave", value: 10, text: "Reach wave 10" }
};
var ACHIEVEMENTS = [
  {
    id: "first_run",
    name: "Assemble!",
    desc: "Finish your first run",
    costume: null,
    test: (r, s) => s.runs >= 1
  },
  {
    id: "no_damage",
    name: "Untouchable",
    desc: "Clear a wave without taking damage",
    costume: "stealth",
    test: (r) => !!r.noDamageWave
  },
  {
    id: "combo_5",
    name: "Full Combo",
    desc: "Reach the x5 combo multiplier",
    costume: null,
    test: (r) => r.maxCombo >= 5
  },
  {
    id: "kills_100",
    name: "Scrap Collector",
    desc: "Destroy 100 Sentinels in total",
    costume: null,
    test: (r, s) => s.kills >= 100
  },
  {
    id: "kills_500",
    name: "Sentinel Slayer",
    desc: "Destroy 500 Sentinels in total",
    costume: "veteran",
    test: (r, s) => s.kills >= 500
  },
  {
    id: "wave_10",
    name: "Hold the Line",
    desc: "Reach wave 10",
    costume: "battle",
    test: (r, s) => s.bestWave >= 10
  },
  {
    id: "score_50k",
    name: "High Roller",
    desc: "Score 50,000 in one run",
    costume: "gold",
    test: (r, s) => s.bestScore >= 5e4
  },
  {
    id: "hardcore_5",
    name: "One Hit Wonder",
    desc: "Reach wave 5 in Hardcore mode",
    costume: "crimson",
    test: (r) => r.mode === "hardcore" && r.wave >= 5
  },
  {
    id: "boss_down",
    name: "Master Mold Down",
    desc: "Defeat a Mega Sentinel boss",
    costume: null,
    test: (r) => r.bosses >= 1
  }
];
function defaultSave() {
  return {
    version: SAVE_VERSION,
    introSeen: false,
    settings: { sound: true, reduceMotion: false, backgroundBattle: true },
    unlocked: { heroes: [...STARTER_HEROES], costumes: [] },
    achievements: {},
    // id -> ISO date earned
    wardrobe: {},
    // heroId -> { costume, aura, trail } (Part 8)
    stats: { runs: 0, kills: 0, bestScore: 0, bestWave: 0, byHero: {} },
    runs: []
    // newest last
  };
}
var num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
var isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
function migrate(data) {
  const out = defaultSave();
  if (!isObj(data)) return out;
  out.introSeen = !!data.introSeen;
  if (isObj(data.settings)) {
    out.settings.sound = data.settings.sound !== false;
    out.settings.reduceMotion = !!data.settings.reduceMotion;
    out.settings.backgroundBattle = data.settings.backgroundBattle !== false;
  }
  if (isObj(data.unlocked)) {
    const heroes = Array.isArray(data.unlocked.heroes) ? data.unlocked.heroes.filter((h) => HERO_IDS.includes(h)) : [];
    out.unlocked.heroes = [.../* @__PURE__ */ new Set([...STARTER_HEROES, ...heroes])];
    out.unlocked.costumes = Array.isArray(data.unlocked.costumes) ? data.unlocked.costumes.filter((c) => typeof c === "string") : [];
  }
  if (isObj(data.achievements)) {
    for (const a of ACHIEVEMENTS) if (typeof data.achievements[a.id] === "string") out.achievements[a.id] = data.achievements[a.id];
  }
  if (isObj(data.wardrobe)) out.wardrobe = data.wardrobe;
  if (Array.isArray(data.runs)) {
    out.runs = data.runs.map(cleanRun).filter(Boolean).slice(-MAX_RUNS);
  }
  if (isObj(data.stats)) {
    out.stats.runs = num(data.stats.runs);
    out.stats.kills = num(data.stats.kills);
    out.stats.bestScore = num(data.stats.bestScore);
    out.stats.bestWave = num(data.stats.bestWave);
    if (isObj(data.stats.byHero)) {
      for (const id of HERO_IDS) {
        const h = data.stats.byHero[id];
        if (isObj(h)) out.stats.byHero[id] = { runs: num(h.runs), best: num(h.best), kills: num(h.kills), bestWave: num(h.bestWave) };
      }
    }
  }
  if (num(data.version, 1) < 2 && !isObj(data.stats)) rebuildStats(out);
  out.version = SAVE_VERSION;
  return out;
}
function rebuildStats(save) {
  save.stats = { runs: 0, kills: 0, bestScore: 0, bestWave: 0, byHero: {} };
  for (const r of save.runs) applyRunToStats(save.stats, r);
}
function cleanRun(r) {
  if (!isObj(r) || !HERO_IDS.includes(r.hero)) return null;
  return {
    name: String(r.name || "Player").slice(0, 16),
    hero: r.hero,
    mode: MODES.includes(r.mode) ? r.mode : "classic",
    wave: Math.max(1, Math.floor(num(r.wave, 1))),
    score: Math.max(0, Math.floor(num(r.score))),
    kills: Math.max(0, Math.floor(num(r.kills))),
    maxCombo: Math.max(0, Math.floor(num(r.maxCombo))),
    bosses: Math.max(0, Math.floor(num(r.bosses))),
    noDamageWave: !!r.noDamageWave,
    seed: r.seed == null ? null : num(r.seed, null),
    date: typeof r.date === "string" ? r.date.slice(0, 10) : today()
  };
}
function today() {
  const d = /* @__PURE__ */ new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
var cache = null;
function load(force = false) {
  if (cache && !force) return cache;
  let data = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) data = JSON.parse(raw);
  } catch {
    data = null;
  }
  cache = migrate(data);
  return cache;
}
function commit() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(load()));
    return true;
  } catch {
    return false;
  }
}
var getSave = () => load();
window.addEventListener("storage", (e) => {
  if (e.key === SAVE_KEY) cache = null;
});
function applyRunToStats(stats, r) {
  stats.runs += 1;
  stats.kills += r.kills;
  stats.bestScore = Math.max(stats.bestScore, r.score);
  stats.bestWave = Math.max(stats.bestWave, r.wave);
  const h = stats.byHero[r.hero] || (stats.byHero[r.hero] = { runs: 0, best: 0, kills: 0, bestWave: 0 });
  h.runs += 1;
  h.kills += r.kills;
  h.best = Math.max(h.best, r.score);
  h.bestWave = Math.max(h.bestWave, r.wave);
}
function ruleProgress(rule, stats) {
  const cur = { wave: stats.bestWave, score: stats.bestScore, kills: stats.kills, runs: stats.runs }[rule.kind] || 0;
  return { cur, ratio: Math.min(1, cur / rule.value) };
}
function addRun(input2) {
  const run = cleanRun({ ...input2, date: input2 && input2.date });
  if (!run) {
    console.warn("addRun: invalid run (unknown hero?)", input2);
    return null;
  }
  const save = load();
  const prevBest = save.stats.bestScore;
  const prevHeroBest = (save.stats.byHero[run.hero] || {}).best || 0;
  save.runs.push(run);
  if (save.runs.length > MAX_RUNS) save.runs.splice(0, save.runs.length - MAX_RUNS);
  applyRunToStats(save.stats, run);
  const unlockedHeroes = [];
  for (const [id, rule] of Object.entries(UNLOCK_RULES)) {
    if (!save.unlocked.heroes.includes(id) && ruleProgress(rule, save.stats).ratio >= 1) {
      save.unlocked.heroes.push(id);
      unlockedHeroes.push(id);
    }
  }
  const earned = [];
  for (const a of ACHIEVEMENTS) {
    if (!save.achievements[a.id] && a.test(run, save.stats)) {
      save.achievements[a.id] = run.date;
      if (a.costume && !save.unlocked.costumes.includes(a.costume)) save.unlocked.costumes.push(a.costume);
      earned.push(a.id);
    }
  }
  commit();
  return {
    run,
    newRecord: run.score > prevBest,
    newHeroRecord: run.score > prevHeroBest,
    unlockedHeroes,
    achievements: earned
  };
}
function getLeaderboard({ hero: hero2 = "all", mode = "all", limit = 10 } = {}) {
  return load().runs.filter((r) => (hero2 === "all" || r.hero === hero2) && (mode === "all" || r.mode === mode)).slice().sort((a, b) => b.score - a.score || (a.date < b.date ? 1 : -1)).slice(0, limit);
}
function setSetting(key, value) {
  load().settings[key] = value;
  commit();
}
function setWardrobe(id, value) {
  load().wardrobe[id] = value;
  commit();
}
function setIntroSeen(v) {
  load().introSeen = !!v;
  commit();
}
function resetProgress() {
  const keep = load().settings;
  cache = defaultSave();
  cache.settings = { ...keep };
  commit();
}
window.sentinel = {
  addRun,
  getSave,
  resetProgress,
  /** sentinel.demo(8) adds 8 random runs so the Progress screen has something to show. */
  demo(n = 8) {
    const names = ["Alex", "Mika", "Jo", "Sam", "Riley"];
    const out = [];
    for (let i = 0; i < n; i++) {
      const wave = 1 + Math.floor(Math.random() * 12);
      out.push(addRun({
        name: names[i % names.length],
        hero: HERO_IDS[Math.floor(Math.random() * 4)],
        mode: Math.random() < 0.25 ? "hardcore" : "classic",
        wave,
        score: Math.floor(wave * (800 + Math.random() * 2500)),
        kills: wave * (4 + Math.floor(Math.random() * 8)),
        maxCombo: 1 + Math.floor(Math.random() * 5),
        bosses: wave >= 5 ? 1 : 0,
        noDamageWave: Math.random() < 0.3
      }));
    }
    return out;
  }
};
