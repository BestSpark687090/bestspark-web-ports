// Main menu modelled on the mod's MainMenuState.hx (rewritten in JS; the original relies on engine internals).
import { FlxG, FlxSprite, FlxText, FlxBackdrop, FlxTimer, FlxTween, FlxEase, controls, CONTROLS, FlxCamera } from './flixel.js';
import * as Paths from './paths.js';
import { ClientPrefs } from './prefs.js';
import { FlxState } from './game.js';
import { getAtlasSync, preloadImageKey } from './lua.js';

const SONGS = [
	{ name: 'THRILLER GEN', chart: 'data/thriller-gen/thriller-gen.json', icon: 'Thriller Gen' },
	{ name: 'TRINITY', chart: 'data/trinity/trinity.json', icon: 'Trinity' },
	{ name: 'THRILLER GEN LEGACY', chart: 'data/thriller-gen-legacy/thriller-gen-legacy.json', remix: 'data/thriller-gen-legacy/thriller-gen-legacy-remixed.json', icon: 'Thriller Gen' },
	{ name: 'TRINITY LEGACY', chart: 'data/trinity-legacy/trinity-legacy.json', remix: 'data/trinity-legacy/trinity-legacy-remixed.json', icon: 'Trinity' },
];

const NOTE_BINDS = [['note_left', 'LEFT'], ['note_down', 'DOWN'], ['note_up', 'UP'], ['note_right', 'RIGHT']];
// Saved note keys replace the first key of each note action; arrow keys stay as the second.
function applyKeys() {
	const k = ClientPrefs.data.noteKeys;
	if (k) for (const [a] of NOTE_BINDS) if (k[a]) CONTROLS[a][0] = k[a];
}
applyKeys();

export class MenuState extends FlxState {
	async create() {
		FlxG.resizeGame(820, 720);
		FlxG.resizeWindow(820, 720);
		FlxG.cameras.reset(new FlxCamera(0, 0, 820, 720));
		FlxG.camera.bgColor = 0xff000000 | 0;
		document.title = 'Vs Sonic';
		const keys = ['menus/main/bg', 'menus/main/clouds', 'menus/main/menuTitles', 'menus/main/selector'];
		await Promise.all(keys.map((k) => preloadImageKey(k)));
		await Paths.font('sonic2HUD.ttf');

		if (!FlxG.sound.music || !FlxG.sound.music.playing) {
			FlxG.sound.playMusic(Paths.P.music('freakyMenu'), 1, true);
		}

		const bg = new FlxSprite(0, 0, getAtlasSync('menus/main/bg'));
		bg.setGraphicSize(FlxG.width, FlxG.height);
		bg.updateHitbox();
		bg.antialiasing = false;
		this.add(bg);
		const clouds = new FlxBackdrop(getAtlasSync('menus/main/clouds'), 1);
		clouds.scale.set(4, 4);
		clouds.updateHitbox();
		clouds.screenCenter();
		clouds.velocity.x = 10;
		clouds.antialiasing = false;
		this.add(clouds);
		const title = new FlxSprite();
		title.frames = getAtlasSync('menus/main/menuTitles');
		title.animation.addByPrefix('mainMenu', 'mainMenu', 1, true);
		title.animation.play('mainMenu');
		title.scale.set(2.75, 2.75);
		title.screenCenter();
		title.y -= 290;
		title.antialiasing = false;
		this.add(title);

		this.sel = 0;
		this.remixed = !!ClientPrefs.data.remixedLegacySongs;
		this.items = SONGS.map((s, i) => {
			const t = new FlxText(0, 0, FlxG.width, s.name, 44);
			t.setFormat('sonic2HUD.ttf', 44, 0xffffffff, 'center', 'shadow', 0xff000000);
			t.shadowOffset.set(2, 4);
			t.antialiasing = false;
			t.screenCenter();
			t.y += i * 56 - 170;
			this.add(t);
			return t;
		});
		this.opts = [
			['downScroll', 'DOWNSCROLL'],
			['middleScroll', 'MIDDLESCROLL'],
			['flashing', 'FLASHING LIGHTS'],
			['shaders', 'SHADERS'],
		];
		for (const [a, n] of NOTE_BINDS) this.opts.push([a, 'KEY ' + n, true]);
		this.optTexts = this.opts.map((o, i) => {
			const t = new FlxText(0, 430 + i * 26, FlxG.width, '', 20);
			t.setFormat('sonic2HUD.ttf', 20, 0xffb4b4b4, 'center', 'shadow', 0xff000000);
			t.antialiasing = false;
			this.add(t);
			return t;
		});
		this.hint = new FlxText(0, 660, FlxG.width, '', 18);
		this.hint.setFormat('vcr.ttf', 18, 0xffffffff, 'center', 'outline', 0xff000000);
		this.add(this.hint);
		this.refresh();
		FlxG.camera.flash(0xff000000, 0.6);
	}
	get total() { return SONGS.length + this.opts.length; }
	refresh() {
		this.items.forEach((t, i) => {
			const s = SONGS[i];
			t.text = s.name + (s.remix ? (this.remixed ? ' (REMIXED)' : '') : '');
			t.color = i === this.sel ? 0xffe0e000 : 0xffffffff;
		});
		this.optTexts.forEach((t, i) => {
			const [k, n, bind] = this.opts[i];
			t.text = bind ? `${n}: ${this.binding === k ? '...' : CONTROLS[k][0]}` : `${n}: ${ClientPrefs.data[k] ? 'ON' : 'OFF'}`;
			t.color = SONGS.length + i === this.sel ? 0xffe0e000 : 0xffb4b4b4;
		});
		const s = SONGS[this.sel];
		const o = this.opts[this.sel - SONGS.length];
		const keys = NOTE_BINDS.map(([a]) => CONTROLS[a][0]).join(' ');
		this.hint.text = this.binding ? 'PRESS A KEY  (ESC: cancel)' : s && s.remix ? 'LEFT/RIGHT: legacy / remixed   ENTER: play' : o ? (o[2] ? 'ENTER: change key' : 'ENTER: toggle') : `ENTER: play   |   ${keys} or arrows in game`;
	}
	startBind(action) {
		this.binding = action;
		this.refresh();
		const l = (type, key) => {
			if (type !== 'down') return;
			FlxG.keys.listeners.splice(FlxG.keys.listeners.indexOf(l), 1);
			if (key !== 'ESCAPE') {
				CONTROLS[action][0] = key;
				ClientPrefs.data.noteKeys = Object.fromEntries(NOTE_BINDS.map(([a]) => [a, CONTROLS[a][0]]));
				ClientPrefs.saveSettings();
				FlxG.sound.play(Paths.P.sound('confirmMenu'), 0.6);
			}
			// wait a frame so this key press does not also trigger a menu action
			setTimeout(() => { this.binding = null; this.refresh(); }, 50);
		};
		FlxG.keys.listeners.push(l);
	}
	update(dt) {
		super.update(dt);
		if (this.leaving || this.binding) return;
		if (controls.justPressed('ui_up')) { this.sel = (this.sel - 1 + this.total) % this.total; FlxG.sound.play(Paths.P.sound('scrollMenu'), 0.8); this.refresh(); }
		if (controls.justPressed('ui_down')) { this.sel = (this.sel + 1) % this.total; FlxG.sound.play(Paths.P.sound('scrollMenu'), 0.8); this.refresh(); }
		if ((controls.justPressed('ui_left') || controls.justPressed('ui_right')) && SONGS[this.sel] && SONGS[this.sel].remix) {
			this.remixed = !this.remixed;
			ClientPrefs.data.remixedLegacySongs = this.remixed;
			ClientPrefs.saveSettings();
			FlxG.sound.play(Paths.P.sound('scrollMenu'), 0.8);
			this.refresh();
		}
		if (controls.justPressed('accept')) {
			if (this.sel >= SONGS.length) {
				const [k, , bind] = this.opts[this.sel - SONGS.length];
				if (bind) { this.startBind(k); return; }
				ClientPrefs.data[k] = !ClientPrefs.data[k];
				ClientPrefs.saveSettings();
				FlxG.sound.play(Paths.P.sound('scrollMenu'), 0.8);
				this.refresh();
				return;
			}
			this.leaving = true;
			const s = SONGS[this.sel];
			FlxG.sound.play(Paths.P.sound('confirmMenu'));
			let n = 0;
			new FlxTimer().start(0.05, () => { this.items[this.sel].color = n++ % 2 ? 0xffe0e000 : 0xffffffff; }, 21);
			new FlxTimer().start(1.2, () => {
				FlxG.camera.fade(0xff000000, 0.3, false, () => {
					if (FlxG.sound.music) { FlxG.sound.music.destroy(); FlxG.sound.music = null; }
					const useRemix = s.remix && this.remixed;
					import('./play.js').then((m) => FlxG.game.switchState(new m.PlayState({ chart: useRemix ? s.remix : s.chart, postfix: useRemix ? '-remixed' : '' })));
				});
			});
		}
	}
}
