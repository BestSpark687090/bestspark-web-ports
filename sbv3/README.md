# Silly Billy v3 — web port

Browser port of the FNF V-Slice 0.8 (Polymod) mod *Silly Billy v3*. Its HScript (`.hxc`) modules are hand-ported to JS in `js/vslice.js`: song script, healthbars, mirror strumline, camera shift, hold covers, character scripts, death notes, video module and custom events. The game reads which mod to load from `game.json`.

## Running

Browsers won't load the game from `file://`, so serve the folder over HTTP:

```sh
./serve.sh            # or: python3 -m http.server 8000
```

Then open http://localhost:8000 and click **Click to start** (browsers need one click before they'll play audio).

Use a recent Chrome/Edge/Brave or Firefox. Songs are `.ogg` and cutscenes are H.264 `.mp4`.

## Controls

- **Menus:** arrow keys or WASD to move, Enter to select, Esc to go back. The flow is title → main menu (Story Mode / Freeplay / Options).
- **Notes:** Arrow keys + WASD by default. Change them in **Options → Controls**: pick a slot, press Enter, then press the new key. Delete clears a slot, and there are rows to reset to default or switch to D F J K. Binds and personal-best scores are saved in the browser.
- **In a song:** Enter pauses (resume, restart, toggle botplay, exit). On the game-over screen, Enter retries and Esc quits.

## Notes

- The mod relies on a few base-game files it doesn't ship. Copies of `healthBar.png`, `icon-dad.png`, the miss/scroll sounds and `gameOverEnd.ogg` were added to `mods/v3` so this folder is self-contained. HUD text uses a monospace stand-in for the base game's VCR font.
- `ShowImageEvent` looks in `images/Showimage/`, as the original does. The mod doesn't have that folder, so those events show nothing, which also matches the original.
- If you add or rename files under `mods/`, rerun `python3 tools/build_manifest.py`.

## Layout

```
index.html, style.css     boot/loading screen
js/menus.js               title, main menu, story mode, freeplay, options, controls
js/util.js                asset loading, tweens, timers, easing
js/gfx.js                 sprites, Sparrow atlases, Adobe Animate atlases, video, cameras, WebGL compositor (+ the mod's blue shader)
js/audio.js               Web Audio playback synced to the song clock
js/character.js           Psych + V-Slice character formats
js/notes.js               note skins, strums, sustains
js/play.js                gameplay: conductor, input, scoring, cameras, HUD, pause, game over
js/psych.js               Psych chart/stage loading + Lua API bridge
js/vslice.js              V-Slice chart/stage loading + ported modules
game.json                 which mod this build loads
mods/v3                   the mod's assets
```
