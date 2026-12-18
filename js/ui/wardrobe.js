// js/ui/wardrobe.js
var COSTUMES = { classic: null, stealth: "#2b3040", veteran: "#6b7358", battle: "#8c2f2f", gold: "#c9a227", crimson: "#b0103a" };
var HINTS = { stealth: "clear a wave untouched", veteran: "destroy 500 machines", battle: "reach wave 10", gold: "score 50,000", crimson: "Hardcore wave 5" };
var AURAS = { "": "Hero colour", "#ff5266": "Red", "#4fb3ff": "Blue", "#6fe0a0": "Green", "#ffd36b": "Gold", "#c58bff": "Violet" };
var TRAILS = { none: "No trail", ghost: "Afterimage", sparks: "Sparks", stars: "Starlight" };
function look(id) {
  const w = getSave().wardrobe[id] || {};
  return { costume: w.costume || "classic", aura: w.aura || "", trail: w.trail || "none", skin: COSTUMES[w.costume] || null };
}
function initWardrobe(on2) {
  const body2 = document.querySelector("#screen-wardrobe .panel-body");
  body2.textContent = "";
  let id = "cyclops", raf3 = 0;
  const canvas3 = document.createElement("canvas");
  canvas3.width = 300;
  canvas3.height = 300;
  canvas3.style.cssText = "display:block;margin:0 auto;max-width:100%";
  const controls = document.createElement("div");
  body2.append(canvas3, controls);
  const ctx2 = canvas3.getContext("2d");
  const select = (label, options, value, change) => {
    const wrap = document.createElement("label"), s = document.createElement("select");
    wrap.textContent = label;
    wrap.style.cssText = "display:block;margin:8px 0";
    s.style.cssText = "display:block;width:100%;min-height:48px;font-size:16px";
    for (const [v, text, locked] of options) {
      const o = new Option(text, v);
      o.disabled = !!locked;
      s.add(o);
    }
    s.value = value;
    s.onchange = () => change(s.value);
    wrap.append(s);
    controls.append(wrap);
  };
  const render2 = () => {
    controls.textContent = "";
    const w = look(id), open = getSave().unlocked.costumes;
    const set = (key, v) => {
      setWardrobe(id, { costume: w.costume, aura: w.aura, trail: w.trail, [key]: v });
      render2();
    };
    select("Hero", Object.entries(HEROES).map(([k, h]) => [k, h.name]), id, (v) => {
      id = v;
      render2();
    });
    select("Costume", Object.keys(COSTUMES).map((k) => {
      const locked = k !== "classic" && !open.includes(k);
      return [k, locked ? `${k} (locked: ${HINTS[k]})` : k, locked];
    }), w.costume, (v) => set("costume", v));
    select("Aura", Object.entries(AURAS), w.aura, (v) => set("aura", v));
    select("Trail", Object.entries(TRAILS), w.trail, (v) => set("trail", v));
  };
  const tick = (now) => {
    const w = look(id);
    ctx2.clearRect(0, 0, 300, 300);
    ctx2.save();
    ctx2.translate(150, 275);
    ctx2.scale(2.6, 2.6);
    drawHero(ctx2, { hero: id, skin: w.skin, noLabel: true, combat: { inv: 0 }, player: { face: 0, vx: 0, vy: 0, swing: 0 } }, 0, 0, now, w.aura || HEROES[id].aura);
    ctx2.restore();
    raf3 = requestAnimationFrame(tick);
  };
  on2("screen", (name) => {
    cancelAnimationFrame(raf3);
    if (name === "wardrobe") {
      render2();
      raf3 = requestAnimationFrame(tick);
    }
  });
}
