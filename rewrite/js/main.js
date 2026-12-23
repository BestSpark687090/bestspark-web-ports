// Boot: load file index, Lua runtime, fonts, shaders; register classes for scripts; start menu.
import * as Paths from './paths.js';
import * as F from './flixel.js';
import { Game, showError } from './game.js';
import { initLua, preloadShaders, getAtlasSync } from './lua.js';
import { setupRegistry, registry } from './hx.js';
import * as Play from './play.js';
import { ClientPrefs } from './prefs.js';
import { MenuState } from './menu.js';

const status = document.getElementById('status');
const say = (t) => { if (status) status.textContent = t; };

async function boot() {
	say('Loading file index...');
	await Paths.initPaths();
	say('Loading Lua runtime...');
	await initLua();
	say('Loading fonts & shaders...');
	const fonts = ['vcr.ttf', ...Paths.listDir('fonts', '.ttf'), ...Paths.listDir('fonts', '.otf')];
	await Promise.all(fonts.map((f) => Paths.font(f)));
	await preloadShaders();

	registry.getAtlasSync = getAtlasSync;
	setupRegistry({
		PlayState: Play.PlayState,
		'states.PlayState': Play.PlayState,
		Conductor: Play.Conductor,
		CoolUtil: Play.CoolUtil,
		Character: Play.Character,
		Note: Play.Note,
		StrumNote: Play.StrumNote,
		HealthIcon: Play.HealthIcon,
		CustomSubstate: Play.CustomSubstate,
		GameOverSubstate: Play.GameOverSubstate,
		PauseSubState: Play.PauseSubState,
		CustomState: MenuState,
		MainMenuState: MenuState,
		FreeplayState: MenuState,
	});
	window.__luaDebug = (m) => debugLine(m);
}

const dbg = [];
function debugLine(m) {
	if (!window.__showLuaDebug) return;
	dbg.push(m);
	if (dbg.length > 12) dbg.shift();
	let el = document.getElementById('luadbg');
	if (!el) { el = document.createElement('pre'); el.id = 'luadbg'; document.body.appendChild(el); }
	el.textContent = dbg.join('\n');
}
window.__showLuaDebug = new URLSearchParams(location.search).has('debug');
if (new URLSearchParams(location.search).has('noshaders')) ClientPrefs.data.shaders = false;
const startTime = +new URLSearchParams(location.search).get('time');
if (startTime > 0) Play.PlayState.checkpointTime = startTime;
if (new URLSearchParams(location.search).has('botplay')) ClientPrefs.data.gameplaySettings.botplay = true;

boot().then(() => {
	say('Click or press any key to start');
	const start = async () => {
		window.removeEventListener('keydown', start);
		window.removeEventListener('pointerdown', start);
		document.getElementById('overlay').remove();
		await F.audioCtx.resume();
		const game = new Game(document.getElementById('game'));
		window.game = game;
		const song = new URLSearchParams(location.search).get('song');
		if (song) game.switchState(new Play.PlayState({ chart: song, postfix: new URLSearchParams(location.search).get('postfix') || '' }));
		else game.switchState(new MenuState());
	};
	window.addEventListener('keydown', start);
	window.addEventListener('pointerdown', start);
	if (new URLSearchParams(location.search).has('autostart')) start();
}).catch((e) => { console.error(e); showError(e); say('Failed to boot: ' + e.message); });
