# Sentinel Showdown (v1.0.6)

Open `index.html` in a browser to play. No server or build step needed.

```
sentinel-showdown/
├── index.html              Page markup; links every file below
├── css/                    Stylesheets (loaded in this order)
│   ├── base.css            Theme colors, fonts, resets
│   ├── layout.css          Background canvas, screen transitions
│   ├── menu.css            Main menu + logo
│   ├── panels.css          Sub-screen panels, settings, toast
│   ├── adaptive.css        Landscape phones, big screens, reduced motion
│   ├── progress.css        Progress screen
│   ├── game.css            Game screen, touch controls, pause, hero buttons
│   └── responsive.css      Phone / tablet / desktop pass
├── js/                     Scripts (loaded in the order listed in index.html)
│   ├── vendor/peerjs.min.js   PeerJS (online play)
│   ├── core/               storage, progress, world, input, audio
│   ├── ui/                 ui, background, wardrobe, intro
│   ├── game/               waves, pickups, enemies, combat, heroes, render, attack, skirmish
│   ├── multiplayer/        party, online
│   └── main.js             Boot + game loop (loads last)
└── assets/
    ├── audio/intro-song.mp3
    └── icons/favicon.svg
```

Note: script order in `index.html` matters. Each file builds on the ones above it,
so if you add a new file, add its `<script>` tag where its dependencies are already loaded.

## Changelog

### Unreleased: film-based abilities, names, revival
- Hero kits reworked around the Avengers: Doomsday cast (Shang-Chi's volley and ultimate use exactly ten rings).
  Ability names show in the in-game HUD.
- Player names are remembered, can be set in single player, update live in a room, and duplicates are numbered.
  In a room your own character is labelled with your name.
- Rooms: when a wave is cleared with at least one player alive, knocked-out players return with 1 heart.

### Unreleased: shared enemies, part 2 of 2 (authoritative combat, spectating, shared match end)
- **The host decides every hit.** A guest's attacks on an enemy are sent to the host (`t: "hit"`
  `{ id, dmg, ult, by }`); stuns, knockback, pulls and swaps go as `t: "control"` `{ id, stun, dx, dy }`.
  The guest still gets instant feedback (flash, damage number, sound) but its copy of the enemy only changes
  when the host's snapshot says so. The host checks the packet (known enemy, living player, damage 0-40,
  bosses ignore control) and uses the connection id as `by`, not what the guest claims.
- **Last hit gets the kill.** The host tags each enemy with `lastHitBy`. When it dies the host broadcasts
  `t: "kill"` `{ id, by, type, points }`; only that player scores it (their own combo, x2 pickup, ultimate charge).
- **Enemy strikes can hit anyone.** Host strikes that touch a guest become `t: "damage"` notices; the guest applies
  them through the same `takeBlow()` as local hits, so its shield / ward / invulnerability still count.
- **Spectator mode.** If you die while teammates are alive you watch them (gold ring on the followed player;
  Prev / Next buttons or Left / Right / A / D). A dead host's machine keeps running the enemies for everyone.
- **Shared match end.** When every player is out, the host sends `t: "match-over"` and everyone sees the same
  scoreboard and team stats, with **Back to room** / **Main menu**. If the host leaves mid-match the match ends
  for everyone ("Host left the match"), because the enemies live on the host's machine.
- Single player is unchanged. Hit / kill / damage code paths only do anything inside a shared room round.
- Not done on purpose: no **Retry** while a match is still running. Restarting one player would put them on a
  different enemy simulation than everyone else. A new round starts from the room lobby.

### Unreleased: shared enemies, part 1 of 2
- **The host now runs the one real enemy/wave simulation in a room.** Enemies chase the *nearest living
  player* (`pickTarget` in `enemies.js`) and the host streams enemy + wave state (`t: "enemies"`, every 55 ms)
  to the guests. Guests no longer spawn or move enemies; they mirror the host's by id and ease them into place.
  Single player is unchanged.
- Window blur / tab switch no longer auto-pauses a shared room round (it would freeze everyone's enemies).

### 1.0.6
- **Rooms outlive a round.** Finishing a run or quitting from the pause menu returns you to the room
  lobby instead of dropping you out of the room. Game-over card has a **Back to room** button.
- **Change hero between rounds.** In the lobby (before the first round and after every round) you can
  pick a different hero; the host starts the next round once everyone is back and has a hero.
  Heroes stay locked while you are inside a run.
- **Leave / Close room** button, and friends can join a room while a round is running (they wait for the next one).
- **Single player / Multiplayer switch** on the Play screen (remembered). Switching to single player
  while hosting or joined asks for confirmation first, then closes the room (or leaves it) and tells everyone.
  If the host closes a room, guests are told and a run in progress carries on solo.

### Not in 1.0.6
- Host migration: if the host leaves, the match ends (see part 2 above).
