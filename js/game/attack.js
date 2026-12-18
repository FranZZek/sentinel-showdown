// js/game/attack.js
var KEY = "sshow-attack";
var attackMode = { auto: true };
function initAttackToggle() {
  try {
    attackMode.auto = localStorage.getItem(KEY) !== "manual";
  } catch {
  }
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "attack-toggle";
  const show2 = () => {
    btn.textContent = attackMode.auto ? "Attack: Automatic (tap to change)" : "Attack: Manual, J / click / ATK (tap to change)";
    for (const el2 of document.querySelectorAll("#touch-ui *")) if (el2.textContent.trim() === "ATK") el2.style.display = attackMode.auto ? "none" : "";
  };
  btn.onclick = () => {
    attackMode.auto = !attackMode.auto;
    try {
      localStorage.setItem(KEY, attackMode.auto ? "auto" : "manual");
    } catch {
    }
    show2();
  };
  document.getElementById("party-setup").closest("details").before(btn);
  show2();
}
