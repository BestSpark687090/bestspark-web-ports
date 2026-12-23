// A small re-implementation of the HaxeFlixel API surface used by Psych Engine scripts.
// Field names intentionally mirror Flixel so Lua/HScript reflection (setProperty etc.) works.
import { Shader, ONE4, ZERO4 } from './gl.js';
import * as Paths from './paths.js';

// ---------------------------------------------------------------- color
export function colorInt(c) {
	if (typeof c === 'string') return colorFromString(c);
	return c | 0;
}
export function colorFromString(s) {
	if (s == null) return 0xffffffff | 0;
	s = String(s).trim();
	const named = { white: 0xffffffff, black: 0xff000000, red: 0xffff0000, green: 0xff008000, lime: 0xff00ff00, blue: 0xff0000ff, yellow: 0xffffff00, cyan: 0xff00ffff, magenta: 0xffff00ff, gray: 0xff808080, grey: 0xff808080, purple: 0xff800080, orange: 0xffffa500, pink: 0xffffc0cb, brown: 0xff8b4513, transparent: 0 };
	if (named[s.toLowerCase()] != null) return named[s.toLowerCase()] | 0;
	let h = s.replace(/^#|^0x/i, '');
	if (!/^[0-9a-f]+$/i.test(h)) return 0xffffffff | 0;
	if (h.length <= 6) h = 'ff' + h.padStart(6, '0');
	return parseInt(h.slice(-8), 16) | 0;
}
export function rgbaOf(c) {
	c = c >>> 0;
	return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, ((c >>> 24) & 255) / 255];
}
export function cssColor(c) {
	const [r, g, b, a] = rgbaOf(c);
	return `rgba(${(r * 255) | 0},${(g * 255) | 0},${(b * 255) | 0},${a})`;
}
export const FlxColor = {
	WHITE: 0xffffffff | 0, BLACK: 0xff000000 | 0, RED: 0xffff0000 | 0, GREEN: 0xff008000 | 0, LIME: 0xff00ff00 | 0, BLUE: 0xff0000ff | 0,
	YELLOW: 0xffffff00 | 0, CYAN: 0xff00ffff | 0, MAGENTA: 0xffff00ff | 0, GRAY: 0xff808080 | 0, PURPLE: 0xff800080 | 0, ORANGE: 0xffffa500 | 0,
	PINK: 0xffffc0cb | 0, TRANSPARENT: 0,
	fromString: colorFromString,
	fromRGB: (r, g, b, a = 255) => ((a << 24) | (r << 16) | (g << 8) | b) | 0,
	fromRGBFloat: (r, g, b, a = 1) => FlxColor.fromRGB(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255), Math.round(a * 255)),
	interpolate(c1, c2, f = 0.5) {
		const a = rgbaOf(c1), b = rgbaOf(c2);
		return FlxColor.fromRGBFloat(...a.map((v, i) => v + (b[i] - v) * f));
	},
};

// ---------------------------------------------------------------- math/points
export class FlxPoint {
	constructor(x = 0, y = 0) { this.x = x; this.y = y; }
	set(x = 0, y = x) { this.x = x; this.y = y; return this; }
	add(x = 0, y = 0) { this.x += x; this.y += y; return this; }
	subtract(x = 0, y = 0) { this.x -= x; this.y -= y; return this; }
	scale(x, y = x) { this.x *= x; this.y *= y; return this; }
	copyFrom(p) { this.x = p.x; this.y = p.y; return this; }
	put() {}
	static get(x, y) { return new FlxPoint(x, y); }
	static weak(x, y) { return new FlxPoint(x, y); }
}
export class FlxRect {
	constructor(x = 0, y = 0, width = 0, height = 0) { this.x = x; this.y = y; this.width = width; this.height = height; }
	set(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; return this; }
	put() {}
	static get(x, y, w, h) { return new FlxRect(x, y, w, h); }
}
export const FlxMath = {
	lerp: (a, b, r) => a + r * (b - a),
	bound: (v, min, max) => Math.max(min ?? -Infinity, Math.min(max ?? Infinity, v)),
	roundDecimal: (v, p) => { const m = Math.pow(10, p); return Math.round(v * m) / m; },
	remapToRange: (v, s1, e1, s2, e2) => s2 + (v - s1) * ((e2 - s2) / (e1 - s1)),
	fastSin: Math.sin, fastCos: Math.cos,
	isOdd: (n) => (n & 1) === 1, isEven: (n) => (n & 1) === 0,
	signOf: (n) => (n < 0 ? -1 : 1),
	MAX_VALUE_INT: 0x7fffffff, MIN_VALUE_INT: -0x7fffffff,
};

export const FlxAxes = { X: 1, Y: 2, XY: 3, NONE: 0, fromString: (s) => ({ x: 1, y: 2, xy: 3 }[String(s).toLowerCase()] ?? 3) };

// ---------------------------------------------------------------- FlxG
export const FlxG = {
	width: 1280,
	height: 720,
	elapsed: 0,
	timeScale: 1,
	autoPause: true,
	game: null,
	state: null,
	renderer: null,
	camera: null,
	cameras: null, // set later
	sound: null,
	keys: null,
	mouse: { visible: false, x: 0, y: 0, justPressed: false, pressed: false },
	save: { data: loadSave(), flush() { localStorage.setItem('vssonic_save', JSON.stringify(FlxG.save.data)); }, bind() {} },
	random: {
		int: (min = 0, max = 0x7fffffff, excludes) => {
			let r;
			let tries = 0;
			do { r = Math.floor(min + Math.random() * (max - min + 1)); } while (excludes && excludes.includes(r) && tries++ < 100);
			return r;
		},
		float: (min = 0, max = 1) => min + Math.random() * (max - min),
		bool: (chance = 50) => Math.random() * 100 < chance,
		getObject: (arr) => arr[Math.floor(Math.random() * arr.length)],
		sign: () => (Math.random() < 0.5 ? -1 : 1),
		color: () => FlxColor.fromRGB(Math.random() * 255 | 0, Math.random() * 255 | 0, Math.random() * 255 | 0),
	},
	scaleMode: null,
	fullscreen: false,
	drawFramerate: 60,
	updateFramerate: 60,
	worldBounds: new FlxRect(),
	onResize: null,
	resizeGame(w, h) {
		FlxG.width = w | 0;
		FlxG.height = h | 0;
		FlxG.onResize && FlxG.onResize();
	},
	resizeWindow(w, h) { Lib.application.window.width = w; Lib.application.window.height = h; },
	addChildBelowMouse() {},
	switchState(s) { FlxG.game.switchState(s); },
	resetState() { FlxG.game.resetState(); },
	openURL(u) { window.open(u, '_blank'); },
	overlap: () => false,
	signals: { preUpdate: { add() {} }, postUpdate: { add() {} } },
	bitmap: { add: (k) => k },
};
function loadSave() {
	try { return JSON.parse(localStorage.getItem('vssonic_save')) || {}; } catch (e) { return {}; }
}

// Fake openfl.Lib / window
const fakeWindow = {
	_title: document.title,
	get title() { return this._title; },
	set title(v) { this._title = v; document.title = v || 'Vs Sonic'; },
	x: 0, y: 0, width: 1280, height: 720, borderless: false, fullscreen: false, maximized: false, minimized: false, resizable: true,
	_opacity: 1,
	get opacity() { return this._opacity; },
	set opacity(v) { this._opacity = v; const c = document.getElementById('game'); if (c) c.style.opacity = v; },
	display: { currentMode: { width: screen.width, height: screen.height } },
	scale: 1,
	stage: { fullScreenWidth: screen.width, fullScreenHeight: screen.height, stageWidth: 1280, stageHeight: 720, window: null, frameRate: 60 },
	focus() {}, alert(m) { console.log('[window.alert]', m); }, move(x, y) { this.x = x; this.y = y; }, resize(w, h) { this.width = w; this.height = h; },
	onClose: { add() {} },
};
fakeWindow.stage.window = fakeWindow;
export const Lib = {
	application: { window: fakeWindow, meta: { get: () => '' } },
	current: { stage: fakeWindow.stage },
	getTimer: () => performance.now() | 0,
};

// ---------------------------------------------------------------- input
const keyMap = {
	ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ArrowUp: 'UP', ArrowDown: 'DOWN', Enter: 'ENTER', Escape: 'ESCAPE', ' ': 'SPACE', Backspace: 'BACKSPACE',
	Shift: 'SHIFT', Control: 'CONTROL', Alt: 'ALT', Tab: 'TAB', '-': 'MINUS', '=': 'PLUS', '+': 'PLUS', '`': 'GRAVEACCENT', '7': 'SEVEN', '8': 'EIGHT',
	'0': 'ZERO', '1': 'ONE', '2': 'TWO', '3': 'THREE', '4': 'FOUR', '5': 'FIVE', '6': 'SIX', '9': 'NINE', F11: 'F11', F5: 'F5',
};
function keyName(e) {
	if (keyMap[e.key]) return keyMap[e.key];
	if (e.code && e.code.startsWith('Key')) return e.code.slice(3);
	if (e.code && e.code.startsWith('Digit')) return keyMap[e.code.slice(5)];
	return e.key.toUpperCase();
}
class Keys {
	constructor() {
		this._down = new Set();
		this._jp = new Set();
		this._jr = new Set();
		this._queueP = [];
		this._queueR = [];
		this.listeners = [];
		const self = this;
		const mk = (fn) => new Proxy({}, { get: (_, k) => (k === 'ANY' ? fn(null) : fn(String(k))) });
		this.pressed = mk((k) => (k ? this._down.has(k) : this._down.size > 0));
		this.justPressed = mk((k) => (k ? this._jp.has(k) : this._jp.size > 0));
		this.justReleased = mk((k) => (k ? this._jr.has(k) : this._jr.size > 0));
		window.addEventListener('keydown', (e) => {
			if (e.repeat) { if (!['F11', 'F12'].includes(e.key)) e.preventDefault(); return; }
			const k = keyName(e);
			if (!['F11', 'F12', 'F5'].includes(k)) e.preventDefault();
			if (!this._down.has(k)) {
				this._down.add(k);
				this._queueP.push(k);
				for (const l of self.listeners) l('down', k, e);
			}
		});
		window.addEventListener('keyup', (e) => {
			const k = keyName(e);
			this._down.delete(k);
			this._queueR.push(k);
			for (const l of self.listeners) l('up', k, e);
		});
		window.addEventListener('blur', () => { for (const k of this._down) this._queueR.push(k); this._down.clear(); });
	}
	update() {
		this._jp = new Set(this._queueP);
		this._jr = new Set(this._queueR);
		this._queueP.length = 0;
		this._queueR.length = 0;
	}
	anyJustPressed(arr) { return arr.some((k) => this._jp.has(k)); }
	anyPressed(arr) { return arr.some((k) => this._down.has(k)); }
	anyJustReleased(arr) { return arr.some((k) => this._jr.has(k)); }
	checkStatus(k, s) { return s === 2 ? this._jp.has(k) : this._down.has(k); }
	reset() { this._down.clear(); }
}

export const CONTROLS = {
	note_left: ['D', 'LEFT'], note_down: ['F', 'DOWN'], note_up: ['J', 'UP'], note_right: ['K', 'RIGHT'],
	ui_left: ['A', 'LEFT'], ui_down: ['S', 'DOWN'], ui_up: ['W', 'UP'], ui_right: ['D', 'RIGHT'],
	accept: ['SPACE', 'ENTER'], back: ['BACKSPACE', 'ESCAPE'], pause: ['ENTER', 'ESCAPE'], reset: ['R'],
};
export const controls = {
	justPressed: (n) => FlxG.keys.anyJustPressed(CONTROLS[n.toLowerCase()] || [n.toUpperCase()]),
	pressed: (n) => FlxG.keys.anyPressed(CONTROLS[n.toLowerCase()] || [n.toUpperCase()]),
	justReleased: (n) => FlxG.keys.anyJustReleased(CONTROLS[n.toLowerCase()] || [n.toUpperCase()]),
};
['UI_LEFT', 'UI_RIGHT', 'UI_UP', 'UI_DOWN', 'ACCEPT', 'BACK', 'PAUSE', 'RESET', 'NOTE_LEFT', 'NOTE_DOWN', 'NOTE_UP', 'NOTE_RIGHT'].forEach((n) => {
	const l = n.toLowerCase();
	// Psych: ACCEPT/BACK/PAUSE/RESET are just-pressed, the rest are held
	const once = ['ACCEPT', 'BACK', 'PAUSE', 'RESET'].includes(n);
	Object.defineProperty(controls, n, { get: () => (once ? controls.justPressed(l) : controls.pressed(l)) });
	Object.defineProperty(controls, n + '_P', { get: () => controls.justPressed(l) });
	Object.defineProperty(controls, n + '_R', { get: () => controls.justReleased(l) });
});

// ---------------------------------------------------------------- basic objects
let idCounter = 0;
export class FlxBasic {
	constructor() {
		this.ID = idCounter++;
		this.active = true;
		this.visible = true;
		this.alive = true;
		this.exists = true;
		this._cameras = null;
	}
	get cameras() { return this._cameras || FlxCamera._defaultCameras; }
	set cameras(v) { this._cameras = v; }
	get camera() { return this.cameras[0]; }
	set camera(v) { this._cameras = [v]; }
	update(dt) {}
	draw() {}
	kill() { this.alive = false; this.exists = false; }
	revive() { this.alive = true; this.exists = true; }
	destroy() { this.exists = false; this._destroyed = true; }
	toString() { return this.constructor.name; }
}

export class FlxObject extends FlxBasic {
	constructor(x = 0, y = 0, w = 0, h = 0) {
		super();
		this.x = x;
		this.y = y;
		this.width = w;
		this.height = h;
		this.angle = 0;
		this.moves = true;
		this.immovable = false;
		this.velocity = new FlxPoint();
		this.acceleration = new FlxPoint();
		this.drag = new FlxPoint();
		this.maxVelocity = new FlxPoint(10000, 10000);
		this.angularVelocity = 0;
		this.angularAcceleration = 0;
		this.scrollFactor = new FlxPoint(1, 1);
		this.last = new FlxPoint();
	}
	update(dt) {
		if (this.moves && (this.velocity.x || this.velocity.y || this.acceleration.x || this.acceleration.y || this.angularVelocity)) {
			this.velocity.x += this.acceleration.x * dt;
			this.velocity.y += this.acceleration.y * dt;
			this.x += this.velocity.x * dt;
			this.y += this.velocity.y * dt;
			this.angle += this.angularVelocity * dt;
		}
	}
	setPosition(x = 0, y = 0) { this.x = x; this.y = y; }
	setSize(w, h) { this.width = w; this.height = h; }
	getMidpoint(p) { return (p || new FlxPoint()).set(this.x + this.width * 0.5, this.y + this.height * 0.5); }
	getPosition(p) { return (p || new FlxPoint()).set(this.x, this.y); }
	getScreenPosition(p, cam) {
		cam = cam || FlxG.camera;
		return (p || new FlxPoint()).set(this.x - cam.scroll.x * this.scrollFactor.x, this.y - cam.scroll.y * this.scrollFactor.y);
	}
	screenCenter(axes = 3) {
		if (typeof axes === 'string') axes = FlxAxes.fromString(axes);
		if (axes & 1) this.x = (FlxG.width - this.width) / 2;
		if (axes & 2) this.y = (FlxG.height - this.height) / 2;
		return this;
	}
	overlaps() { return false; }
}

// ---------------------------------------------------------------- animation
export class FlxAnimation {
	constructor(parent, name, frames, frameRate = 0, looped = true, flipX = false, flipY = false) {
		this.parent = parent;
		this.name = name;
		this.frames = frames;
		this.frameRate = frameRate;
		this.looped = looped;
		this.flipX = flipX;
		this.flipY = flipY;
		this.curFrame = 0;
		this.finished = true;
		this.paused = true;
		this.reversed = false;
		this.loopPoint = 0;
		this._timer = 0;
	}
	get numFrames() { return this.frames.length; }
	get delay() { return this.frameRate > 0 ? 1 / this.frameRate : 0; }
	get frameDuration() { return this.delay; }
	play(force = false, reversed = false, frame = 0) {
		if (!force && !this.finished && this.reversed === reversed) {
			this.paused = false;
			return;
		}
		this.reversed = reversed;
		this.paused = false;
		this._timer = 0;
		this.finished = this.delay === 0;
		const last = this.frames.length - 1;
		if (frame < 0) this.curFrame = Math.floor(Math.random() * this.frames.length);
		else {
			if (frame > last) frame = last;
			this.curFrame = reversed ? last - frame : frame;
		}
		if (this.finished) this.parent._fireFinish(this.name);
	}
	restart() { this.play(true, this.reversed); }
	stop() { this.finished = true; this.paused = true; }
	pause() { this.paused = true; }
	resume() { this.paused = false; }
	reset() { this.stop(); this.curFrame = this.reversed ? this.frames.length - 1 : 0; }
	finish() { this.stop(); this.curFrame = this.reversed ? 0 : this.frames.length - 1; }
	update(dt) {
		const d = this.delay;
		if (d === 0 || this.finished || this.paused) return;
		this._timer += dt;
		while (this._timer > d && !this.finished) {
			this._timer -= d;
			const last = this.frames.length - 1;
			if (this.reversed) {
				if (this.looped && this.curFrame === this.loopPoint) this.curFrame = last;
				else this.curFrame--;
			} else {
				if (this.looped && this.curFrame === last) this.curFrame = this.loopPoint;
				else this.curFrame++;
			}
			if (!this.looped && ((!this.reversed && this.curFrame >= last) || (this.reversed && this.curFrame <= 0))) {
				this.curFrame = Math.max(0, Math.min(last, this.curFrame));
				this.finished = true;
				this.parent._fireFinish(this.name);
			}
		}
	}
}

function numSuffix(name) {
	const m = /(\d+)(?:\.png)?$/.exec(name);
	return m ? parseInt(m[1], 10) : -1;
}

export class FlxAnimationController {
	constructor(sprite) {
		this.sprite = sprite;
		this._anims = {};
		this._curAnim = null;
		this.finishCallback = null;
		this.callback = null;
		this.onFinish = makeSignal();
		this.onFrameChange = makeSignal();
		this._lastFrame = -1;
	}
	get curAnim() { return this._curAnim; }
	set curAnim(v) { this._curAnim = v; }
	get name() { return this._curAnim ? this._curAnim.name : null; }
	get paused() { return this._curAnim ? this._curAnim.paused : true; }
	set paused(v) { if (this._curAnim) this._curAnim.paused = v; }
	get finished() { return this._curAnim ? this._curAnim.finished : true; }
	set finished(v) { if (this._curAnim) this._curAnim.finished = v; }
	get frameIndex() { return this.sprite._frameIndex; }
	set frameIndex(v) { this.sprite._setFrameIndex(v); }
	get frames() { return this.sprite.frames ? this.sprite.frames.frames.length : 0; }
	get numFrames() { return this._curAnim ? this._curAnim.numFrames : 0; }
	get frameName() { const f = this.sprite.frame; return f ? f.name : ''; }
	set frameName(n) {
		const i = this.sprite.frames ? this.sprite.frames.frames.findIndex((f) => f.name === n) : -1;
		if (i >= 0) { if (this._curAnim) this._curAnim.stop(); this.sprite._setFrameIndex(i); }
	}
	_fireFinish(name) {
		if (this.finishCallback) this.finishCallback(name);
		this.onFinish.dispatch(name);
	}
	add(name, frames, frameRate = 30, looped = true, flipX = false, flipY = false) {
		if (!this.sprite.frames) return;
		const n = this.sprite.frames.frames.length;
		const fr = frames.filter((i) => i >= 0 && i < n);
		if (!fr.length) return;
		this._anims[name] = new FlxAnimation(this, name, fr, frameRate, looped, flipX, flipY);
	}
	_findByPrefix(prefix) {
		const out = [];
		const fs = this.sprite.frames ? this.sprite.frames.frames : [];
		for (let i = 0; i < fs.length; i++) if (fs[i].name.startsWith(prefix)) out.push(i);
		// Flixel sorts by numeric suffix
		const sorted = out.map((i) => [i, numSuffix(fs[i].name)]);
		sorted.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
		return sorted.map((a) => a[0]);
	}
	addByPrefix(name, prefix, frameRate = 30, looped = true, flipX = false, flipY = false) {
		const fr = this._findByPrefix(prefix);
		if (!fr.length) return;
		this._anims[name] = new FlxAnimation(this, name, fr, frameRate, looped, flipX, flipY);
	}
	addByIndices(name, prefix, indices, postfix = '', frameRate = 30, looped = true, flipX = false, flipY = false) {
		const fs = this.sprite.frames ? this.sprite.frames.frames : [];
		const fr = [];
		for (const idx of indices) {
			for (let i = 0; i < fs.length; i++) {
				const nm = fs[i].name;
				if (nm.startsWith(prefix) && nm.endsWith(postfix)) {
					const mid = nm.substring(prefix.length, nm.length - postfix.length);
					if (/^\d+$/.test(mid) && parseInt(mid, 10) === idx) { fr.push(i); break; }
				}
			}
		}
		if (!fr.length) return;
		this._anims[name] = new FlxAnimation(this, name, fr, frameRate, looped, flipX, flipY);
	}
	addByNames(name, names, frameRate = 30, looped = true) {
		const fs = this.sprite.frames ? this.sprite.frames.frames : [];
		const fr = names.map((n) => fs.findIndex((f) => f.name === n)).filter((i) => i >= 0);
		if (fr.length) this._anims[name] = new FlxAnimation(this, name, fr, frameRate, looped);
	}
	exists(name) { return !!this._anims[name]; }
	getByName(name) { return this._anims[name] || null; }
	getNameList() { return Object.keys(this._anims); }
	getAnimationList() { return Object.values(this._anims); }
	remove(name) { delete this._anims[name]; if (this._curAnim && this._curAnim.name === name) this._curAnim = null; }
	rename(o, n) { const a = this._anims[o]; if (a) { delete this._anims[o]; a.name = n; this._anims[n] = a; } }
	play(name, force = false, reversed = false, frame = 0) {
		const a = this._anims[name];
		if (!a) return;
		if (this._curAnim && this._curAnim !== a) this._curAnim.stop();
		this._curAnim = a;
		a.play(force, reversed, frame);
		this._sync();
	}
	pause() { if (this._curAnim) this._curAnim.pause(); }
	resume() { if (this._curAnim) this._curAnim.resume(); }
	stop() { if (this._curAnim) this._curAnim.stop(); }
	finish() { if (this._curAnim) { this._curAnim.finish(); this._sync(); } }
	reset() { if (this._curAnim) { this._curAnim.reset(); this._sync(); } }
	update(dt) {
		if (this._curAnim) {
			this._curAnim.update(dt);
			this._sync();
		}
	}
	_sync() {
		const a = this._curAnim;
		if (!a || !a.frames.length) return;
		const fi = a.frames[Math.max(0, Math.min(a.frames.length - 1, a.curFrame))];
		this.sprite._setFrameIndex(fi);
		if (fi !== this._lastFrame) {
			this._lastFrame = fi;
			if (this.callback) this.callback(a.name, a.curFrame, fi);
			this.onFrameChange.dispatch(a.name, a.curFrame, fi);
		}
	}
	destroy() { this._anims = {}; this._curAnim = null; }
}

export function makeSignal() {
	const l = [];
	return {
		add: (f) => l.push(f),
		addOnce: (f) => { const w = (...a) => { f(...a); const i = l.indexOf(w); if (i >= 0) l.splice(i, 1); }; l.push(w); },
		remove: (f) => { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); },
		removeAll: () => (l.length = 0),
		dispatch: (...a) => { for (const f of l.slice()) f(...a); },
	};
}

// ---------------------------------------------------------------- sprite
const solidCache = new Map();
function solidCanvas(color) {
	let c = solidCache.get(color);
	if (c) return c;
	c = document.createElement('canvas');
	c.width = c.height = 2;
	const x = c.getContext('2d');
	x.fillStyle = cssColor(color);
	x.fillRect(0, 0, 2, 2);
	solidCache.set(color, c);
	return c;
}

export class ColorTransform {
	constructor() {
		this.redMultiplier = 1; this.greenMultiplier = 1; this.blueMultiplier = 1; this.alphaMultiplier = 1;
		this.redOffset = 0; this.greenOffset = 0; this.blueOffset = 0; this.alphaOffset = 0;
	}
	get color() { return FlxColor.fromRGB(this.redOffset | 0, this.greenOffset | 0, this.blueOffset | 0); }
	set color(c) { const [r, g, b] = rgbaOf(c); this.redMultiplier = this.greenMultiplier = this.blueMultiplier = 0; this.redOffset = r * 255; this.greenOffset = g * 255; this.blueOffset = b * 255; }
	setMultipliers(r, g, b, a) { this.redMultiplier = r; this.greenMultiplier = g; this.blueMultiplier = b; this.alphaMultiplier = a; }
	setOffsets(r, g, b, a) { this.redOffset = r; this.greenOffset = g; this.blueOffset = b; this.alphaOffset = a; }
}

export class FlxSprite extends FlxObject {
	constructor(x = 0, y = 0, graphic) {
		super(x, y);
		this._frames = null; // {image, frames:[...], solid?}
		this._frameIndex = 0;
		this.frame = null;
		this.frameWidth = 0;
		this.frameHeight = 0;
		this.animation = new FlxAnimationController(this);
		this.scale = new FlxPoint(1, 1);
		this.offset = new FlxPoint();
		this.origin = new FlxPoint();
		this._alpha = 1;
		this._color = 0xffffffff | 0;
		this.colorTransform = new ColorTransform();
		this.flipX = false;
		this.flipY = false;
		this.antialiasing = true;
		this.blend = null;
		this.shader = null;
		this.clipRect = null;
		this.pixelPerfectRender = false;
		this.useFramePixels = false;
		if (graphic) this.loadGraphic(graphic);
	}
	get alpha() { return this._alpha; }
	set alpha(v) { this._alpha = v < 0 ? 0 : v > 1 ? 1 : v; }
	get color() { return this._color; }
	set color(c) {
		c = colorInt(c);
		this._color = c;
		const [r, g, b] = rgbaOf(c);
		this.colorTransform.redMultiplier = r;
		this.colorTransform.greenMultiplier = g;
		this.colorTransform.blueMultiplier = b;
	}
	get graphic() { return this.frames ? { bitmap: this.frames.image, width: this.frames.image.width, height: this.frames.image.height, key: this.frames.key } : null; }
	get pixels() { return this.frames ? this.frames.image : null; }
	get numFrames() { return this.frames ? this.frames.frames.length : 0; }
	get frames() { return this._frames; }
	set frames(v) { this.setFrames(v); }
	get flipXEff() { return this.flipX !== !!(this.animation._curAnim && this.animation._curAnim.flipX); }

	_setFrameIndex(i) {
		if (!this.frames) return;
		const fs = this.frames.frames;
		i = Math.max(0, Math.min(fs.length - 1, i | 0));
		this._frameIndex = i;
		this.frame = fs[i];
		// Flixel resetFrameSize: frameWidth/Height follow the current frame
		if (this.frame) { this.frameWidth = this.frame.fw; this.frameHeight = this.frame.fh; }
	}
	setFrames(atlas, keepAnims = false) {
		this._frames = atlas;
		if (!keepAnims) this.animation.destroy();
		this._setFrameIndex(0);
		if (this.frame) {
			this.frameWidth = this.frame.fw;
			this.frameHeight = this.frame.fh;
			this.width = this.frameWidth;
			this.height = this.frameHeight;
			this.centerOrigin();
		}
		return this;
	}
	// graphic: Image/canvas or atlas object or key string (must be preloaded)
	loadGraphic(graphic, animated = false, w = 0, h = 0) {
		let img = graphic;
		if (typeof graphic === 'string') img = Paths.imageSync(graphic.replace(/^images\//, '').replace(/\.png$/, ''));
		if (img && img.frames && img.image) return this.setFrames(img);
		if (img && img.bitmap) img = img.bitmap;
		if (!img) return this;
		const iw = img.width, ih = img.height;
		if (animated) {
			const fw = w || ih, fh = h || ih;
			const frames = [];
			for (let y = 0; y + fh <= ih; y += fh) for (let x = 0; x + fw <= iw; x += fw) frames.push({ name: '', x, y, w: fw, h: fh, fx: 0, fy: 0, fw, fh, rot: false });
			return this.setFrames({ image: img, frames });
		}
		return this.setFrames({ image: img, frames: [{ name: '', x: 0, y: 0, w: iw, h: ih, fx: 0, fy: 0, fw: iw, fh: ih, rot: false }] });
	}
	makeGraphic(w, h, color = 0xffffffff) {
		w = Math.max(1, w | 0); h = Math.max(1, h | 0);
		const c = solidCanvas(colorInt(color) >>> 0);
		return this.setFrames({ image: c, solid: true, frames: [{ name: '', x: 0, y: 0, w, h, fx: 0, fy: 0, fw: w, fh: h, rot: false }] });
	}
	makeSolid(w, h, color) { this.makeGraphic(1, 1, color); this.scale.set(w, h); this.updateHitbox(); return this; }
	updateHitbox() {
		this.width = Math.abs(this.scale.x) * this.frameWidth;
		this.height = Math.abs(this.scale.y) * this.frameHeight;
		this.offset.set(-0.5 * (this.width - this.frameWidth), -0.5 * (this.height - this.frameHeight));
		this.centerOrigin();
	}
	centerOrigin() { this.origin.set(this.frameWidth * 0.5, this.frameHeight * 0.5); }
	centerOffsets(adjustPosition = false) {
		this.offset.x = (this.frameWidth - this.width) * 0.5;
		this.offset.y = (this.frameHeight - this.height) * 0.5;
		if (adjustPosition) { this.x += this.offset.x; this.y += this.offset.y; }
	}
	setGraphicSize(w = 0, h = 0) {
		if (w <= 0 && h <= 0) return;
		const nx = w / this.frameWidth, ny = h / this.frameHeight;
		this.scale.x = nx; this.scale.y = ny;
		if (w <= 0) this.scale.x = ny;
		else if (h <= 0) this.scale.y = nx;
	}
	getGraphicMidpoint(p) { return (p || new FlxPoint()).set(this.x + this.frameWidth * 0.5, this.y + this.frameHeight * 0.5); }
	setColorTransform(rm = 1, gm = 1, bm = 1, am = 1, ro = 0, go = 0, bo = 0, ao = 0) {
		this.colorTransform.setMultipliers(rm, gm, bm, am);
		this.colorTransform.setOffsets(ro, go, bo, ao);
	}
	isOnScreen() { return true; }
	update(dt) {
		super.update(dt);
		this.animation.update(dt);
	}
	draw() {
		if (!this.frames || !this.frame || this._alpha <= 0 || !this.visible) return;
		if (this.scale.x === 0 || this.scale.y === 0) return;
		for (const cam of this.cameras) {
			if (!cam || !cam.visible || !cam.exists) continue;
			cam.drawSprite(this);
		}
	}
	destroy() {
		super.destroy();
		this.animation.destroy();
	}
	// helpers for Psych
	playAnim(name, force = false, reversed = false, frame = 0) { this.animation.play(name, force, reversed, frame); }
}

// ---------------------------------------------------------------- text
export class FlxText extends FlxSprite {
	constructor(x = 0, y = 0, fieldWidth = 0, text = '', size = 8, embedded = true) {
		super(x, y);
		this.canvas = document.createElement('canvas');
		this.ctx = this.canvas.getContext('2d');
		this._text = text == null ? '' : String(text);
		this._size = size;
		this._font = 'vcr';
		this._fontFile = null;
		this._textColor = 0xffffffff | 0;
		this._alignment = 'left';
		this._borderStyle = 'none';
		this._borderColor = 0xff000000 | 0;
		this._borderSize = 1;
		this.borderQuality = 1;
		this._fieldWidth = fieldWidth;
		this._bold = false;
		this._italic = false;
		this.wordWrap = true;
		this.autoSize = fieldWidth <= 0;
		this._dirty = true;
		this._markup = null;
		this.letterSpacing = 0;
		this.antialiasing = true;
		this.shadowOffset = new FlxPoint(1, 1);
		this._regen();
	}
	_mark() { this._dirty = true; }
	get text() { return this._text; }
	set text(v) { v = v == null ? '' : String(v); if (v !== this._text) { this._text = v; this._markup = null; this._mark(); this._regen(); } }
	get size() { return this._size; }
	set size(v) { this._size = v; this._mark(); this._regen(); }
	get font() { return this._fontFile; }
	set font(v) { this._fontFile = v; this._font = Paths.fontSync(v); Paths.font(v).then((f) => { this._font = f; this._mark(); this._regen(); }); this._mark(); }
	get color() { return this._textColor; }
	set color(c) { this._textColor = colorInt(c); this._mark(); }
	get alignment() { return this._alignment; }
	set alignment(v) { this._alignment = String(v).toLowerCase(); this._mark(); }
	get borderStyle() { return this._borderStyle; }
	set borderStyle(v) { this._borderStyle = typeof v === 'string' ? v.toLowerCase() : ['none', 'shadow', 'outline', 'outline_fast'][v] || 'none'; this._mark(); }
	get borderColor() { return this._borderColor; }
	set borderColor(v) { this._borderColor = colorInt(v); this._mark(); }
	get borderSize() { return this._borderSize; }
	set borderSize(v) { this._borderSize = v; this._mark(); }
	get fieldWidth() { return this._fieldWidth; }
	set fieldWidth(v) { this._fieldWidth = v; this.autoSize = v <= 0; this._mark(); this._regen(); }
	get bold() { return this._bold; }
	set bold(v) { this._bold = v; this._mark(); }
	get italic() { return this._italic; }
	set italic(v) { this._italic = v; this._mark(); }
	get textField() { return { get textWidth() { return 0; } }; }
	setFormat(font, size = 8, color = 0xffffffff, alignment, borderStyle, borderColor = 0, embedded = true) {
		if (font) this.font = font;
		this._size = size;
		this._textColor = colorInt(color);
		if (alignment != null) this.alignment = alignment;
		if (borderStyle != null) this.borderStyle = borderStyle;
		this._borderColor = colorInt(borderColor);
		this._mark();
		this._regen();
		return this;
	}
	setBorderStyle(style, color = 0, size = 1, quality = 1) {
		this.borderStyle = style;
		this._borderColor = colorInt(color);
		this._borderSize = size;
		this._mark();
		return this;
	}
	applyMarkup(text, rules) {
		this._text = String(text);
		this._markup = rules;
		this._mark();
		this._regen();
		return this;
	}
	_fontStr() { return `${this._italic ? 'italic ' : ''}${this._bold ? 'bold ' : ''}${this._size}px "${this._font}", monospace`; }
	_lines(ctx) {
		const paragraphs = this._text.split('\n');
		if (this.autoSize || !this.wordWrap || this._fieldWidth <= 0) return paragraphs;
		const maxW = this._fieldWidth - 4;
		const out = [];
		for (const p of paragraphs) {
			const words = p.split(' ');
			let cur = '';
			for (const w of words) {
				const t = cur ? cur + ' ' + w : w;
				if (ctx.measureText(t.replace(/\$/g, '')).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
			}
			out.push(cur);
		}
		return out;
	}
	_regen() {
		if (!this._dirty) return;
		this._dirty = false;
		const ctx = this.ctx;
		ctx.font = this._fontStr();
		const lines = this._lines(ctx);
		const lh = Math.ceil(this._size * 1.15);
		let tw = 0;
		const strip = (l) => (this._markup ? l.replace(/\$/g, '') : l);
		for (const l of lines) tw = Math.max(tw, ctx.measureText(strip(l)).width);
		this._textWidth = tw;
		const pad = this._borderStyle !== 'none' ? Math.ceil(this._borderSize) : 0;
		const w = Math.max(1, Math.ceil(this.autoSize ? tw + 4 : this._fieldWidth) + pad * 2);
		const h = Math.max(1, lines.length * lh + 4 + pad * 2);
		if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
		else ctx.clearRect(0, 0, w, h);
		ctx.font = this._fontStr();
		ctx.textBaseline = 'top';
		const drawAll = (dx, dy, color, useMarkup) => {
			lines.forEach((l, i) => {
				const lw = ctx.measureText(strip(l)).width;
				let x = 2 + pad + dx;
				const inner = w - 4 - pad * 2;
				if (this._alignment === 'center') x += (inner - lw) / 2;
				else if (this._alignment === 'right') x += inner - lw;
				const y = 2 + pad + dy + i * lh + (lh - this._size) * 0.3;
				if (useMarkup && this._markup && this._markup.length) {
					// alternate segments between default color and the marker's color
					const parts = l.split(this._markup[0].marker || '$');
					let on = false;
					for (const part of parts) {
						ctx.fillStyle = on ? cssColor(this._markup[0].format.fontColor) : color;
						ctx.fillText(part, x, y);
						x += ctx.measureText(part).width;
						on = !on;
					}
				} else {
					ctx.fillStyle = color;
					ctx.fillText(strip(l), x, y);
				}
			});
		};
		const bc = cssColor(this._borderColor);
		const bs = this._borderSize;
		this._shadowKey = this.shadowOffset.x + ',' + this.shadowOffset.y;
		if (this._borderStyle === 'shadow') drawAll(this.shadowOffset.x * bs, this.shadowOffset.y * bs, bc, false);
		else if (this._borderStyle.startsWith('outline') && bs > 0) {
			const steps = Math.max(8, Math.ceil(bs * 4));
			for (let i = 0; i < steps; i++) {
				const a = (i / steps) * Math.PI * 2;
				drawAll(Math.cos(a) * bs, Math.sin(a) * bs, bc, false);
			}
		}
		drawAll(0, 0, cssColor(this._textColor), true);
		this._frames = { image: this.canvas, frames: [{ name: '', x: 0, y: 0, w, h, fx: 0, fy: 0, fw: w, fh: h, rot: false }], dynamic: true };
		this._setFrameIndex(0);
		this.frameWidth = w;
		this.frameHeight = h;
		this.width = w * Math.abs(this.scale.x);
		this.height = h * Math.abs(this.scale.y);
		this.centerOrigin();
		this._texDirty = true;
	}
	get textWidth() { this._regen(); return this._textWidth; }
	get textHeight() { this._regen(); return this.frameHeight; }
	draw() {
		if (this._borderStyle === 'shadow' && this._shadowKey !== this.shadowOffset.x + ',' + this.shadowOffset.y) this._dirty = true;
		if (this._dirty) this._regen();
		if (this._texDirty && FlxG.renderer) {
			FlxG.renderer.upload(FlxG.renderer.texture(this.canvas), this.canvas);
			this._texDirty = false;
		}
		super.draw();
	}
	updateHitbox() { this._regen(); super.updateHitbox(); }
	destroy() { super.destroy(); if (FlxG.renderer) FlxG.renderer.deleteTexture(this.canvas); }
}
export const FlxTextBorderStyle = { NONE: 'none', SHADOW: 'shadow', OUTLINE: 'outline', OUTLINE_FAST: 'outline_fast' };
export const FlxTextAlign = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFY: 'left' };
export class FlxTextFormat { constructor(fontColor, bold, italic, borderColor) { this.fontColor = fontColor; this.bold = bold; this.italic = italic; this.borderColor = borderColor; } }
export class FlxTextFormatMarkerPair { constructor(format, marker) { this.format = format; this.marker = marker; } }

// ---------------------------------------------------------------- backdrop
export class FlxBackdrop extends FlxSprite {
	constructor(graphic, repeatAxes = 3, spacingX = 0, spacingY = 0) {
		super(0, 0, graphic);
		if (typeof repeatAxes === 'string') repeatAxes = FlxAxes.fromString(repeatAxes);
		this.repeatAxes = repeatAxes;
		this.spacing = new FlxPoint(spacingX, spacingY);
	}
	draw() {
		if (!this.frames || !this.frame || this._alpha <= 0 || !this.visible) return;
		for (const cam of this.cameras) {
			if (!cam || !cam.visible || !cam.exists) continue;
			const tw = this.frameWidth * Math.abs(this.scale.x) + this.spacing.x;
			const th = this.frameHeight * Math.abs(this.scale.y) + this.spacing.y;
			if (tw <= 0 || th <= 0) continue;
			const ox = this.x, oy = this.y;
			// visible world rect in this sprite's scroll space (account for zoom)
			const z = cam.zoom || 1;
			const viewW = cam.width / z, viewH = cam.height / z;
			const left = cam.scroll.x * this.scrollFactor.x + (cam.width - viewW) / 2;
			const top = cam.scroll.y * this.scrollFactor.y + (cam.height - viewH) / 2;
			let xs = [ox], ys = [oy];
			if (this.repeatAxes & 1) {
				const start = ox + Math.floor((left - ox) / tw) * tw - tw;
				xs = [];
				for (let x = start; x < left + viewW + tw; x += tw) xs.push(x);
			}
			if (this.repeatAxes & 2) {
				const start = oy + Math.floor((top - oy) / th) * th - th;
				ys = [];
				for (let y = start; y < top + viewH + th; y += th) ys.push(y);
			}
			if (xs.length * ys.length > 4000) continue;
			for (const y of ys) for (const x of xs) {
				this.x = x; this.y = y;
				cam.drawSprite(this);
			}
			this.x = ox; this.y = oy;
		}
	}
}

// ---------------------------------------------------------------- groups
export class FlxGroup extends FlxBasic {
	constructor(maxSize = 0) {
		super();
		this.members = [];
		this.maxSize = maxSize;
	}
	get length() { return this.members.length; }
	add(o) { if (o && !this.members.includes(o)) this.members.push(o); return o; }
	insert(i, o) {
		if (!o) return o;
		const cur = this.members.indexOf(o);
		if (cur >= 0) this.members.splice(cur, 1);
		i = Math.max(0, Math.min(this.members.length, i | 0));
		this.members.splice(i, 0, o);
		return o;
	}
	remove(o, splice = false) { const i = this.members.indexOf(o); if (i >= 0) this.members.splice(i, 1); return o; }
	replace(o, n) { const i = this.members.indexOf(o); if (i >= 0) this.members[i] = n; return n; }
	clear() { this.members.length = 0; }
	forEach(f) { for (const m of this.members.slice()) if (m) f(m); }
	forEachAlive(f) { for (const m of this.members.slice()) if (m && m.exists && m.alive) f(m); }
	forEachExists(f) { for (const m of this.members.slice()) if (m && m.exists) f(m); }
	forEachDead(f) { for (const m of this.members.slice()) if (m && !m.alive) f(m); }
	getFirstAlive() { return this.members.find((m) => m && m.alive) || null; }
	getFirstDead() { return this.members.find((m) => m && !m.alive) || null; }
	countLiving() { return this.members.filter((m) => m && m.alive).length; }
	recycle(cls, factory) { const d = this.getFirstDead(); if (d) { d.revive(); return d; } const n = factory ? factory() : new (cls || FlxSprite)(); this.add(n); return n; }
	indexOf(o) { return this.members.indexOf(o); }
	sort(fn, order = -1) { this.members.sort((a, b) => fn(order, a, b)); }
	iterator() { let i = 0; const m = this.members.slice(); return { hasNext: () => i < m.length, next: () => m[i++] }; }
	[Symbol.iterator]() { return this.members.slice()[Symbol.iterator](); }
	update(dt) { for (const m of this.members.slice()) if (m && m.exists && m.active) m.update(dt); }
	draw() { for (const m of this.members.slice()) if (m && m.exists && m.visible) m.draw(); }
	destroy() { super.destroy(); for (const m of this.members) if (m && m.destroy) m.destroy(); this.members = []; }
	kill() { super.kill(); }
}
export const FlxTypedGroup = FlxGroup;
// Group whose cameras propagate to children (used for strums/notes)
export class FlxCamGroup extends FlxGroup {
	get cameras() { return super.cameras; }
	set cameras(v) { this._cameras = v; for (const m of this.members) if (m) m.cameras = v; }
	add(o) { super.add(o); if (o && this._cameras) o.cameras = this._cameras; return o; }
	insert(i, o) { super.insert(i, o); if (o && this._cameras) o.cameras = this._cameras; return o; }
}

// FlxSpriteGroup: moving the group moves its children (relative positioning)
export class FlxSpriteGroup extends FlxGroup {
	constructor(x = 0, y = 0) {
		super();
		this._x = x; this._y = y;
		this._alpha = 1;
		this.scrollFactor = new FlxPoint(1, 1);
		this.scale = new FlxPoint(1, 1);
		this.angle = 0;
		this.color = 0xffffffff;
	}
	get x() { return this._x; }
	set x(v) { const d = v - this._x; this._x = v; for (const m of this.members) if (m) m.x += d; }
	get y() { return this._y; }
	set y(v) { const d = v - this._y; this._y = v; for (const m of this.members) if (m) m.y += d; }
	get alpha() { return this._alpha; }
	set alpha(v) { const old = this._alpha || 1e-9; this._alpha = v; for (const m of this.members) if (m) m.alpha = (m.alpha / old) * v; }
	get cameras() { return super.cameras; }
	set cameras(v) { this._cameras = v; for (const m of this.members) if (m) m.cameras = v; }
	add(o) { if (o) { o.x += this._x; o.y += this._y; if (this._cameras) o.cameras = this._cameras; } return super.add(o); }
	setPosition(x, y) { this.x = x; this.y = y; }
}

// ---------------------------------------------------------------- camera
export class FlxCamera extends FlxBasic {
	constructor(x = 0, y = 0, width = 0, height = 0, zoom = 1) {
		super();
		this.x = x;
		this.y = y;
		this._width = width || FlxG.width;
		this._height = height || FlxG.height;
		this.zoom = zoom || 1;
		this.angle = 0;
		this.alpha = 1;
		this.color = 0xffffffff | 0;
		this.scroll = new FlxPoint();
		this.bgColor = 0xff000000 | 0;
		this.target = null;
		this.targetOffset = new FlxPoint();
		this.followLerp = 1;
		this.style = 0;
		this.deadzone = null;
		this.filters = null;
		this.filtersEnabled = true;
		this.antialiasing = false;
		this.pixelPerfectRender = false;
		this.useBgAlphaBlending = false;
		this._fx = { flash: null, fade: null, shake: null };
		this.target_ = null;
		this.flashSprite = { x: 0, y: 0, scaleX: 1, scaleY: 1, alpha: 1 };
		this.minScrollX = null; this.maxScrollX = null; this.minScrollY = null; this.maxScrollY = null;
		this.viewOffsetX = 0;
		this.rt = null;
		this.canvas = { scaleX: 1, scaleY: 1 };
	}
	get width() { return this._width; }
	set width(v) { this._width = Math.max(1, v | 0); }
	get height() { return this._height; }
	set height(v) { this._height = Math.max(1, v | 0); }
	get visible() { return this._visible !== false; }
	set visible(v) { this._visible = v; }
	setSize(w, h) { this.width = w; this.height = h; }
	setPosition(x = 0, y = 0) { this.x = x; this.y = y; }
	setScrollBounds() {}
	setScrollBoundsRect() {}
	follow(target, style = 0, lerp = 1) { this.target = target; this.style = style; this.followLerp = lerp; }
	snapToTarget() { if (this.target) { const m = this.target.getMidpoint ? this.target.getMidpoint() : this.target; this.scroll.set(m.x - this.width * 0.5, m.y - this.height * 0.5); } }
	focusOn(p) { this.scroll.set(p.x - this.width * 0.5, p.y - this.height * 0.5); }
	setFilters(f) { this.filters = f && f.length ? f : null; }
	flash(color = 0xffffffff, duration = 1, onComplete = null, force = false) {
		if (!force && this._fx.flash && this._fx.flash.alpha > 0) return;
		this._fx.flash = { color: colorInt(color), duration: Math.max(duration, 0.000001), alpha: 1, onComplete };
	}
	fade(color = 0xff000000, duration = 1, fadeIn = false, onComplete = null, force = false) {
		if (!force && this._fx.fade && !this._fx.fade.done) return;
		this._fx.fade = { color: colorInt(color), duration: Math.max(duration, 0.000001), fadeIn, alpha: fadeIn ? 1 : 0.000001, onComplete, done: false };
	}
	shake(intensity = 0.05, duration = 0.5, onComplete = null, force = true, axes = 3) {
		if (!force && this._fx.shake) return;
		this._fx.shake = { intensity, duration, onComplete, axes };
	}
	stopFX() { this._fx.flash = null; this._fx.fade = null; this._fx.shake = null; }
	stopFlash() { this._fx.flash = null; }
	stopFade() { this._fx.fade = null; }
	stopShake() { this._fx.shake = null; }
	update(dt) {
		if (this.target) {
			const m = this.target.getMidpoint ? this.target.getMidpoint() : new FlxPoint(this.target.x, this.target.y);
			const tx = m.x + this.targetOffset.x - this.width * 0.5;
			const ty = m.y + this.targetOffset.y - this.height * 0.5;
			const lerp = this.followLerp;
			if (lerp >= 1) this.scroll.set(tx, ty);
			else {
				// Flixel 5.x: lerp is per-frame at 60fps; scale to real elapsed
				const f = 1 - Math.pow(1 - Math.max(0, lerp), dt * 60);
				this.scroll.x += (tx - this.scroll.x) * f;
				this.scroll.y += (ty - this.scroll.y) * f;
			}
		}
		const fl = this._fx.flash;
		if (fl) {
			fl.alpha -= dt / fl.duration;
			if (fl.alpha <= 0) { this._fx.flash = null; fl.onComplete && fl.onComplete(); }
		}
		const fa = this._fx.fade;
		if (fa && !fa.done) {
			fa.alpha += (fa.fadeIn ? -1 : 1) * dt / fa.duration;
			if (fa.fadeIn ? fa.alpha <= 0 : fa.alpha >= 1) {
				fa.alpha = fa.fadeIn ? 0 : 1;
				fa.done = true;
				fa.onComplete && fa.onComplete();
			}
		}
		const sh = this._fx.shake;
		if (sh) {
			sh.duration -= dt;
			if (sh.duration <= 0) { this._fx.shake = null; sh.onComplete && sh.onComplete(); }
		}
	}

	// ---- rendering (called by Game)
	beginFrame(r) {
		if (!this.rt) this.rt = r.createTarget(this.width, this.height);
		else r.resizeTarget(this.rt, this.width, this.height);
		r.bindTarget(this.rt);
		const [cr, cg, cb, ca] = rgbaOf(this.bgColor);
		r.clear(cr, cg, cb, ca);
	}
	drawSprite(s) {
		const r = FlxG.renderer;
		if (!this.rt) return;
		r.bindTarget(this.rt);
		const f = s.frame;
		const atlas = s.frames;
		const tex = r.texture(atlas.image);
		// region (displayed, unrotated) in source-local coords
		let rx0 = f.fx, ry0 = f.fy;
		let rw = f.rot ? f.h : f.w, rh = f.rot ? f.w : f.h;
		let rx1 = rx0 + rw, ry1 = ry0 + rh;
		if (s.clipRect) {
			const c = s.clipRect;
			rx0 = Math.max(rx0, c.x); ry0 = Math.max(ry0, c.y);
			rx1 = Math.min(rx1, c.x + c.width); ry1 = Math.min(ry1, c.y + c.height);
			if (rx1 <= rx0 || ry1 <= ry0) return;
		}
		// uv for a source-local point
		const tw = tex.w, th = tex.h;
		const uvOf = (lx, ly) => {
			const dx = lx - f.fx, dy = ly - f.fy;
			if (atlas.solid) return [0.25 + 0.5 * (dx / f.w), 0.25 + 0.5 * (dy / f.h)];
			if (f.rot) return [(f.x + f.w - dy) / tw, (f.y + dx) / th];
			return [(f.x + dx) / tw, (f.y + dy) / th];
		};
		const flipX = s.flipXEff, flipY = s.flipY !== !!(s.animation._curAnim && s.animation._curAnim.flipY);
		const fw = s.frameWidth || f.fw, fh = s.frameHeight || f.fh;
		const corners = [[rx0, ry0], [rx1, ry0], [rx0, ry1], [rx1, ry1]];
		const ang = (s.angle * Math.PI) / 180;
		const cos = Math.cos(ang), sin = Math.sin(ang);
		const sx = s.x - this.scroll.x * s.scrollFactor.x - s.offset.x + s.origin.x;
		const sy = s.y - this.scroll.y * s.scrollFactor.y - s.offset.y + s.origin.y;
		const z = this.zoom, cx = this.width * 0.5, cy = this.height * 0.5;
		const pos = this._pos || (this._pos = new Float32Array(8));
		const uv = this._uv || (this._uv = new Float32Array(8));
		for (let i = 0; i < 4; i++) {
			const [lx, ly] = corners[i];
			const u = uvOf(lx, ly);
			uv[i * 2] = u[0]; uv[i * 2 + 1] = u[1];
			let px = flipX ? fw - lx : lx;
			let py = flipY ? fh - ly : ly;
			px = (px - s.origin.x) * s.scale.x;
			py = (py - s.origin.y) * s.scale.y;
			let qx = px * cos - py * sin + sx;
			let qy = px * sin + py * cos + sy;
			pos[i * 2] = (qx - cx) * z + cx;
			pos[i * 2 + 1] = (qy - cy) * z + cy;
		}
		const ct = s.colorTransform;
		const mul = [ct.redMultiplier, ct.greenMultiplier, ct.blueMultiplier, ct.alphaMultiplier];
		const off = [ct.redOffset / 255, ct.greenOffset / 255, ct.blueOffset / 255, ct.alphaOffset / 255];
		const shader = s.shader && s.shader.getProgram ? s.shader : null;
		r.quad(tex, pos, uv, s._alpha, mul, off, s.antialiasing, s.blend || 'normal', shader);
	}
	fill(color, alpha = 1) {
		const r = FlxG.renderer;
		const [cr, cg, cb, ca] = rgbaOf(color);
		const t = r.white;
		const w = this.width, h = this.height;
		r.quad(t, [0, 0, w, 0, 0, h, w, h], [0, 0, 1, 0, 0, 1, 1, 1], ca * alpha, [cr, cg, cb, 1], ZERO4, false, 'normal', null);
	}
	endFrame(r) {
		r.bindTarget(this.rt);
		const fl = this._fx.flash, fa = this._fx.fade;
		if (fl && fl.alpha > 0) this.fill(fl.color, fl.alpha);
		if (fa && fa.alpha > 0) this.fill(fa.color, fa.alpha);
		r.flush();
	}
	applyFilters(r) {
		let src = this.rt;
		if (!this.filters || !this.filtersEnabled) return src;
		for (const f of this.filters) {
			const sh = f && (f.shader || f);
			if (!sh || !sh.getProgram) continue;
			const dst = this._pp && this._pp !== src ? this._pp : (this._pp2 && this._pp2 !== src ? this._pp2 : null);
			let tgt = dst;
			if (!tgt) {
				tgt = r.createTarget(this.width, this.height);
				if (!this._pp) this._pp = tgt; else this._pp2 = tgt;
			}
			r.resizeTarget(tgt, this.width, this.height);
			r.bindTarget(tgt);
			r.clear(0, 0, 0, 0);
			const w = this.width, h = this.height;
			r.blitTarget(src, [0, 0, w, 0, 0, h, w, h], 1, null, sh, true);
			r.flush();
			src = tgt;
		}
		return src;
	}
	composite(r, src, gx = 0, gy = 0, gs = 1) {
		if (!this.visible || this.alpha <= 0) return;
		let ox = this.x + this.flashSprite.x, oy = this.y + this.flashSprite.y;
		const sh = this._fx.shake;
		if (sh) {
			if (sh.axes & 1) ox += (Math.random() * 2 - 1) * sh.intensity * this.width;
			if (sh.axes & 2) oy += (Math.random() * 2 - 1) * sh.intensity * this.height;
		}
		const w = this.width, h = this.height;
		const a = (this.angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
		const pts = [[0, 0], [w, 0], [0, h], [w, h]];
		const pos = [];
		for (const [px, py] of pts) {
			const dx = px - w / 2, dy = py - h / 2;
			pos.push(gx + gs * (dx * c - dy * s + w / 2 + ox), gy + gs * (dx * s + dy * c + h / 2 + oy));
		}
		const [cr, cg, cb] = rgbaOf(this.color);
		r.blitTarget(src, pos, this.alpha, [cr, cg, cb, 1], null, true);
	}
	destroy() {
		super.destroy();
		const r = FlxG.renderer;
		if (r) { r.deleteTarget(this.rt); r.deleteTarget(this._pp); r.deleteTarget(this._pp2); }
		this.rt = this._pp = this._pp2 = null;
	}
}
FlxCamera._defaultCameras = [];
export const FlxCameraFollowStyle = { LOCKON: 0, PLATFORMER: 1, TOPDOWN: 2, TOPDOWN_TIGHT: 3, SCREEN_BY_SCREEN: 4, NO_DEAD_ZONE: 5 };

export class CameraFrontEnd {
	constructor() { this.list = []; this.defaults = []; this.bgColor = 0xff000000; }
	add(cam, defaultDrawTarget = true) {
		if (!cam) { console.warn('cameras.add: no camera', new Error().stack); return cam; }
		if (!this.list.includes(cam)) this.list.push(cam);
		if (defaultDrawTarget && !this.defaults.includes(cam)) this.defaults.push(cam);
		FlxCamera._defaultCameras = this.defaults;
		return cam;
	}
	insert(cam, pos, defaultDrawTarget = true) {
		const i = this.list.indexOf(cam);
		if (i >= 0) this.list.splice(i, 1);
		this.list.splice(Math.max(0, Math.min(this.list.length, pos)), 0, cam);
		if (defaultDrawTarget && !this.defaults.includes(cam)) this.defaults.push(cam);
		FlxCamera._defaultCameras = this.defaults;
		return cam;
	}
	remove(cam, destroy = true) {
		const i = this.list.indexOf(cam);
		if (i >= 0) this.list.splice(i, 1);
		const j = this.defaults.indexOf(cam);
		if (j >= 0) this.defaults.splice(j, 1);
		if (destroy) cam.destroy();
		FlxCamera._defaultCameras = this.defaults;
	}
	setDefaultDrawTarget(cam, v) {
		const j = this.defaults.indexOf(cam);
		if (v && j < 0) this.defaults.push(cam);
		if (!v && j >= 0) this.defaults.splice(j, 1);
	}
	reset(cam) {
		for (const c of this.list) c.destroy();
		this.list = [];
		this.defaults = [];
		cam = cam || new FlxCamera();
		this.add(cam);
		FlxG.camera = cam;
	}
	flash(c, d, cb, f) { for (const x of this.list) x.flash(c, d, cb, f); }
	fade(c, d, i, cb, f) { for (const x of this.list) x.fade(c, d, i, cb, f); }
	shake(i, d, cb, f) { for (const x of this.list) x.shake(i, d, cb, f); }
}
FlxG.cameras = new CameraFrontEnd();

// ---------------------------------------------------------------- tweens
const PI2 = Math.PI / 2;
const B1 = 1 / 2.75, B2 = 2 / 2.75, B3 = 1.5 / 2.75, B4 = 2.5 / 2.75, B5 = 2.25 / 2.75, B6 = 2.625 / 2.75;
const ELASTIC_AMPLITUDE = 1, ELASTIC_PERIOD = 0.4;
export const FlxEase = {
	linear: (t) => t,
	quadIn: (t) => t * t, quadOut: (t) => -t * (t - 2), quadInOut: (t) => (t <= 0.5 ? t * t * 2 : 1 - --t * t * 2),
	cubeIn: (t) => t * t * t, cubeOut: (t) => 1 + --t * t * t, cubeInOut: (t) => (t <= 0.5 ? t * t * t * 4 : 1 + --t * t * t * 4),
	quartIn: (t) => t * t * t * t, quartOut: (t) => 1 - (t -= 1) * t * t * t, quartInOut: (t) => (t <= 0.5 ? t * t * t * t * 8 : (1 - (t = t * 2 - 2) * t * t * t) / 2 + 0.5),
	quintIn: (t) => t * t * t * t * t, quintOut: (t) => (t = t - 1) * t * t * t * t + 1, quintInOut: (t) => ((t *= 2) < 1 ? (t * t * t * t * t) / 2 : ((t -= 2) * t * t * t * t + 2) / 2),
	smoothStepIn: (t) => 2 * FlxEase.smoothStepInOut(t / 2), smoothStepOut: (t) => 2 * FlxEase.smoothStepInOut(t / 2 + 0.5) - 1, smoothStepInOut: (t) => t * t * (t * -2 + 3),
	smootherStepIn: (t) => 2 * FlxEase.smootherStepInOut(t / 2), smootherStepOut: (t) => 2 * FlxEase.smootherStepInOut(t / 2 + 0.5) - 1, smootherStepInOut: (t) => t * t * t * (t * (t * 6 - 15) + 10),
	sineIn: (t) => -Math.cos(PI2 * t) + 1, sineOut: (t) => Math.sin(PI2 * t), sineInOut: (t) => -Math.cos(Math.PI * t) / 2 + 0.5,
	bounceIn: (t) => 1 - FlxEase.bounceOut(1 - t),
	bounceOut: (t) => { if (t < B1) return 7.5625 * t * t; if (t < B2) return 7.5625 * (t - B3) * (t - B3) + 0.75; if (t < B4) return 7.5625 * (t - B5) * (t - B5) + 0.9375; return 7.5625 * (t - B6) * (t - B6) + 0.984375; },
	bounceInOut: (t) => (t < 0.5 ? (1 - FlxEase.bounceOut(1 - 2 * t)) / 2 : (1 + FlxEase.bounceOut(2 * t - 1)) / 2),
	circIn: (t) => -(Math.sqrt(1 - t * t) - 1), circOut: (t) => Math.sqrt(1 - (t - 1) * (t - 1)), circInOut: (t) => (t <= 0.5 ? (Math.sqrt(1 - t * t * 4) - 1) / -2 : (Math.sqrt(1 - (t * 2 - 2) * (t * 2 - 2)) + 1) / 2),
	expoIn: (t) => Math.pow(2, 10 * (t - 1)), expoOut: (t) => -Math.pow(2, -10 * t) + 1, expoInOut: (t) => (t < 0.5 ? Math.pow(2, 10 * (t * 2 - 1)) / 2 : (-Math.pow(2, -10 * (t * 2 - 1)) + 2) / 2),
	backIn: (t) => t * t * (2.70158 * t - 1.70158), backOut: (t) => 1 - --t * t * (-2.70158 * t - 1.70158),
	backInOut: (t) => { t *= 2; if (t < 1) return (t * t * (2.70158 * t - 1.70158)) / 2; t--; return (1 - --t * t * (-2.70158 * t - 1.70158)) / 2 + 0.5; },
	elasticIn: (t) => -(ELASTIC_AMPLITUDE * Math.pow(2, 10 * (t -= 1)) * Math.sin(((t - (ELASTIC_PERIOD / (2 * Math.PI)) * Math.asin(1 / ELASTIC_AMPLITUDE)) * (2 * Math.PI)) / ELASTIC_PERIOD)),
	elasticOut: (t) => ELASTIC_AMPLITUDE * Math.pow(2, -10 * t) * Math.sin(((t - (ELASTIC_PERIOD / (2 * Math.PI)) * Math.asin(1 / ELASTIC_AMPLITUDE)) * (2 * Math.PI)) / ELASTIC_PERIOD) + 1,
	elasticInOut: (t) => {
		if (t < 0.5) return -0.5 * (Math.pow(2, 10 * (t -= 0.5)) * Math.sin(((t - ELASTIC_PERIOD / 4) * (2 * Math.PI)) / ELASTIC_PERIOD));
		return Math.pow(2, -10 * (t -= 0.5)) * Math.sin(((t - ELASTIC_PERIOD / 4) * (2 * Math.PI)) / ELASTIC_PERIOD) * 0.5 + 1;
	},
};
export function easeByName(n) {
	if (typeof n === 'function') return n;
	if (!n) return FlxEase.linear;
	const k = Object.keys(FlxEase).find((e) => e.toLowerCase() === String(n).toLowerCase().trim());
	return k ? FlxEase[k] : FlxEase.linear;
}

export const FlxTweenType = { PERSIST: 1, LOOPING: 2, PINGPONG: 4, ONESHOT: 8, BACKWARD: 16 };

function getPath(o, path) { const ps = path.split('.'); for (let i = 0; i < ps.length - 1; i++) o = o[ps[i]]; return [o, ps[ps.length - 1]]; }

export class FlxTween {
	constructor(opts = {}, manager) {
		this.ease = easeByName(opts.ease);
		this.onComplete = opts.onComplete || null;
		this.onUpdate = opts.onUpdate || null;
		this.onStart = opts.onStart || null;
		this.startDelay = opts.startDelay || 0;
		this.loopDelay = opts.loopDelay || 0;
		this.type = opts.type || FlxTweenType.ONESHOT;
		if (typeof this.type === 'string') this.type = FlxTweenType[this.type.toUpperCase()] || 8;
		this.backward = (this.type & 16) !== 0;
		this.duration = 0;
		this.elapsed = 0;
		this.active = true;
		this.finished = false;
		this.scale = 0;
		this.percent = 0;
		this.executions = 0;
		this.manager = manager || FlxTween.globalManager;
		this._delayLeft = this.startDelay;
		this._started = false;
	}
	start() { this.manager.list.push(this); return this; }
	cancel() { this.active = false; this.finished = true; this.manager.remove(this); }
	destroy() { this.cancel(); }
	update(dt) {
		if (!this.active || this.finished) return;
		if (this._delayLeft > 0) { this._delayLeft -= dt; if (this._delayLeft > 0) return; dt = -this._delayLeft; }
		if (!this._started) { this._started = true; this.onStart && this.onStart(this); this._begin && this._begin(); }
		this.elapsed += dt;
		let t = this.duration > 0 ? Math.min(1, this.elapsed / this.duration) : 1;
		this.percent = t;
		let p = this.backward ? 1 - t : t;
		if (this.type & 4 && this.executions % 2 === 1) p = 1 - t;
		this.scale = this.ease(p);
		this._apply(this.scale);
		this.onUpdate && this.onUpdate(this);
		if (t >= 1) {
			this.executions++;
			const loop = this.type & (2 | 4);
			if (loop) { this.elapsed = 0; this._delayLeft = this.loopDelay; }
			else { this.finished = true; this.active = false; this.manager.remove(this); }
			this.onComplete && this.onComplete(this);
		}
	}
	_apply() {}
	static tween(obj, values, duration = 1, opts) { return new VarTween(obj, values, duration, opts).start(); }
	static color(sprite, duration = 1, from = 0xffffffff, to = 0xffffffff, opts) { return new ColorTween(sprite, duration, from, to, opts).start(); }
	static num(from, to, duration = 1, opts, fn) { return new NumTween(from, to, duration, opts, fn).start(); }
	static angle(sprite, from, to, duration = 1, opts) { return FlxTween.tween(sprite, { angle: to }, duration, opts); }
	static cancelTweensOf(obj) { for (const t of FlxTween.globalManager.list.slice()) if (t.obj === obj) t.cancel(); }
	static completeTweensOf(obj) { for (const t of FlxTween.globalManager.list.slice()) if (t.obj === obj) { t.elapsed = t.duration; t.update(0); } }
}
export class TweenManager {
	constructor() { this.list = []; this.active = true; }
	update(dt) { if (!this.active) return; for (const t of this.list.slice()) t.update(dt); }
	remove(t) { const i = this.list.indexOf(t); if (i >= 0) this.list.splice(i, 1); }
	clear() { this.list = []; }
	tween(o, v, d, opts) { return new VarTween(o, v, d, opts, this).start(); }
}
FlxTween.globalManager = new TweenManager();
export class VarTween extends FlxTween {
	constructor(obj, values, duration, opts, manager) {
		super(opts, manager);
		this.obj = obj;
		this.values = values;
		this.duration = duration;
		this.props = null;
	}
	_begin() {
		this.props = [];
		for (const k in this.values) {
			const [o, f] = getPath(this.obj, k);
			if (o == null) continue;
			const from = +o[f] || 0;
			this.props.push({ o, f, from, delta: +this.values[k] - from });
		}
	}
	_apply(s) {
		if (!this.props) this._begin();
		for (const p of this.props) p.o[p.f] = p.from + p.delta * s;
	}
}
export class ColorTween extends FlxTween {
	constructor(sprite, duration, from, to, opts) {
		super(opts);
		this.obj = sprite;
		this.sprite = sprite;
		this.duration = duration;
		this.startColor = colorInt(from);
		this.endColor = colorInt(to);
		this.color = this.startColor;
	}
	_apply(s) {
		this.color = FlxColor.interpolate(this.startColor, this.endColor, s);
		if (this.sprite) {
			this.sprite.color = this.color;
			const a = rgbaOf(this.color)[3];
			if ('alpha' in this.sprite && (this.startColor >>> 24) !== (this.endColor >>> 24)) this.sprite.alpha = a;
		}
	}
}
export class NumTween extends FlxTween {
	constructor(from, to, duration, opts, fn) {
		super(opts);
		this.from = from; this.to = to; this.duration = duration; this.fn = fn; this.value = from;
	}
	_apply(s) { this.value = this.from + (this.to - this.from) * s; this.fn && this.fn(this.value); }
}

// ---------------------------------------------------------------- timers
export class FlxTimer {
	constructor(manager) {
		this.manager = manager || FlxTimer.globalManager;
		this.time = 0;
		this.loops = 1;
		this.active = false;
		this.finished = false;
		this._timeCounter = 0;
		this._loopsCounter = 0;
		this.onComplete = null;
	}
	get elapsedTime() { return this._timeCounter; }
	get timeLeft() { return this.time - this._timeCounter; }
	get loopsLeft() { return this.loops - this._loopsCounter; }
	get elapsedLoops() { return this._loopsCounter; }
	get progress() { return this.time > 0 ? this._timeCounter / this.time : 0; }
	start(time = 1, onComplete = null, loops = 1) {
		this.time = Math.max(0, time);
		this.onComplete = onComplete;
		this.loops = loops;
		this.active = true;
		this.finished = false;
		this._timeCounter = 0;
		this._loopsCounter = 0;
		if (!this.manager.list.includes(this)) this.manager.list.push(this);
		return this;
	}
	reset(t = -1) { if (t < 0) t = this.time; this.start(t, this.onComplete, this.loops); return this; }
	cancel() { this.finished = true; this.active = false; this.manager.remove(this); }
	destroy() { this.cancel(); }
	update(dt) {
		if (!this.active || this.finished) return;
		this._timeCounter += dt;
		while (this._timeCounter >= this.time && this.active && !this.finished) {
			this._timeCounter -= this.time;
			this._loopsCounter++;
			if (this.loops > 0 && this._loopsCounter >= this.loops) { this.finished = true; this.active = false; this.manager.remove(this); }
			this.onComplete && this.onComplete(this);
			if (this.time <= 0) break;
		}
	}
	static wait(t, cb) { return new FlxTimer().start(t, cb); }
}
export class TimerManager {
	constructor() { this.list = []; this.active = true; }
	update(dt) { if (!this.active) return; for (const t of this.list.slice()) t.update(dt); }
	remove(t) { const i = this.list.indexOf(t); if (i >= 0) this.list.splice(i, 1); }
	clear() { this.list = []; }
}
FlxTimer.globalManager = new TimerManager();

// ---------------------------------------------------------------- sound
export const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const masterGain = audioCtx.createGain();
masterGain.connect(audioCtx.destination);
const bufferCache = new Map();
export function loadAudio(path) {
	const url = Paths.resolve(path);
	if (!url) return Promise.resolve(null);
	if (bufferCache.has(url)) return bufferCache.get(url);
	const p = fetch(url)
		.then((r) => (r.ok ? r.arrayBuffer() : null))
		.then((ab) => (ab ? audioCtx.decodeAudioData(ab) : null))
		.catch((e) => { console.warn('audio fail', path, e); return null; });
	bufferCache.set(url, p);
	return p;
}

export class FlxSound extends FlxBasic {
	constructor(buffer = null) {
		super();
		this.buffer = buffer;
		this.gain = audioCtx.createGain();
		this.gain.connect(masterGain);
		this._volume = 1;
		this._pitch = 1;
		this.looped = false;
		this.loopTime = 0;
		this.endTime = null;
		this.playing = false;
		this.paused = false;
		this._src = null;
		this._startCtx = 0;
		this._startOffset = 0;
		this._pausedAt = 0;
		this.onComplete = null;
		this.autoDestroy = false;
		this.persist = false;
		this._fadeTween = null;
		this.amplitude = 0;
		this.group = null;
		this.muted = false;
	}
	loadEmbedded(buffer, looped = false, autoDestroy = false, onComplete = null) {
		this.buffer = buffer;
		this.looped = looped;
		this.autoDestroy = autoDestroy;
		this.onComplete = onComplete;
		return this;
	}
	get length() { return this.buffer ? this.buffer.duration * 1000 : 0; }
	get volume() { return this._volume; }
	set volume(v) { this._volume = Math.max(0, Math.min(1, v)); this.gain.gain.value = this.muted ? 0 : this._volume; }
	get pitch() { return this._pitch; }
	set pitch(v) {
		if (this.playing) { const t = this.time; this._pitch = v; this._restartAt(t); }
		else this._pitch = v;
	}
	get time() {
		if (this.playing && this._src) {
			let t = this._startOffset + (audioCtx.currentTime - this._startCtx) * 1000 * this._pitch;
			if (this.looped && this.buffer) { const L = this.length; if (t >= L) t = this.loopTime + ((t - this.loopTime) % (L - this.loopTime || L)); }
			return t;
		}
		return this._pausedAt;
	}
	set time(v) {
		if (this.playing) this._restartAt(v);
		else this._pausedAt = v;
	}
	_restartAt(ms) {
		this._stopSrc();
		this._startSrc(ms);
	}
	_startSrc(ms, when = 0) {
		if (!this.buffer) return;
		const src = audioCtx.createBufferSource();
		src.buffer = this.buffer;
		src.playbackRate.value = this._pitch;
		src.loop = this.looped;
		if (this.looped) { src.loopStart = this.loopTime / 1000; src.loopEnd = this.buffer.duration; }
		src.connect(this.gain);
		const off = Math.max(0, ms / 1000);
		const at = when || audioCtx.currentTime;
		if (off < this.buffer.duration || this.looped) src.start(at, this.looped ? off % this.buffer.duration : off);
		this._src = src;
		this._startCtx = at;
		this._startOffset = ms;
		this.playing = true;
		this.paused = false;
		src.onended = () => {
			if (this._src !== src) return;
			this._src = null;
			this.playing = false;
			this._pausedAt = this.length;
			this.onComplete && this.onComplete();
			if (this.autoDestroy) this.destroy();
		};
	}
	_stopSrc() {
		if (this._src) {
			const s = this._src;
			this._src = null;
			try { s.onended = null; s.stop(); } catch (e) {}
			s.disconnect();
		}
		this.playing = false;
	}
	play(forceRestart = false, startTime = 0, endTime) {
		if (this.playing && !forceRestart) return this;
		this._stopSrc();
		this._startSrc(startTime);
		return this;
	}
	// start precisely at an AudioContext time (used to sync inst & vocals)
	playAt(ctxTime, startTime = 0) { this._stopSrc(); this._startSrc(startTime, ctxTime); return this; }
	pause() { if (!this.playing) return this; this._pausedAt = this.time; this._stopSrc(); this.paused = true; return this; }
	resume() { if (this.playing) return this; this._startSrc(this._pausedAt); return this; }
	stop() { this._stopSrc(); this._pausedAt = 0; this.paused = false; return this; }
	fadeIn(dur = 1, from = 0, to = 1, onComplete) {
		if (!this.playing) this.play();
		if (this._fadeTween) this._fadeTween.cancel();
		this.volume = from;
		this._fadeTween = FlxTween.num(from, to, dur, { onComplete }, (v) => (this.volume = v));
		return this;
	}
	fadeOut(dur = 1, to = 0, onComplete) {
		if (this._fadeTween) this._fadeTween.cancel();
		this._fadeTween = FlxTween.num(this._volume, to, dur, { onComplete }, (v) => (this.volume = v));
		return this;
	}
	get fadeTween() { return this._fadeTween; }
	destroy() { this._stopSrc(); if (this._fadeTween) this._fadeTween.cancel(); try { this.gain.disconnect(); } catch (e) {} super.destroy(); const i = FlxG.sound.list.members.indexOf(this); if (i >= 0) FlxG.sound.list.members.splice(i, 1); }
	kill() { this.stop(); super.kill(); }
}

FlxG.sound = {
	music: null,
	list: new FlxGroup(),
	_volume: 1,
	muted: false,
	get volume() { return this._volume; },
	set volume(v) { this._volume = v; masterGain.gain.value = this.muted ? 0 : v; },
	defaultMusicGroup: { sounds: [] },
	defaultSoundGroup: { sounds: [] },
	async load(path, volume = 1, looped = false) {
		const b = await loadAudio(path);
		const s = new FlxSound(b);
		s.volume = volume;
		s.looped = looped;
		FlxG.sound.list.add(s);
		return s;
	},
	// play(path or buffer)
	play(src, volume = 1, looped = false, group, autoDestroy = true, onComplete) {
		const s = new FlxSound();
		s.volume = volume;
		s.looped = looped;
		s.autoDestroy = autoDestroy && !looped;
		s.onComplete = onComplete || null;
		FlxG.sound.list.add(s);
		const go = (b) => { if (s._destroyed) return; s.buffer = b; if (b) s.play(); };
		if (src instanceof AudioBuffer) go(src);
		else loadAudio(src).then(go);
		return s;
	},
	playMusic(src, volume = 1, looped = true) {
		if (FlxG.sound.music) FlxG.sound.music.destroy();
		const s = new FlxSound();
		s.volume = volume;
		s.looped = looped;
		s.persist = true;
		FlxG.sound.music = s;
		const go = (b) => { if (FlxG.sound.music !== s) return; s.buffer = b; if (b) s.play(); };
		if (src instanceof AudioBuffer) go(src);
		else loadAudio(src).then(go);
		return s;
	},
	pause() { for (const s of FlxG.sound.list.members) if (s.playing) { s.pause(); s._wasPlaying = true; } FlxG.sound.music && FlxG.sound.music.pause(); },
	resume() { for (const s of FlxG.sound.list.members) if (s._wasPlaying) { s.resume(); s._wasPlaying = false; } },
	destroy(force) {
		for (const s of FlxG.sound.list.members.slice()) if (force || !s.persist) s.destroy();
	},
};

FlxG.keys = new Keys();

// ---------------------------------------------------------------- shaders/filters for scripts
export class FlxRuntimeShader extends Shader {
	constructor(frag, vert) { super(frag); }
}
export class ShaderFilter {
	constructor(shader) { this.shader = shader; }
}
export class BlurFilter { constructor() {} }
export class ColorMatrixFilter { constructor(m) { this.matrix = m; } }
