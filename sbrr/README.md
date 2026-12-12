# Silly Billy Remastered — web port

Browser port of the Psych Engine 1.0 mod *Silly Billy Remastered*. The mod's own `.lua` scripts run unmodified in [Fengari](https://fengari.io) (Lua in JS) against a reimplementation of Psych's Lua API, and its few `.hx` scripts are hand-ported in `js/psych.js`. The game reads which mod to load from `game.json`.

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

- The mod shows its own "flashing lights" warning once. Press Enter to keep flashing lights, Shift to turn them off. The choice is saved in the browser, and Options has a button to show the warning again.
- The mod's `vcr.ttf` is really Times New Roman Italic, so the HUD text uses that font, as it does in the original.
- **Silly Billy (Pico Mix)** isn't listed in any week of the original mod, and its scripts reference images that don't exist. It's listed as *secret* and behaves like the unfinished original.
- The Lua warnings in the browser console come from bugs in the mod's own scripts, and they fail the same way in Psych.
- The mod "gift for CommunityGame" (it forces botplay on) isn't applied. Use the botplay toggle instead.
- If you add or rename files under `mods/`, rerun `python3 tools/build_manifest.py`. The manifest lets the engine resolve the mod's Windows-style, case-insensitive paths.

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
mods/remastered           the mod's assets (exe/dll/VLC plugins removed)
vendor/fengari-web.js     Lua VM
```
