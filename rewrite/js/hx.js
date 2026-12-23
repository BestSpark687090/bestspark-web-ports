// HScript support (runHaxeCode + .hx scripts) using the real hscript interpreter compiled from Haxe.
import * as F from './flixel.js';
import * as Paths from './paths.js';
import { ClientPrefs } from './prefs.js';

const { FlxG, FlxSprite } = F;

// Filled by main.js once all modules exist (avoids import cycles).
export const registry = { classMap: {}, globals: {} };

const FUNC_STOP = '##PSYCHLUA_FUNCTIONSTOP';

export const StringTools = {
	replace: (s, a, b) => String(s).split(a).join(b),
	trim: (s) => String(s).trim(), ltrim: (s) => String(s).trimStart(), rtrim: (s) => String(s).trimEnd(),
	startsWith: (s, p) => String(s).startsWith(p), endsWith: (s, p) => String(s).endsWith(p),
	contains: (s, p) => String(s).includes(p),
	lpad: (s, c, l) => { s = String(s); while (s.length < l) s = c + s; return s; },
	rpad: (s, c, l) => { s = String(s); while (s.length < l) s += c; return s; },
	hex: (n, d = 0) => (n >>> 0).toString(16).toUpperCase().padStart(d, '0'),
	isSpace: (s, i) => /\s/.test(String(s).charAt(i)),
	htmlEscape: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
	urlEncode: encodeURIComponent, urlDecode: decodeURIComponent,
};
export const Std = {
	int: (v) => (v < 0 ? Math.ceil(v) : Math.floor(v)) | 0,
	parseInt: (s) => { const v = parseInt(s); return isNaN(v) ? null : v; },
	parseFloat: (s) => parseFloat(s),
	string: (v) => (v == null ? 'null' : String(v)),
	is: (v, c) => (c && typeof c === 'function' ? v instanceof c : false),
	isOfType: (v, c) => (c && typeof c === 'function' ? v instanceof c : false),
	random: (n) => Math.floor(Math.random() * n),
	downcast: (v) => v,
};
const HxMath = Object.assign(Object.create(Math), {
	isNaN: (v) => Number.isNaN(v), isFinite: (v) => Number.isFinite(v), fround: Math.fround, ffloor: Math.floor, fceil: Math.ceil,
	NaN: NaN, POSITIVE_INFINITY: Infinity, NEGATIVE_INFINITY: -Infinity,
	round: (v) => Math.round(v), floor: (v) => Math.floor(v), ceil: (v) => Math.ceil(v),
});
const Reflect_ = {
	field: (o, f) => (o == null ? null : o[f]), setField: (o, f, v) => { o[f] = v; },
	getProperty: (o, f) => (o == null ? null : o[f]), setProperty: (o, f, v) => { o[f] = v; },
	hasField: (o, f) => o != null && f in o, fields: (o) => Object.keys(o || {}),
	callMethod: (o, f, a) => f.apply(o, a), isFunction: (f) => typeof f === 'function', deleteField: (o, f) => delete o[f],
	copy: (o) => Object.assign({}, o),
};
const Type_ = {
	resolveClass: (n) => registry.classMap[n] || registry.classMap[String(n).split('.').pop()] || null,
	createInstance: (c, a) => new c(...(a || [])),
	getClassName: (c) => (c && c.name) || '',
	getClass: (o) => (o ? o.constructor : null),
	typeof: (v) => typeof v,
};

// hxvlc FlxVideoSprite replacement using <video>
export class FlxVideoSprite extends FlxSprite {
	constructor(x = 0, y = 0) {
		super(x, y);
		this.video = null;
		this.antialiasing = true;
		const self = this;
		this.bitmap = {
			onEndReached: F.makeSignal(),
			onFormatSetup: F.makeSignal(),
			onPlaying: F.makeSignal(),
			onOpening: F.makeSignal(),
			get rate() { return self.video ? self.video.playbackRate : 1; },
			set rate(v) { if (self.video) self.video.playbackRate = v; },
			get time() { return self.video ? self.video.currentTime * 1000 : 0; },
			set time(v) { if (self.video) self.video.currentTime = v / 1000; },
			get length() { return self.video ? self.video.duration * 1000 : 0; },
			get duration() { return this.length; },
			get isPlaying() { return self.video ? !self.video.paused : false; },
			get volume() { return self.video ? self.video.volume * 100 : 0; },
			set volume(v) { if (self.video) self.video.volume = Math.max(0, Math.min(1, v / 100)); },
		};
		(PlayStateRef()?._videos || []).push(this);
	}
	load(path, opts) {
		const url = Paths.resolve(String(path).replace(/^(assets|mods)\//, '')) || Paths.resolve(path);
		const v = document.createElement('video');
		v.preload = 'auto';
		v.playsInline = true;
		v.crossOrigin = 'anonymous';
		if (url) v.src = url;
		v.addEventListener('ended', () => this.bitmap.onEndReached.dispatch());
		v.addEventListener('loadedmetadata', () => {
			this._setupFrames();
			this.bitmap.onFormatSetup.dispatch();
		});
		this.video = v;
		this._setupFrames();
		return !!url;
	}
	_setupFrames() {
		const v = this.video;
		const w = v.videoWidth || 1280, h = v.videoHeight || 720;
		if (this.frames && this.frameWidth === w && this.frameHeight === h) return;
		const sx = this.scale.x, sy = this.scale.y;
		this._frames = { image: v, frames: [{ name: '', x: 0, y: 0, w, h, fx: 0, fy: 0, fw: w, fh: h, rot: false }], video: true };
		this._setFrameIndex(0);
		this.frameWidth = w; this.frameHeight = h;
		this.width = w * Math.abs(sx); this.height = h * Math.abs(sy);
		this.centerOrigin();
	}
	play() { if (this.video) { const p = this.video.play(); if (p && p.catch) p.catch(() => {}); this.bitmap.onPlaying.dispatch(); } return true; }
	pause() { if (this.video) this.video.pause(); }
	resume() { if (this.video && !this.video.ended) this.play(); } // HTML play() on an ended video restarts it; hxvlc resume does not
	stop() { if (this.video) { this.video.pause(); this.video.currentTime = 0; } }
	togglePaused() { if (this.video) this.video.paused ? this.play() : this.pause(); }
	draw() {
		const v = this.video;
		if (!v || v.readyState < 2 || this.alpha <= 0.01) return;
		if (v.videoWidth && this.frameWidth !== v.videoWidth) this._setupFrames();
		const r = FlxG.renderer;
		r.upload(r.texture(v), v);
		super.draw();
	}
	destroy() {
		if (this.video) { this.video.pause(); this.video.removeAttribute('src'); this.video.load(); FlxG.renderer && FlxG.renderer.deleteTexture(this.video); }
		this.video = null;
		super.destroy();
	}
}
function PlayStateRef() { return registry.classMap.PlayState ? registry.classMap.PlayState.instance : null; }

function hsEngine() {
	if (!window.HScript) throw new Error('hscript not loaded');
	return window.HScript;
}

export function setupRegistry(extra) {
	const m = registry.classMap;
	Object.assign(m, {
		FlxG, FlxSprite, FlxText: F.FlxText, FlxCamera: F.FlxCamera, FlxTimer: F.FlxTimer, FlxTween: F.FlxTween, FlxEase: F.FlxEase,
		FlxColor: F.FlxColor, FlxMath: F.FlxMath, FlxPoint: F.FlxPoint, FlxRect: F.FlxRect, FlxObject: F.FlxObject, FlxBasic: F.FlxBasic,
		FlxGroup: F.FlxGroup, FlxTypedGroup: F.FlxGroup, FlxSpriteGroup: F.FlxSpriteGroup, FlxTypedSpriteGroup: F.FlxSpriteGroup,
		FlxBackdrop: F.FlxBackdrop, FlxSound: F.FlxSound, FlxTextBorderStyle: F.FlxTextBorderStyle, FlxTextAlign: F.FlxTextAlign,
		FlxTextFormat: F.FlxTextFormat, FlxTextFormatMarkerPair: F.FlxTextFormatMarkerPair, FlxAxes: F.FlxAxes,
		FlxRuntimeShader: F.FlxRuntimeShader, ShaderFilter: F.ShaderFilter, BlurFilter: F.BlurFilter, ColorMatrixFilter: F.ColorMatrixFilter,
		FlxVideoSprite, FlxTweenType: F.FlxTweenType, FlxCameraFollowStyle: F.FlxCameraFollowStyle,
		Lib: F.Lib, 'openfl.Lib': F.Lib, Application: { current: F.Lib.application },
		StringTools, Std, Math: HxMath, Reflect: Reflect_, Type: Type_,
		Main: { fpsVar: { defaultColor: -1, visible: false, textColor: -1 } },
		ClientPrefs, Paths: makeHxPaths(),
		Controls: {},
		MusicBeatState: { switchState: (s) => FlxG.game.switchState(s), getVariables: () => PlayStateRef()?.variables },
		FlxAnimate: FlxSprite,
		FlxTransitionableState: { skipNextTransIn: false, skipNextTransOut: false },
		DiscordClient: { changePresence() {} },
		WindowUtil: {},
	}, extra);
}

function makeHxPaths() {
	return {
		image: (k) => { const a = registry.getAtlasSync(k); return a ? a.image : null; },
		getSparrowAtlas: (k) => registry.getAtlasSync(k),
		getAtlas: (k) => registry.getAtlasSync(k),
		getPackerAtlas: (k) => registry.getAtlasSync(k),
		font: (k) => k,
		sound: (k) => Paths.P.sound(k),
		music: (k) => Paths.P.music(k),
		video: (k) => Paths.P.video(k),
		hscript: (k) => k,
		formatToSongPath: (s) => Paths.formatSong(s),
		fileExists: (p) => Paths.exists(p),
		clearStoredMemory() {}, clearUnusedMemory() {},
		getPath: (p) => p,
	};
}

// One HScript interpreter instance.
export class HxScript {
	constructor(game, path, parentLua = null) {
		this.game = game;
		this.scriptName = path;
		this.parentLua = parentLua;
		this.closed = false;
		const HS = hsEngine();
		this.interp = HS.create();
		HS.classes = registry.classMap;
		this.preset();
	}
	preset() {
		const g = this.game, it = this.interp, C = registry.classMap;
		const set = (k, v) => it.setGlobal(k, v);
		set('game', g);
		set('this', this);
		set('controls', F.controls);
		set('Function_Stop', FUNC_STOP);
		set('Function_Continue', '##PSYCHLUA_FUNCTIONCONTINUE');
		set('Function_StopLua', '##PSYCHLUA_FUNCTIONSTOPLUA');
		set('Function_StopHScript', '##PSYCHLUA_FUNCTIONSTOPHSCRIPT');
		set('Function_StopAll', '##PSYCHLUA_FUNCTIONSTOPALL');
		set('buildTarget', 'windows');
		set('parentLua', this.parentLua);
		set('setVar', (n, v) => { g.variables.set(n, v); return v; });
		set('getVar', (n) => g.variables.get(n) ?? null);
		set('removeVar', (n) => g.variables.delete(n));
		set('debugPrint', (t) => { console.log('[hx]', t); if (window.__luaDebug) window.__luaDebug(String(t)); });
		set('add', (o) => (g.isDead && g.subState ? g.subState.add(o) : g.add(o)));
		set('insert', (i, o) => g.insert(i, o));
		set('remove', (o) => { g.remove(o); if (g.subState) g.subState.remove(o); return o; });
		set('addBehindGF', (o) => g.addBehindGF(o));
		set('addBehindBF', (o) => g.addBehindBF(o));
		set('addBehindDad', (o) => g.addBehindDad(o));
		set('keyJustPressed', (n) => F.controls.justPressed(n));
		set('keyPressed', (n) => F.controls.pressed(n));
		set('keyReleased', (n) => F.controls.justReleased(n));
		set('getModSetting', () => null);
		set('createGlobalCallback', () => {});
		set('createCallback', () => {});
		set('addHaxeLibrary', () => {});
		set('isDead', g.isDead);
		set('curStep', g.curStep);
		set('curBeat', g.curBeat);
		set('curSection', g.curSection);
		set('customSubstate', null);
		for (const k of ['FlxG', 'Paths', 'PlayState', 'Conductor', 'ClientPrefs', 'Character', 'Note', 'CustomSubstate', 'StringTools', 'Std', 'Math', 'FlxSprite', 'FlxText', 'FlxCamera', 'FlxTimer', 'FlxTween', 'FlxEase', 'FlxColor', 'FlxMath', 'ShaderFilter', 'Reflect', 'Type']) {
			if (C[k]) set(k, C[k]);
		}
	}
	init(code) {
		try {
			this.interp.run(code, this.scriptName);
		} catch (e) {
			this.error('load', e);
			return;
		}
		this.call('onCreate', []);
	}
	error(where, e) {
		const msg = `[${this.scriptName}] ${where}: ${e && e.message ? e.message : (e && e.toString ? e.toString() : e)}`;
		console.warn(msg, e);
		if (window.__luaDebug) window.__luaDebug(msg);
	}
	set(name, v) { if (!this.closed) this.interp.setGlobal(name, v); }
	call(name, args = []) {
		if (this.closed) return null;
		const it = this.interp;
		if (!it.hasGlobal(name)) return null;
		const f = it.getGlobal(name);
		if (typeof f !== 'function') return null;
		it.setGlobal('isDead', this.game.isDead);
		try {
			const r = f(...args);
			return r === undefined ? null : r;
		} catch (e) {
			this.error(name, e);
			return null;
		}
	}
	execute(code) {
		return this.interp.run(code, this.scriptName);
	}
	stop() { this.closed = true; }
	destroy() { this.stop(); }
}

// runHaxeCode from a Lua script: persistent interpreter per Lua script.
export function runHaxeFor(lua, code, varsToBring, funcToRun, funcArgs) {
	if (!lua.hx) lua.hx = new HxScript(lua.game, lua.scriptName + ':hx', lua);
	const hx = lua.hx;
	if (varsToBring && typeof varsToBring === 'object') for (const k in varsToBring) hx.set(k, varsToBring[k]);
	hx.set('curStep', lua.game.curStep);
	hx.set('curBeat', lua.game.curBeat);
	try {
		const r = hx.execute(code);
		if (funcToRun) return hx.call(funcToRun, funcArgs || []);
		return r;
	} catch (e) {
		hx.error('runHaxeCode', e);
		return null;
	}
}
