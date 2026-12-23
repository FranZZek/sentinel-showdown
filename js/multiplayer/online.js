// js/multiplayer/online.js
// PeerJS rooms. Rules (1.0.6):
//  - A room outlives a round. When a player's run ends (or they quit) they land back
//    in the room lobby, can change hero there, and stay in the room.
//  - The host starts the next round once everyone is back in the lobby with a hero.
//  - A Single player / Multiplayer switch can close or leave a room at any time,
//    and asks for confirmation first when a room is open.
var PREFIX = "sshow-race-";
var MODE_KEY = "sshow-mode";
function initOnline() {
  const box = document.createElement("div"), board = document.createElement("div");
  box.id = "online";
  board.id = "board";
  box.innerHTML = `<h3>Play with friends on other devices</h3><div id="on-mode" class="online-mode" role="group" aria-label="Play mode"><button id="on-mode-single" type="button" aria-pressed="false">Single player</button><button id="on-mode-multi" type="button" aria-pressed="true">Multiplayer</button></div><input id="on-name" maxlength="12" placeholder="Your name" autocomplete="nickname"><button id="on-host" type="button">Host a room</button><input id="on-code" maxlength="5" placeholder="Enter friend code" autocapitalize="characters" autocomplete="off" spellcheck="false"><button id="on-join" type="button">Join room</button><div id="on-room-card" class="online-room-card" hidden><span class="online-room-label">Friend party code</span><div class="online-code-row"><input id="on-room-code" type="text" value="" readonly aria-label="Friend party room code" autocomplete="off" spellcheck="false"><button id="on-copy-code" type="button">Copy code</button></div><span class="online-room-help">Share this code with friends. They can enter it above to join your room.</span><span id="on-copy-status" aria-live="polite"></span></div><button id="on-go" type="button" hidden disabled>Start together</button><button id="on-leave" type="button" hidden>Leave room</button><div id="on-roster" class="online-roster" aria-live="polite"><div class="online-roster-title">Room players</div><div class="online-roster-list">No room joined yet.</div></div><p id="on-note"></p>`;
  document.getElementById("party-setup").closest("details").before(box);
  document.body.append(board);

  const $4 = (id) => document.getElementById(id);
  const note = (message) => { $4("on-note").textContent = message; };
  const showRoomCode = (code, status = "") => {
    const clean = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    $4("on-room-code").value = clean;
    $4("on-room-card").hidden = !clean;
    $4("on-copy-status").textContent = status;
    $4("on-copy-code").textContent = "Copy code";
  };
  const copyRoomCode = async () => {
    const codeField = $4("on-room-code");
    const code = codeField.value;
    if (!code) return;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch (_) {}
    if (!copied) {
      codeField.focus();
      codeField.select();
      codeField.setSelectionRange(0, code.length);
      try { copied = document.execCommand("copy"); } catch (_) {}
    }
    $4("on-copy-status").textContent = copied ? "Code copied! Paste it to your friends." : "Code selected. Copy it with Ctrl+C or your device’s Copy menu.";
    $4("on-copy-code").textContent = copied ? "Copied!" : "Copy selected";
  };
  // The host's roster is the one source of truth for names (it numbers duplicates).
  const myName = () => roomMembers[localId()]?.name || cleanName($4("on-name").value) || "Player";
  const typedName = () => cleanName($4("on-name").value) || "Player";
  const uniqueName = (raw, id) => {
    const base = cleanName(raw) || "Player";
    const taken = new Set(Object.values(roomMembers).filter((m) => m.id !== id).map((m) => m.name.toLowerCase()));
    let name = base;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base.slice(0, 9).trim()} ${n}`;
    return name;
  };

  let peer = null, link = null, guests = [], rows = {};
  let hosting = false, roomCode = "", introTimer = 0;
  // inRoom: hosting or joined. connected: the room connection is actually up.
  // inGame: the game screen is showing. roundSeed: seed of the round the host is relaying.
  let inRoom = false, connected = false, inGame = false, roundSeed = null;
  let selectedHero = null, roomMembers = {};
  // Part 2: last row seen per player this round (kept after they leave, for the final scoreboard),
  // the round whose match-over has been sent, and when each guest last got a damage notice.
  let matchLog = {}, matchSentSeed = null, lastDamageAt = {}, revivesDue = {}, revivedWave = 0;
  let multi = true;
  try { multi = localStorage.getItem(MODE_KEY) !== "single"; } catch (_) {}

  const localId = () => hosting ? "host" : (peer?.id || "guest");
  const sendTo = (connection, message) => {
    if (connection?.open) {
      try { connection.send(message); } catch (err) { console.warn("Room send failed", err); }
    }
  };
  const send = (message) => guests.forEach((connection) => sendTo(connection, message));
  const connectedGuests = () => guests.filter((g) => g.open).length;
  const roster = () => Object.values(roomMembers).sort((a, b) => (a.id === "host" ? -1 : b.id === "host" ? 1 : a.name.localeCompare(b.name)));
  const normalizeLobbyPlayer = (raw) => {
    const hero = HEROES[raw?.hero] ? raw.hero : null;
    return {
      id: String(raw?.id || "").slice(0, 100),
      name: String(raw?.name || "Player").slice(0, 12),
      hero,
      ready: !!hero,
      playing: !!raw?.playing
    };
  };
  const allHaveHeroes = (list) => list.length >= 2 && list.every((player) => !!HEROES[player.hero]);
  // Ready to start = everyone has a hero and nobody is still inside a run.
  const allPlayersReady = (list = roster()) => allHaveHeroes(list) && list.every((player) => !player.playing);

  const renderLobby = () => {
    const rosterRoot = $4("on-roster");
    const listRoot = rosterRoot.querySelector(".online-roster-list");
    listRoot.replaceChildren();
    const members = roster();
    if (!members.length) {
      const empty = document.createElement("span");
      empty.textContent = inRoom ? "Waiting for room connection…" : "No room joined yet.";
      empty.style.color = "var(--muted)";
      listRoot.append(empty);
    }
    for (const player of members) {
      const row = document.createElement("div");
      row.className = "online-roster-player" + (player.playing ? " playing" : player.hero ? " ready" : "");
      const name = document.createElement("strong");
      name.textContent = player.name + (player.id === "host" ? " (Host)" : "");
      const status = document.createElement("span");
      const heroName = HEROES[player.hero]?.name || "";
      status.textContent = player.playing ? `PLAYING · ${heroName}` : player.hero ? `READY · ${heroName}` : "Choose a character";
      row.append(name, status);
      listRoot.append(row);
    }
    const go = $4("on-go");
    go.hidden = !hosting;
    go.disabled = !(hosting && allPlayersReady(members));
    go.textContent = members.some((p) => p.playing) ? "Round in progress…" : `Start together (${members.length}/2+)`;
    // One room at a time: lock host/join while a room is open and offer a way out.
    $4("on-host").disabled = inRoom;
    $4("on-join").disabled = inRoom;
    $4("on-code").disabled = inRoom;
    const leave = $4("on-leave");
    leave.hidden = !inRoom;
    leave.textContent = hosting ? "Close room" : "Leave room";
  };
  const idleNote = () => note("Host a room, share the code, and have everyone choose a character before starting. Or tap a hero to play on your own.");
  const updateLobbyNote = () => {
    if (!inRoom || session.online) return; // begin() writes its own messages during a run
    const members = roster();
    const playing = members.filter((p) => p.playing);
    if (playing.length) {
      note(hosting
        ? `Room code: ${roomCode}. A round is still running (${playing.map((p) => p.name).join(", ")}). You can change heroes while you wait.`
        : "A round is still running. You can change your hero now and you will be ready for the next one.");
    } else if (members.length < 2) {
      note(hosting ? `Room code: ${roomCode}. Waiting for at least one friend to join.` : "Connected to the room. Waiting for another player.");
    } else if (!allHaveHeroes(members)) {
      note(hosting ? `Room code: ${roomCode}. Everyone must choose a character before starting.` : "Everyone must choose a character before the host can start together.");
    } else if (hosting) {
      note(`Room code: ${roomCode}. All players are ready. Press Start together to play the opening sequence on every screen.`);
    } else {
      note("Character selected. Waiting for the host to start everyone together.");
    }
  };
  const sendLobby = () => {
    renderLobby();
    updateLobbyNote();
    if (hosting) send({ t: "lobby", players: roster() });
  };
  const replaceLobby = (list) => {
    if (!Array.isArray(list)) return;
    roomMembers = {};
    list.slice(0, 16).forEach((raw) => {
      const player = normalizeLobbyPlayer(raw);
      if (player.id) roomMembers[player.id] = player;
    });
    renderLobby();
    updateLobbyNote();
  };
  const drawBoard = (list) => {
    const ordered = list.slice().sort((a, b) => b.score - a.score);
    board.textContent = ordered.map((r, i) => `${i + 1}. ${r.name}  ${Number(r.score || 0).toLocaleString()}  W${r.wave || 0}${r.out ? "  OUT" : ""}`).join("\n");
  };
  const cleanPlayer = (raw, id, previous) => {
    const x = clamp(Number(raw.x) || 640, WORLD.play.x0, WORLD.play.x1);
    const y = clamp(Number(raw.y) || 512, WORLD.play.y0, WORLD.play.y1);
    const hero = HEROES[raw.hero] ? raw.hero : "cyclops";
    return {
      id: String(id),
      name: String(raw.name || "Player").slice(0, 12),
      hero,
      x, y,
      px: previous ? previous.x : x,
      py: previous ? previous.y : y,
      face: Number.isFinite(Number(raw.face)) ? Number(raw.face) : 0,
      vx: clamp(Number(raw.vx) || 0, -1200, 1200),
      vy: clamp(Number(raw.vy) || 0, -900, 900),
      swing: !!raw.swing,
      score: Math.max(0, Number(raw.score) || 0),
      wave: Math.max(0, Number(raw.wave) || 0),
      kills: Math.max(0, Math.floor(Number(raw.kills) || 0)),
      maxCombo: clamp(Math.floor(Number(raw.maxCombo) || 1), 1, 5),
      bosses: Math.max(0, Math.floor(Number(raw.bosses) || 0)),
      alive: Math.max(0, Number(raw.alive) || 0),
      out: !!raw.out,
      revives: Math.max(0, Math.floor(Number(raw.revives) || 0)),
      skin: typeof raw.skin === "string" ? raw.skin : null,
      aura: typeof raw.aura === "string" ? raw.aura : HEROES[hero].aura
    };
  };
  const applyPlayers = (list) => {
    const mine = hosting ? "host" : peer?.id;
    const old = new Map((state.remotePlayers || []).map((p) => [p.id, p]));
    state.remotePlayers = list
      .filter((p) => p.id !== mine)
      .map((p) => cleanPlayer(p, p.id, old.get(p.id)));
    drawBoard(list);
  };
  // ---- shared enemies: the host simulates, guests mirror ----
  // Host -> guests at ~18 Hz: { t:"enemies", seed, n, rest, banner, queueLen, list:[{id,type,x,y,hp,max,mode,t,stun,born,hurt,attack}] }.
  // Guests never run updateEnemies/updateWaves in a room; they reconcile by enemy id.
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const ENEMY_MODES = ["walk", "tell", "fire"];
  const packAttack = (a) => {
    if (!a) return null;
    const out = { kind: a.kind, x: r1(a.x), y: r1(a.y), r: r1(a.r) };
    if (a.x2 !== undefined) { out.x2 = r1(a.x2); out.y2 = r1(a.y2); }
    if (a.a0 !== undefined) { out.a0 = r3(a.a0); out.a1 = r3(a.a1); }
    return out;
  };
  const snapshotEnemies = () => {
    const w = state.waves;
    return {
      t: "enemies",
      seed: session.online.seed,
      n: w.n, rest: r2(w.rest), banner: r2(w.banner), queueLen: w.queue.length,
      list: state.enemies.map((e) => ({
        id: e.id, type: e.type, x: r1(e.x), y: r1(e.y), hp: r2(e.hp), max: r2(e.max),
        mode: e.mode, t: r2(e.t), stun: r2(e.stun), born: r2(Math.min(e.born, 1)), hurt: r2(e.hurt),
        attack: packAttack(e.attack)
      }))
    };
  };
  const cleanAttack = (a) => {
    if (!a || !["circle", "line", "summon"].includes(a.kind)) return null;
    if (a.kind === "line" && (a.x2 === undefined || a.y2 === undefined)) return null;
    const out = { kind: a.kind, x: Number(a.x) || 0, y: Number(a.y) || 0, r: Number(a.r) || 0 };
    if (a.x2 !== undefined) { out.x2 = Number(a.x2) || 0; out.y2 = Number(a.y2) || 0; }
    if (a.a0 !== undefined) { out.a0 = Number(a.a0) || 0; out.a1 = Number(a.a1) || 0; }
    return out;
  };
  const cleanEnemy = (raw) => {
    if (!raw || !Object.prototype.hasOwnProperty.call(TYPES, raw.type) || !Number.isInteger(Number(raw.id))) return null;
    const max = Math.max(1, Number(raw.max) || 1);
    return {
      id: Number(raw.id),
      type: raw.type,
      x: clamp(Number(raw.x) || 0, -200, WORLD.w + 200),
      y: clamp(Number(raw.y) || 0, WORLD.play.y0, WORLD.play.y1),
      hp: clamp(Number(raw.hp) || 0, 0, max),
      max,
      mode: ENEMY_MODES.includes(raw.mode) ? raw.mode : "walk",
      t: Math.max(0, Number(raw.t) || 0),
      stun: Math.max(0, Number(raw.stun) || 0),
      born: Math.max(0, Number(raw.born) || 0),
      hurt: Math.max(0, Number(raw.hurt) || 0),
      attack: cleanAttack(raw.attack)
    };
  };
  // Guest: adopt the host's enemy list and wave display fields. Existing enemies keep their
  // x/y/px/py (stepNetEnemies eases them toward tx/ty) so motion stays smooth between packets.
  const applyEnemies = (packet) => {
    if (hosting || !session.online || packet.seed !== session.online.seed) return;
    if (!state || state.waves.seed !== session.online.seed) return; // this round's game is not running here yet
    const w = state.waves;
    w.n = Math.max(0, Math.floor(Number(packet.n) || 0));
    w.rest = Number(packet.rest) || 0;
    w.banner = Math.max(0, Number(packet.banner) || 0);
    // Only the length is read on guests (wave-clear check), so a sparse array is enough.
    w.queue.length = clamp(Math.floor(Number(packet.queueLen) || 0), 0, 500);
    const old = new Map(state.enemies.map((e) => [e.id, e]));
    const seen = new Set(), next = [];
    for (const raw of (Array.isArray(packet.list) ? packet.list : []).slice(0, 64)) {
      const d = cleanEnemy(raw);
      if (!d || seen.has(d.id)) continue;
      seen.add(d.id);
      const e = old.get(d.id);
      if (!e) { next.push(makeNetEnemy(d)); continue; }
      e.tx = d.x; e.ty = d.y;
      e.hp = d.hp; e.max = d.max; e.mode = d.mode; e.t = d.t;
      e.stun = d.stun; e.born = d.born; e.hurt = d.hurt; e.attack = d.attack;
      next.push(e);
    }
    state.enemies.length = 0;
    state.enemies.push(...next);
  };
  // A guest whose room went away mid-run carries on solo: turn the mirrored enemies and wave
  // state back into ordinary local ones so the normal simulation can take over.
  const detachNetEnemies = () => {
    for (const e of state.enemies) { delete e.net; delete e.tx; delete e.ty; }
    state.waves.queue = [];
  };
  const makeLocalPlayer = () => {
    const s = window.sentinelGame?.state;
    if (!s) return null;
    const custom = look(s.hero);
    return {
      name: myName(), hero: s.hero,
      x: s.player.x, y: s.player.y, face: s.player.face,
      vx: s.player.vx, vy: s.player.vy, swing: s.player.swing > 0,
      score: total(s.combat), wave: s.waves.n, out: s.combat.over, revives: s.combat.revives || 0,
      kills: s.combat.kills, maxCombo: s.combat.maxCombo, bosses: s.combat.bosses, alive: s.combat.alive,
      skin: custom.skin, aura: custom.aura || HEROES[s.hero].aura
    };
  };
  // The host keeps relaying positions for as long as anyone is still in a run,
  // even when the host itself is already back in the lobby.
  const endRoundIfIdle = () => {
    if (hosting && roundSeed && !roster().some((p) => p.playing)) {
      roundSeed = null;
      rows = {};
    }
  };
  const broadcastPlayers = () => {
    const list = Object.values(rows);
    if (session.online) applyPlayers(list);
    if (roundSeed) send({ t: "players", seed: roundSeed, list });
  };
  const receivePlayer = (id, packet) => {
    if (!roundSeed || packet.seed !== roundSeed || !packet.player || !roomMembers[id]) return;
    rows[id] = cleanPlayer(packet.player, id, rows[id]);
    rows[id].name = roomMembers[id].name;
    // A pose sent before the guest heard about its revival still says "out": ignore that.
    if (rows[id].revives < (revivesDue[id] || 0)) rows[id].out = false;
    matchLog[id] = rows[id];
  };
  // ---- part 2: authoritative combat, kills, damage and the shared match end ----
  // guest -> host: hit {id,dmg,ult,by}, control {id,stun,dx,dy}
  // host -> guest(s): kill {id,by,type,points,ult}, damage {dmg}, match-over {scoreboard + stats}
  // The host validates and applies everything; guests only ever display what the host reports.
  const MAX_GUEST_DMG = 40;
  const sendToPlaying = (message) => guests.forEach((g) => { if (g.open && roomMembers[g.peer]?.playing) sendTo(g, message); });
  const roundOn = (seed) => !!session.online && seed === session.online.seed && !!state && state.waves.seed === seed;
  const num = (v, max = 1e9) => clamp(Math.floor(Number(v) || 0), 0, max);
  const cleanBoard = (raw) => {
    const players = (Array.isArray(raw.players) ? raw.players : []).slice(0, 16).map((p) => ({
      id: String(p?.id || "").slice(0, 100),
      name: String(p?.name || "Player").slice(0, 12),
      hero: HEROES[p?.hero] ? p.hero : "cyclops",
      score: num(p?.score), wave: num(p?.wave, 9999), kills: num(p?.kills, 99999),
      maxCombo: clamp(num(p?.maxCombo, 5), 1, 5), bosses: num(p?.bosses, 999),
      alive: Math.max(0, Number(p?.alive) || 0), out: !!p?.out
    })).sort((a, b) => b.score - a.score);
    return {
      reason: String(raw.reason || "all-dead").slice(0, 20),
      wave: num(raw.wave, 9999), kills: num(raw.kills, 999999), time: Math.max(0, Number(raw.time) || 0),
      players
    };
  };
  // Host: final standings from the last pose packet of every player in this round (plus me, live).
  const buildMatchOver = (reason) => {
    const all = { ...matchLog };
    const mine = makeLocalPlayer();
    if (mine) all.host = cleanPlayer({ ...mine, out: reason === "host-left" ? true : mine.out }, "host", null);
    const players = Object.values(all).map((r) => ({
      id: r.id, name: r.name, hero: r.hero, score: r.score, wave: r.wave, kills: r.kills,
      maxCombo: r.maxCombo, bosses: r.bosses, alive: r.alive,
      out: r.out || (r.id !== "host" && !roomMembers[r.id]?.playing)
    }));
    return {
      reason,
      wave: Math.max(0, ...players.map((p) => p.wave)),
      kills: players.reduce((sum, p) => sum + p.kills, 0),
      time: Math.max(0, ...players.map((p) => p.alive)),
      players
    };
  };
  // Everyone (host included): remember the result; main.js shows the scoreboard from the game-over step.
  const applyMatchOver = (packet) => {
    if (!roundOn(packet.seed)) return;
    state.matchResult = { ...cleanBoard(packet), you: localId() };
    if (!state.combat.over) endRun(state); // e.g. the host left while I was still alive
  };
  const sendMatchOver = (reason, local = true) => {
    if (!hosting || !session.online || matchSentSeed === session.online.seed) return;
    matchSentSeed = session.online.seed;
    const packet = { t: "match-over", seed: session.online.seed, ...buildMatchOver(reason) };
    sendToPlaying(packet);
    if (local) applyMatchOver(packet);
  };
  // Host: when a wave is cleared and somebody is still standing, everyone knocked out comes back.
  const checkRevive = () => {
    if (!hosting || !session.online || !roundOn(session.online.seed) || matchSentSeed === session.online.seed) return;
    const w = state.waves;
    if (!w.n || w.n <= revivedWave || w.queue.length || state.enemies.length) return;
    // Wait 1s into the break so a death on the wave's last hit has reached the host.
    if (w.rest <= 0 || w.rest > BREATHER - 1) return;
    const mates = roster().filter((m) => m.id !== "host" && m.playing && rows[m.id]);
    if (state.combat.over && !mates.some((m) => !rows[m.id].out)) return; // nobody survived
    revivedWave = w.n;
    for (const m of mates) {
      if (!rows[m.id].out) continue;
      revivesDue[m.id] = rows[m.id].revives + 1;
      rows[m.id].out = false;
      sendTo(guests.find((g) => g.peer === m.id), { t: "revive", seed: session.online.seed, wave: w.n });
    }
    reviveLocal(w.n);
  };
  // Host: the match ends once I am out and every other player in the round is out or gone.
  const checkMatchEnd = () => {
    if (!hosting || !session.online || matchSentSeed === session.online.seed) return;
    if (!roundOn(session.online.seed) || !state.combat.over) return;
    if (!roster().some((p) => p.id !== "host" && p.playing && !rows[p.id]?.out)) sendMatchOver("all-dead");
  };
  const receiveHit = (peerId, d) => {
    if (!roundOn(d.seed) || !roomMembers[peerId]?.playing || rows[peerId]?.out) return;
    const id = Number(d.id), dmg = Number(d.dmg);
    if (!Number.isInteger(id) || !Number.isFinite(dmg) || dmg <= 0 || dmg > MAX_GUEST_DMG) return;
    applyRemoteHit(state, id, dmg, !!d.ult, peerId); // `by` is the connection, never what the guest claims
  };
  const receiveControl = (peerId, d) => {
    if (!roundOn(d.seed) || !roomMembers[peerId]?.playing || rows[peerId]?.out) return;
    const id = Number(d.id);
    if (!Number.isInteger(id)) return;
    applyRemoteControl(state, id, clamp(Number(d.stun) || 0, 0, 4), clamp(Number(d.dx) || 0, -1400, 1400), clamp(Number(d.dy) || 0, -1400, 1400));
  };
  // Guest: the host says enemy `id` died. Show it, and score it if I landed the last hit.
  const onKill = (d) => {
    if (hosting || !roundOn(d.seed) || !Object.prototype.hasOwnProperty.call(TYPES, d.type)) return;
    const i = state.enemies.findIndex((e) => e.id === Number(d.id));
    if (i >= 0) {
      const e = state.enemies[i];
      burst(state, e.x, e.y - 40, "#ff8a4d", 10);
      if (d.type === "boss") { sfx("boom"); state.shake = 1; burst(state, e.x, e.y - 80, "#ff8a4d", 60); }
      state.enemies.splice(i, 1);
    }
    if (String(d.by) === localId()) creditKill(state, d.type, !!d.ult, clamp(Number(d.points) || TYPES[d.type].points, 0, 10000));
  };
  // Guest: the host says an enemy strike landed on me.
  const onDamage = (d) => {
    if (hosting || !roundOn(d.seed)) return;
    if (state.combat.shield > 0) sfx("shield");
    takeBlow(state, clamp(Math.round(Number(d.dmg) || 1), 1, 3));
  };

  const handleIntroSkip = (seed) => {
    if (!session.online || seed !== session.online.seed) return;
    if (hosting) send({ t: "intro-skip", seed });
    activeIntroStop?.();
  };

  // Mark this player as in a run (true) or back in the lobby (false) and tell the room.
  // `left` also removes their ghost from other players' arenas.
  const setPlaying = (flag, left = false) => {
    if (!inRoom) return;
    const id = localId();
    if (roomMembers[id]) {
      if (roomMembers[id].playing === flag && !left) return;
      roomMembers[id].playing = flag;
    }
    if (hosting) {
      if (flag && !roundSeed && session.online) roundSeed = session.online.seed;
      if (left) delete rows.host;
      if (!flag) endRoundIfIdle();
      sendLobby();
    } else {
      sendTo(link, { t: "status", playing: flag, left, seed: session.online?.seed });
      renderLobby();
      updateLobbyNote();
    }
  };
  // The player left the game screen: they are back in the room lobby, still in the room.
  const roundEnded = () => {
    // The host's machine runs the enemies, so if it leaves while guests are still fighting, the match ends for them.
    if (hosting && session.online && matchSentSeed !== session.online.seed && roster().some((p) => p.id !== "host" && p.playing)) sendMatchOver("host-left", false);
    const wasOnline = !!session.online;
    session.online = null;
    onlineIntroPending = false;
    state.remotePlayers = [];
    drawBoard([]);
    if (!wasOnline) return;
    if (inRoom) {
      setPlaying(false, true);
      toast("You are still in the room. Pick a hero and wait for the next round.");
    }
  };

  const begin = (data) => {
    if (session.online?.seed === data.seed && onlineIntroPending) return;
    const members = Array.isArray(data.players) ? data.players.map(normalizeLobbyPlayer) : roster();
    if (!allHaveHeroes(members)) {
      note("The match needs at least two players, and everyone must choose a character first.");
      return;
    }
    // A player still looking at their last game-over card is pulled into the new round.
    if (inGame) {
      inGame = false;
      closeModal();
      home();
    }
    replaceLobby(members);
    const mine = members.find((player) => player.id === localId());
    if (!mine?.hero) {
      note("Your character selection is missing. Rejoin the room and select a character.");
      return;
    }
    chosen.id = mine.hero;
    selectedHero = mine.hero;
    session.party = null;
    session.online = { seed: data.seed, mode: data.mode || "classic", host: hosting };
    rows = {};
    matchLog = {};
    matchSentSeed = null;
    lastDamageAt = {};
    revivesDue = {};
    revivedWave = 0;
    state.remotePlayers = [];
    drawBoard([]);
    onlineIntroPending = true;
    renderLobby();
    note(`Two or more players are ready. Opening sequence starting for ${members.length} players…`);
    clearTimeout(introTimer);
    const playTogether = () => {
      const settings = getSettings();
      playIntro({
        sound: settings.sound,
        reduce: settings.reduceMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        shared: true,
        onDone: () => {
          setIntroSeen(true);
          onlineIntroPending = false;
          note("Opening sequence complete. Entering the arena together.");
          show("game");
        },
        onSkip: () => {
          const message = { t: "intro-skip", seed: data.seed };
          if (hosting) send(message);
          else sendTo(link, message);
        }
      });
    };
    const delay = Math.max(0, (Number(data.introAt) || Date.now()) - Date.now());
    introTimer = setTimeout(playTogether, delay);
  };

  // Tear down all room state. The game itself is never interrupted: a run that is
  // already going simply carries on as a solo run.
  const resetRoom = (notifyGuests = false) => {
    clearTimeout(introTimer);
    if (!hosting && inRoom && session.online) detachNetEnemies();
    const oldPeer = peer;
    if (notifyGuests) send({ t: "room-closed" });
    else if (link) sendTo(link, { t: "leave" });
    peer = null;
    link = null;
    guests = [];
    rows = {};
    matchLog = {};
    hosting = false;
    inRoom = false;
    connected = false;
    roundSeed = null;
    selectedHero = null;
    roomMembers = {};
    roomCode = "";
    session.online = null;
    onlineIntroPending = false;
    state.remotePlayers = [];
    drawBoard([]);
    renderLobby();
    // Give the goodbye message a moment to leave before the connection is dropped.
    if (oldPeer) setTimeout(() => { try { oldPeer.destroy(); } catch (_) {} }, notifyGuests ? 300 : 150);
  };
  const leaveRoom = () => {
    resetRoom(hosting);
    showRoomCode("");
  };
  const hostGone = (message) => {
    const inRun = !!session.online;
    resetRoom(false);
    showRoomCode("");
    note(inRun ? `${message} Your current run carries on solo.` : message);
  };

  const openPeer = (id) => {
    if (!window.Peer) {
      note("Online play could not load. Check your connection and reload the game.");
      return null;
    }
    resetRoom();
    note("Connecting...");
    const p = id ? new window.Peer(id) : new window.Peer();
    p.on("error", (err) => {
      const message = `Connection problem (${err.type || "network"}). Check the code and try again.`;
      if (peer === p && !connected) {
        // The room never came up (bad code, taken code, no network): release the buttons again.
        resetRoom();
        showRoomCode("");
      }
      note(message);
    });
    return p;
  };

  // ---- confirmation dialog (used when a room would be closed or left) ----
  const askConfirm = ({ title, text, yes, no }, onYes) => {
    const dlg = $4("dlg-mode");
    if (!dlg || typeof dlg.showModal !== "function") {
      if (window.confirm(`${title}\n\n${text}`)) onYes();
      return;
    }
    $4("dlg-mode-title").textContent = title;
    $4("dlg-mode-text").textContent = text;
    $4("dlg-mode-confirm").textContent = yes;
    $4("dlg-mode-cancel").textContent = no;
    $4("dlg-mode-confirm").onclick = () => { dlg.close(); onYes(); };
    $4("dlg-mode-cancel").onclick = () => dlg.close();
    dlg.onclick = (event) => { if (event.target === dlg) dlg.close(); };
    dlg.showModal();
    $4("dlg-mode-cancel").focus();
  };
  const runNote = () => session.online ? " Your current run carries on solo." : "";
  const askLeaveRoom = ({ title, yes, no }, then) => {
    if (hosting) {
      const others = connectedGuests();
      const who = others ? ` with ${others} other player${others === 1 ? "" : "s"}` : "";
      const text = `You are hosting room ${roomCode}${who}. This closes the room${others ? " and disconnects everyone" : ""}.${runNote()}`;
      askConfirm({ title, text, yes, no }, then);
    } else {
      const text = `You are in room ${$4("on-room-code").value}. This takes you out of the room.${runNote()}`;
      askConfirm({ title, text, yes, no }, then);
    }
  };

  // ---- Single player / Multiplayer switch ----
  const applyMode = () => {
    box.dataset.mode = multi ? "multi" : "single";
    for (const [id, active] of [["on-mode-single", !multi], ["on-mode-multi", multi]]) {
      $4(id).classList.toggle("is-active", active);
      $4(id).setAttribute("aria-pressed", String(active));
    }
    if (!multi) {
      note("Single player: nothing is hosted and nobody can join you. Tap a hero to play. Switch to Multiplayer to host or join a room.");
    } else if (inRoom) {
      updateLobbyNote();
    } else {
      idleNote();
    }
    renderLobby();
  };
  const saveMode = () => { try { localStorage.setItem(MODE_KEY, multi ? "multi" : "single"); } catch (_) {} };
  const switchMode = (wantMulti) => {
    if (wantMulti === multi) return;
    if (wantMulti) {
      multi = true;
      saveMode();
      applyMode();
      toast("Multiplayer on. Host a room or join a friend's.");
      return;
    }
    const goSingle = (message) => {
      multi = false;
      saveMode();
      applyMode();
      toast(message);
    };
    if (!inRoom) return goSingle("Single player on.");
    const wasHost = hosting;
    askLeaveRoom({
      title: "Switch to single player?",
      yes: wasHost ? "Yes, close room" : "Yes, leave room",
      no: "Stay in multiplayer"
    }, () => {
      leaveRoom();
      goSingle(wasHost ? "Room closed. Single player on." : "You left the room. Single player on.");
    });
  };

  // Called by the character buttons. In a room, choosing a hero only marks the
  // player ready for the next round; it never launches that player's game on its own.
  window.sentinelOnlineSelectHero = (hero) => {
    if (!inRoom) return false;
    if (session.online) {
      toast("You are in a run. Finish it or quit back to the room, then switch heroes.");
      return true;
    }
    if (!HEROES[hero]) return true;
    selectedHero = hero;
    chosen.id = hero;
    const id = localId();
    roomMembers[id] = normalizeLobbyPlayer({ id, name: hosting ? uniqueName(typedName(), id) : typedName(), hero, playing: false });
    renderLobby();
    updateLobbyNote();
    if (hosting) sendLobby();
    else sendTo(link, { t: "select", name: typedName(), hero });
    const roundOn = roster().some((p) => p.playing);
    toast(`${HEROES[hero].name} selected. ${roundOn ? "You will join the next round." : hosting ? "Waiting for friends." : "Waiting for the host."}`);
    return true;
  };
  window.sentinelOnlineInRoom = () => inRoom;
  window.sentinelOnlineMyName = () => myName();
  // True only while a room round is on screen. The host runs the one real enemy/wave
  // simulation; guests only display it. Both are false in plain single player.
  window.sentinelOnlineIsHost = () => hosting && inRoom && !!session.online;
  window.sentinelOnlineIsGuest = () => !hosting && inRoom && connected && !!session.online;
  // Combat helpers called from combat.js / heroes.js (no-ops outside a shared round).
  window.sentinelOnlineSendHit = (id, dmg, ult) => {
    if (hosting || !inRoom || !connected || !session.online || !link?.open) return;
    sendTo(link, { t: "hit", seed: session.online.seed, id, dmg: r2(dmg), ult: !!ult, by: localId() });
  };
  window.sentinelOnlineSendControl = (id, stun, dx, dy) => {
    if (hosting || !inRoom || !connected || !session.online || !link?.open) return;
    sendTo(link, { t: "control", seed: session.online.seed, id, stun: r2(stun), dx: r1(dx), dy: r1(dy) });
  };
  window.sentinelOnlineSendKill = (id, by, type, points, ult) => {
    if (!hosting || !inRoom || !session.online) return;
    sendToPlaying({ t: "kill", seed: session.online.seed, id, by, type, points, ult: !!ult });
  };
  // Host: enemy strikes that touch a guest become damage notices (the guest applies them with its own
  // shield / ward / invulnerability). One notice per guest per INVULN window.
  window.sentinelOnlineHostStrikes = (strikes) => {
    if (!hosting || !inRoom || !session.online || !strikes.length) return;
    const now = performance.now();
    for (const rp of state.remotePlayers) {
      const g = guests.find((x) => x.peer === rp.id && x.open);
      if (rp.out || !g || now - (lastDamageAt[rp.id] || -1e9) < INVULN * 1000) continue;
      const blow = strikes.find((h) => touches(h, rp));
      if (!blow) continue;
      lastDamageAt[rp.id] = now;
      sendTo(g, { t: "damage", seed: session.online.seed, dmg: blow.damage });
    }
  };
  window.sentinelOnlineRunOver = () => { if (session.online) setPlaying(false); };
  window.sentinelOnlineRunStart = () => { if (session.online && inRoom) setPlaying(true); };

  $4("on-mode-single").onclick = () => switchMode(false);
  $4("on-mode-multi").onclick = () => switchMode(true);
  $4("on-leave").onclick = () => {
    if (!inRoom) return;
    const wasHost = hosting;
    const done = () => { leaveRoom(); note(wasHost ? "Room closed." : "You left the room."); toast(wasHost ? "Room closed." : "You left the room."); };
    // Quietly leave an empty / idle room; ask first when other people or a run are affected.
    if ((wasHost && connectedGuests() > 0) || session.online) {
      askLeaveRoom({ title: wasHost ? "Close your room?" : "Leave this room?", yes: wasHost ? "Yes, close room" : "Yes, leave room", no: "Stay" }, done);
    } else done();
  };

  on("screen", (name) => {
    if (name === "game") { inGame = true; return; }
    if (inGame) { inGame = false; roundEnded(); }
  });

  $4("on-host").onclick = () => {
    if (inRoom) return;
    const code = Math.random().toString(36).slice(2, 7).toUpperCase();
    showRoomCode(code, "Your room is ready to share.");
    const hostPeer = openPeer(PREFIX + code);
    if (!hostPeer) { showRoomCode(""); return; }
    roomCode = code; // set after openPeer(), which clears any previous room
    peer = hostPeer;
    hosting = true;
    inRoom = true;
    renderLobby();
    hostPeer.on("open", () => {
      if (peer !== hostPeer) return;
      connected = true;
      roomMembers.host = normalizeLobbyPlayer({ id: "host", name: typedName(), hero: selectedHero });
      renderLobby();
      updateLobbyNote();
    });
    hostPeer.on("connection", (connection) => {
      if (peer !== hostPeer) return;
      guests.push(connection);
      connection.on("open", () => {
        if (peer !== hostPeer) return;
        // Friends can join at any time; if a round is running they wait in the lobby for the next one.
        roomMembers[connection.peer] = normalizeLobbyPlayer({ id: connection.peer, name: uniqueName("Friend", connection.peer), hero: null });
        sendTo(connection, { t: "lobby", players: roster() });
        sendLobby();
      });
      connection.on("data", (data) => {
        if (peer !== hostPeer || !data || typeof data !== "object") return;
        const member = roomMembers[connection.peer];
        if (data.t === "hello") {
          if (!member || member.playing) return;
          roomMembers[connection.peer] = normalizeLobbyPlayer({ id: connection.peer, name: uniqueName(data.name, connection.peer), hero: member.hero });
          sendLobby();
        } else if (data.t === "select") {
          if (!member || member.playing) return;
          const hero = HEROES[data.hero] ? data.hero : null;
          roomMembers[connection.peer] = normalizeLobbyPlayer({ id: connection.peer, name: uniqueName(data.name || member.name, connection.peer), hero });
          sendLobby();
        } else if (data.t === "status") {
          if (!member) return;
          member.playing = !!data.playing;
          if (member.playing && !roundSeed && Number.isFinite(Number(data.seed))) roundSeed = Number(data.seed);
          if (data.left) delete rows[connection.peer];
          endRoundIfIdle();
          if (session.online) broadcastPlayers();
          sendLobby();
        } else if (data.t === "player") {
          receivePlayer(connection.peer, data);
        } else if (data.t === "hit") {
          receiveHit(connection.peer, data);
        } else if (data.t === "control") {
          receiveControl(connection.peer, data);
        } else if (data.t === "intro-skip") {
          handleIntroSkip(data.seed);
        } else if (data.t === "leave") {
          connection.close();
        }
      });
      connection.on("close", () => {
        if (peer !== hostPeer) return;
        guests = guests.filter((g) => g !== connection);
        delete roomMembers[connection.peer];
        delete rows[connection.peer];
        endRoundIfIdle();
        if (session.online) broadcastPlayers();
        sendLobby();
      });
    });
  };

  $4("on-join").onclick = () => {
    if (inRoom) return;
    const code = $4("on-code").value.trim().toUpperCase();
    if (!code) return note("Type your friend's room code first.");
    if (code.length !== 5) return note("Room codes are 5 characters. Check the code and try again.");
    const guestPeer = openPeer();
    if (!guestPeer) return;
    peer = guestPeer;
    showRoomCode(code, "Joining this friend party…");
    // Mark the client as entering an online lobby immediately so a quick
    // character tap cannot accidentally launch a solo game while connecting.
    inRoom = true;
    renderLobby();
    guestPeer.on("open", () => {
      if (peer !== guestPeer) return;
      roomMembers[guestPeer.id] = normalizeLobbyPlayer({ id: guestPeer.id, name: typedName(), hero: selectedHero });
      renderLobby();
      updateLobbyNote();
      const thisLink = guestPeer.connect(PREFIX + code, { reliable: true });
      link = thisLink;
      thisLink.on("open", () => {
        if (link !== thisLink) return;
        connected = true;
        note("Connected. Choose your character, then wait for the host to start together.");
        sendTo(thisLink, { t: "hello", name: typedName() });
        if (selectedHero) sendTo(thisLink, { t: "select", name: typedName(), hero: selectedHero });
      });
      thisLink.on("data", (data) => {
        if (link !== thisLink || !data || typeof data !== "object") return;
        if (data.t === "start") begin(data);
        else if (data.t === "lobby") replaceLobby(data.players || []);
        else if (data.t === "players" && session.online && data.seed === session.online.seed) applyPlayers(data.list || []);
        else if (data.t === "enemies") applyEnemies(data);
        else if (data.t === "kill") onKill(data);
        else if (data.t === "damage") onDamage(data);
        else if (data.t === "revive" && roundOn(data.seed)) reviveLocal(num(data.wave, 9999));
        else if (data.t === "match-over") applyMatchOver(data);
        else if (data.t === "intro-skip") handleIntroSkip(data.seed);
        else if (data.t === "room-closed") hostGone("The host closed the room. You can join another room or host your own.");
      });
      thisLink.on("close", () => {
        if (link !== thisLink) return;
        hostGone("The host left the room. You can reuse the code to try again.");
      });
    });
  };

  // Remember the name, and rename me in an open room as soon as I edit it.
  $4("on-name").value = savedName();
  $4("on-name").addEventListener("input", () => {
    try { localStorage.setItem(NAME_KEY, cleanName($4("on-name").value)); } catch (_) {}
    if (!inRoom || !connected || session.online) return;
    if (!hosting) return sendTo(link, { t: "hello", name: typedName() });
    if (!roomMembers.host) return;
    roomMembers.host.name = uniqueName(typedName(), "host");
    sendLobby();
  });
  $4("on-code").addEventListener("input", () => {
    $4("on-code").value = $4("on-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
  });
  $4("on-room-code").addEventListener("click", (event) => {
    event.currentTarget.select();
    event.currentTarget.setSelectionRange(0, event.currentTarget.value.length);
  });
  $4("on-copy-code").addEventListener("click", copyRoomCode);
  $4("on-go").onclick = () => {
    const members = roster();
    if (!hosting) return;
    if (members.length < 2) {
      note("At least two players must be connected before starting.");
      renderLobby();
      return;
    }
    if (members.some((p) => p.playing)) {
      note("Wait until everyone is back in the room before starting the next round.");
      renderLobby();
      return;
    }
    if (!allHaveHeroes(members)) {
      note("Start blocked: every player must select a character first.");
      renderLobby();
      return;
    }
    const data = {
      t: "start",
      seed: newSeed(),
      mode: session.mode,
      introAt: Date.now() + 1400,
      players: members.map((player) => ({ id: player.id, name: player.name, hero: player.hero, playing: true }))
    };
    roundSeed = data.seed;
    begin(data);
    send(data);
  };

  // Local player publishes pose + identity at 10 Hz. The host relays the whole
  // room roster to every joined screen so remote heroes are rendered inside the
  // arena rather than only appearing in the score panel.
  setInterval(() => {
    if (session.online) {
      const s = window.sentinelGame?.state;
      if (s && s.waves.seed === session.online.seed) {
        const player = makeLocalPlayer();
        if (player) {
          if (hosting) rows.host = cleanPlayer(player, "host", rows.host);
          else if (link?.open) sendTo(link, { t: "player", seed: session.online.seed, player });
        }
      }
    }
    if (hosting && roundSeed && guests.some((g) => g.open)) broadcastPlayers();
  }, 100);

  // Host publishes the authoritative enemy/wave state to everyone still in the round (~18 Hz).
  setInterval(() => {
    if (!hosting || !session.online || !state || state.waves.seed !== session.online.seed) return;
    checkRevive();
    checkMatchEnd();
    const targets = guests.filter((g) => g.open && roomMembers[g.peer]?.playing);
    if (!targets.length) return;
    const packet = snapshotEnemies();
    targets.forEach((g) => sendTo(g, packet));
  }, 55);

  applyMode();
}
