// Psych Engine 1.0 Lua API implemented on top of wasmoon (Lua 5.4 in WASM).
import {
	FlxG, FlxSprite, FlxText, FlxCamera, FlxTween, FlxTimer, FlxSound, FlxBackdrop, FlxGroup, FlxPoint, FlxColor, FlxEase,
	colorFromString, easeByName, rgbaOf, controls, Lib, FlxRuntimeShader, ShaderFilter, loadAudio, FlxTypedGroup, FlxRect, FlxObject,
} from './flixel.js';
import * as Paths from './paths.js';
import { ClientPrefs } from './prefs.js';
import { registry, runHaxeFor } from './hx.js';

export const FUNC = {
	Stop: '##PSYCHLUA_FUNCTIONSTOP',
	Continue: '##PSYCHLUA_FUNCTIONCONTINUE',
	StopLua: '##PSYCHLUA_FUNCTIONSTOPLUA',
	StopHScript: '##PSYCHLUA_FUNCTIONSTOPHSCRIPT',
	StopAll: '##PSYCHLUA_FUNCTIONSTOPALL',
};
const INSTANCE_STR = '##PSYCHLUA_STRINGTOOBJ';
// Lua tables arrive as arrays or plain objects ({} is an empty object); method args want an array.
const argList = (a) => (Array.isArray(a) ? a : a && typeof a === 'object' ? Object.values(a) : []);

let luaModule = null;
export async function initLua() {
	const factory = new window.wasmoon.LuaFactory('js/lib/glue.wasm');
	luaModule = await factory.getLuaModule();
}

// Lua 5.1/LuaJIT compatibility shims and dispatcher
const PRELUDE = `
unpack = unpack or table.unpack
loadstring = loadstring or load
table.getn = table.getn or function(t) return #t end
math.pow = math.pow or function(a, b) return a ^ b end
math.mod = math.mod or math.fmod
math.ldexp = math.ldexp or function(m, e) return m * 2.0 ^ e end
math.frexp = math.frexp or function(x) if x == 0 then return 0, 0 end local e = math.floor(math.log(math.abs(x), 2)) + 1 return x / 2 ^ e, e end
math.atan2 = math.atan2 or math.atan
string.gfind = string.gfind or string.gmatch
bit = bit or {
	band = function(a, b) return math.tointeger(a) & math.tointeger(b) end,
	bor = function(a, b) return math.tointeger(a) | math.tointeger(b) end,
	bxor = function(a, b) return math.tointeger(a) ~ math.tointeger(b) end,
	bnot = function(a) return ~math.tointeger(a) end,
	lshift = function(a, b) return math.tointeger(a) << b end,
	rshift = function(a, b) return math.tointeger(a) >> b end,
	tobit = function(a) return math.tointeger(a) end,
}
do
	local fmt = string.format
	string.format = function(f, ...)
		local args = table.pack(...)
		if type(f) == 'string' and f:find('%%[%-%d%.]*[dixX]') then
			for i = 1, args.n do
				if type(args[i]) == 'number' and math.type(args[i]) == 'float' and args[i] == args[i] and math.abs(args[i]) < 2^53 then
					args[i] = math.tointeger(args[i] >= 0 and math.floor(args[i]) or math.ceil(args[i]))
				end
			end
		end
		return fmt(f, table.unpack(args, 1, args.n))
	end
	local ts = tostring
	tostring = function(v)
		if math.type(v) == 'float' and v == math.floor(v) and math.abs(v) < 2^53 then return fmt('%d', v) end
		return ts(v)
	end
end
package.preload['ffi'] = function()
	local noop = function() return 0 end
	local C = setmetatable({}, { __index = function() return noop end })
	return { cdef = noop, C = C, new = function() return {} end, cast = function(_, v) return v end, typeof = noop, string = function() return '' end, load = function() return C end, os = 'Web', arch = 'wasm' }
end
function __psych_call(name, ...)
	local f = _G[name]
	if type(f) == 'function' then return f(...) end
	return nil
end
function __psych_has(name) return type(_G[name]) == 'function' end
`;

// ---------------------------------------------------------------- reflection helpers (LuaUtils)
function isPrimitive(v) { return v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean'; }
function toLua(v, depth = 0) {
	if (isPrimitive(v)) return v === undefined ? null : v;
	if (typeof v === 'bigint') return Number(v);
	if (depth > 2) return null;
	if (Array.isArray(v)) return v.map((x) => toLua(x, depth + 1));
	if (v instanceof Float32Array || v instanceof Int32Array) return Array.from(v);
	if (v instanceof FlxPoint) return { x: v.x, y: v.y };
	if (Object.getPrototypeOf(v) === Object.prototype) {
		const o = {};
		for (const k in v) { const c = toLua(v[k], depth + 1); if (c !== null || isPrimitive(v[k])) o[k] = c; }
		return o;
	}
	return null;
}
// Lua tables come as objects with numeric keys in some cases; normalize
function fromLua(v) {
	if (v == null || typeof v !== 'object') return v;
	if (Array.isArray(v)) return v.map(fromLua);
	const keys = Object.keys(v);
	if (keys.length && keys.every((k) => /^\d+$/.test(k))) {
		const arr = [];
		for (const k of keys) arr[+k - 1] = fromLua(v[k]);
		return arr;
	}
	const o = {};
	for (const k of keys) o[k] = fromLua(v[k]);
	return o;
}

export class LuaUtils {
	constructor(game) { this.game = game; }
	targetInstance() {
		const g = this.game;
		if (g.isDead && g.subState) return g.subState;
		return g;
	}
	getVarInArray(inst, variable) {
		const g = this.game;
		const parts = variable.split('[');
		if (parts.length > 1) {
			let t = g.variables.has(parts[0]) ? g.variables.get(parts[0]) : this._get(inst, parts[0]);
			for (let i = 1; i < parts.length; i++) {
				const k = parts[i].substring(0, parts[i].length - 1);
				if (t == null) return null;
				t = t[/^-?\d+$/.test(k) ? +k : k];
			}
			return t;
		}
		if (g.variables.has(variable)) { const r = g.variables.get(variable); if (r != null) return r; }
		return this._get(inst, variable);
	}
	_get(inst, k) {
		if (inst == null) return null;
		if (inst instanceof Map) return inst.get(k);
		let v = inst[k];
		if (v === undefined && this.game.isDead && inst === this.game.subState) v = this.game[k];
		if (typeof v === 'function' && k !== 'length') return null;
		return v;
	}
	setVarInArray(inst, variable, value) {
		const g = this.game;
		const parts = variable.split('[');
		if (parts.length > 1) {
			let t = g.variables.has(parts[0]) ? g.variables.get(parts[0]) : inst[parts[0]];
			for (let i = 1; i < parts.length; i++) {
				const k = parts[i].substring(0, parts[i].length - 1);
				const key = /^-?\d+$/.test(k) ? +k : k;
				if (i >= parts.length - 1) t[key] = value;
				else t = t[key];
			}
			return value;
		}
		if (g.variables.has(variable)) { g.variables.set(variable, value); return value; }
		if (inst === g.subState && g.isDead && !(variable in inst) && variable in g) { g[variable] = value; return value; }
		inst[variable] = value;
		return value;
	}
	getObjectDirectly(name) {
		const g = this.game;
		switch (name) {
			case 'this': case 'instance': case 'game': return g;
		}
		let o = g.getLuaObject(name);
		if (o == null) o = this.getVarInArray(this.targetInstance(), name);
		return o;
	}
	getPropertyLoop(split, getProperty = true) {
		let obj = this.getObjectDirectly(split[0]);
		const end = getProperty ? split.length - 1 : split.length;
		for (let i = 1; i < end; i++) obj = this.getVarInArray(obj, split[i]);
		return obj;
	}
	getProperty(variable) {
		const split = variable.split('.');
		if (split.length > 1) return this.getVarInArray(this.getPropertyLoop(split), split[split.length - 1]);
		return this.getVarInArray(this.targetInstance(), variable);
	}
	setProperty(variable, value) {
		const split = variable.split('.');
		if (split.length > 1) {
			const o = this.getPropertyLoop(split);
			if (o == null) throw new Error('setProperty: invalid path ' + variable);
			this.setVarInArray(o, split[split.length - 1], value);
		} else this.setVarInArray(this.targetInstance(), variable, value);
		return value;
	}
	cameraFromString(cam) {
		const g = this.game;
		switch (String(cam).toLowerCase()) {
			case 'camgame': case 'game': return g.camGame;
			case 'camhud': case 'hud': return g.camHUD;
			case 'camother': case 'other': return g.camOther;
			case 'camfx': case 'fx': return g.camFX;
			case 'camvideo': case 'video': return g.camVideo;
		}
		let c = g.variables.get(cam);
		if (!(c instanceof FlxCamera)) c = g[cam];
		if (!(c instanceof FlxCamera)) c = g.camGame;
		return c;
	}
	lowestCharacterGroup() {
		const g = this.game;
		const groups = [g.gfGroup, g.dadGroup, g.boyfriendGroup];
		let best = g.members.length, grp = null;
		for (const gr of groups) { const i = g.members.indexOf(gr); if (i >= 0 && i < best) { best = i; grp = gr; } }
		return grp;
	}
	resolveClass(name) {
		const short = String(name).split('.').pop();
		return registry.classMap[name] || registry.classMap[short] || null;
	}
	parseArg(a) {
		if (typeof a === 'string' && a.startsWith(INSTANCE_STR)) {
			let s = a.substring(INSTANCE_STR.length);
			let cls = null;
			const ix = s.indexOf('::');
			if (ix >= 0) { cls = s.substring(ix + 2); s = s.substring(0, ix); }
			if (cls) {
				const c = this.resolveClass(cls);
				const split = s.split('.');
				let o = c;
				for (const p of split) o = o ? o[p] : null;
				return o;
			}
			return this.getProperty(s) ?? this.getObjectDirectly(s);
		}
		if (Array.isArray(a)) return a.map((x) => this.parseArg(x));
		return a;
	}
}

// ---------------------------------------------------------------- the script
export class LuaScript {
	constructor(game, path) {
		this.game = game;
		this.scriptName = path;
		this.closed = false;
		this.u = new LuaUtils(game);
		this.hx = null;
	}
	async init(code) {
		await preloadAssetsFromCode(code);
		this.initSync(code);
	}
	initSync(code) {
		const L = (this.lua = new window.wasmoon.LuaEngine(luaModule, { injectObjects: false, enableProxy: false, traceAllocations: false, openStandardLibs: true }));
		L.doStringSync(PRELUDE);
		this.callFn = L.global.get('__psych_call');
		this.setGlobals();
		this.registerFunctions();
		this.game._lua = this.game._lua || this.u;
		try {
			L.doStringSync(code);
		} catch (e) {
			this.error('load', e);
		}
		this.call('onCreate', []);
	}
	error(where, e) {
		const msg = `[${this.scriptName}] ${where}: ${e && e.message ? e.message : e}`;
		console.warn(msg);
		if (window.__luaDebug) window.__luaDebug(msg);
	}
	set(name, v) {
		if (this.closed || !this.lua) return;
		try { this.lua.global.set(name, toLua(v)); } catch (e) {}
	}
	call(name, args = []) {
		if (this.closed || !this.callFn) return null;
		try {
			const a = args.map((x) => toLua(x));
			const r = this.callFn(name, ...a);
			return r === undefined ? null : r;
		} catch (e) {
			this.error(name, e);
			return null;
		}
	}
	stop() {
		this.closed = true;
		try { this.lua && this.lua.global.close(); } catch (e) {}
		this.lua = null;
		this.callFn = null;
	}

	setGlobals() {
		const g = this.game, s = g.SONG, P = ClientPrefs.data;
		const set = (k, v) => this.lua.global.set(k, toLua(v));
		set('Function_StopLua', FUNC.StopLua);
		set('Function_StopHScript', FUNC.StopHScript);
		set('Function_StopAll', FUNC.StopAll);
		set('Function_Stop', FUNC.Stop);
		set('Function_Continue', FUNC.Continue);
		set('luaDebugMode', false);
		set('luaDeprecatedWarnings', true);
		set('version', '1.0');
		set('modVersion', '1.0');
		set('inChartEditor', false);
		set('curBpm', g.constructor.SONG ? s.bpm : 100);
		set('bpm', s.bpm);
		set('scrollSpeed', s.speed);
		set('crochet', (60 / s.bpm) * 1000);
		set('stepCrochet', (60 / s.bpm) * 250);
		set('songLength', g.songLength || 0);
		set('songName', s.song);
		set('songPath', Paths.formatSong(s.song));
		set('loadedSongName', s.song);
		set('loadedSongPath', Paths.formatSong(s.song));
		set('chartPath', g.opts.chart);
		set('startedCountdown', g.startedCountdown);
		set('curStage', s.stage);
		set('isStoryMode', false);
		set('difficulty', 0);
		set('difficultyName', 'Normal');
		set('difficultyPath', 'normal');
		set('difficultyNameTranslation', 'Normal');
		set('weekRaw', 0);
		set('week', '');
		set('seenCutscene', true);
		set('hasVocals', s.needsVoices !== false);
		set('cameraX', 0);
		set('cameraY', 0);
		set('screenWidth', FlxG.width);
		set('screenHeight', FlxG.height);
		set('curSection', g.curSection);
		set('curBeat', g.curBeat);
		set('curStep', g.curStep);
		set('checkpointTime', g.constructor.checkpointTime || 0);
		set('curDecBeat', g.curDecBeat);
		set('curDecStep', g.curDecStep);
		set('score', g.songScore);
		set('misses', g.songMisses);
		set('hits', g.songHits);
		set('combo', g.combo);
		set('deaths', g.constructor.deathCounter);
		set('rating', 0);
		set('ratingName', '');
		set('ratingFC', '');
		set('totalPlayed', 0);
		set('totalNotesHit', 0);
		set('inGameOver', g.isDead);
		const sec = s.notes[0] || {};
		set('mustHitSection', !!sec.mustHitSection);
		set('altAnim', !!sec.altAnim);
		set('gfSection', !!sec.gfSection);
		set('healthGainMult', g.healthGain);
		set('healthLossMult', g.healthLoss);
		set('playbackRate', g.playbackRate);
		set('guitarHeroSustains', P.guitarHeroSustains);
		set('instakillOnMiss', false);
		set('botPlay', g.cpuControlled);
		set('practice', false);
		for (let i = 0; i < 4; i++) {
			set('defaultPlayerStrumX' + i, 0); set('defaultPlayerStrumY' + i, 0);
			set('defaultOpponentStrumX' + i, 0); set('defaultOpponentStrumY' + i, 0);
		}
		set('defaultBoyfriendX', g.BF_X); set('defaultBoyfriendY', g.BF_Y);
		set('defaultOpponentX', g.DAD_X); set('defaultOpponentY', g.DAD_Y);
		set('defaultGirlfriendX', g.GF_X); set('defaultGirlfriendY', g.GF_Y);
		set('boyfriendName', g.boyfriend ? g.boyfriend.curCharacter : s.player1);
		set('dadName', g.dad ? g.dad.curCharacter : s.player2);
		set('gfName', g.gf ? g.gf.curCharacter : s.gfVersion);
		set('downscroll', P.downScroll);
		set('middlescroll', P.middleScroll);
		set('framerate', 60);
		set('ghostTapping', P.ghostTapping);
		set('hideHud', P.hideHud);
		set('timeBarType', P.timeBarType);
		set('scoreZoom', P.scoreZoom);
		set('cameraZoomOnBeat', P.camZooms);
		set('flashingLights', P.flashing);
		set('noteOffset', P.noteOffset);
		set('healthBarAlpha', P.healthBarAlpha);
		set('noResetButton', P.noReset);
		set('lowQuality', P.lowQuality);
		set('shadersEnabled', P.shaders);
		set('scriptName', this.scriptName);
		set('currentModDirectory', 'Sonic');
		set('noteSkin', P.noteSkin);
		set('noteSkinPostfix', '');
		set('splashSkin', P.splashSkin);
		set('splashSkinPostfix', '');
		set('splashAlpha', P.splashAlpha);
		set('buildTarget', 'windows');
		set('isPixelStage', g.isPixelStage);
		set('subtitles', P.subtitles);
	}

	registerFunctions() {
		const L = this.lua, g = this.game, u = this.u, self = this;
		const reg = (name, fn) => L.global.set(name, (...a) => {
			try {
				const r = toLua(fn(...a.map(fromLua)));
				return r === null ? undefined : r;
			} catch (e) {
				self.error(name, e);
				return undefined;
			}
		});
		const obj = (tag) => {
			if (tag == null) return null;
			const split = String(tag).split('.');
			let o = u.getObjectDirectly(split[0]);
			if (split.length > 1) o = u.getVarInArray(u.getPropertyLoop(split), split[split.length - 1]);
			return o;
		};
		const ease = (e) => easeByName(e);
		const cancelTween = (tag) => { const t = g.modchartTweens.get(tag); if (t) { t.cancel(); t.destroy && t.destroy(); g.modchartTweens.delete(tag); } };
		const cancelTimer = (tag) => { const t = g.modchartTimers.get(tag); if (t) { t.cancel(); g.modchartTimers.delete(tag); } };
		const tweenPrepare = (tag, vars) => {
			if (tag != null) cancelTween(tag);
			const split = String(vars).split('.');
			let o = u.getObjectDirectly(split[0]);
			if (split.length > 1) o = u.getVarInArray(u.getPropertyLoop(split), split[split.length - 1]);
			if (o == null) { const c = u.cameraFromString(vars); if (c && String(vars).toLowerCase().match(/^(cam)?(game|hud|other)$/)) o = c; }
			return o;
		};
		const oldTween = (tag, vars, values, dur, easeName, fname) => {
			const target = tweenPrepare(tag, vars);
			if (target == null) { self.error(fname, `Couldnt find object: ${vars}`); return; }
			const t = FlxTween.tween(target, values, dur, {
				ease: ease(easeName),
				onComplete: () => { g.modchartTweens.delete(tag); g.callOnLuas('onTweenCompleted', [tag, vars]); },
			});
			if (tag != null) g.modchartTweens.set(tag, t);
		};
		const noteTween = (tag, note, field, value, dur, easeName) => {
			cancelTween(tag);
			if (note < 0) note = 0;
			const n = g.strumLineNotes.members[note % g.strumLineNotes.length];
			if (!n) return;
			const t = FlxTween.tween(n, { [field]: value }, dur, {
				ease: ease(easeName),
				onComplete: () => { g.callOnLuas('onTweenCompleted', [tag]); g.modchartTweens.delete(tag); },
			});
			if (tag != null) g.modchartTweens.set(tag, t);
		};
		const destroyObject = (tag) => {
			const o = g.variables.get(tag);
			if (o && o.destroy) {
				removeFromAll(o);
				o.destroy();
			}
			g.variables.delete(tag);
		};
		const removeFromAll = (o) => {
			g.remove(o, true);
			if (g.subState) g.subState.remove(o, true);
			for (const m of g.members) if (m instanceof FlxGroup && m.members.includes(o)) m.remove(o);
		};

		// ---------------- sprites
		reg('makeLuaSprite', (tag, image, x = 0, y = 0) => {
			tag = String(tag).replace(/\./g, '');
			destroyObject(tag);
			const s = new ModchartSprite(x ?? 0, y ?? 0);
			if (typeof image === 'string' && image.length) loadImageInto(s, image);
			s.antialiasing = ClientPrefs.data.antialiasing;
			g.variables.set(tag, s);
			s.active = true;
		});
		reg('makeAnimatedLuaSprite', (tag, image, x = 0, y = 0, spriteType = 'auto') => {
			tag = String(tag).replace(/\./g, '');
			destroyObject(tag);
			const s = new ModchartSprite(x ?? 0, y ?? 0);
			if (image) loadAtlasInto(s, image);
			s.antialiasing = ClientPrefs.data.antialiasing;
			g.variables.set(tag, s);
		});
		reg('makeLuaBackdrop', (tag, image, axes = 'XY', spacingX = 0, spacingY = 0) => {
			tag = String(tag).replace(/\./g, '');
			destroyObject(tag);
			const s = new FlxBackdrop(null, axes, spacingX, spacingY);
			if (image) loadImageInto(s, image);
			s.antialiasing = ClientPrefs.data.antialiasing;
			g.variables.set(tag, s);
		});
		reg('makeGraphic', (o, w = 256, h = 256, color = 'FFFFFF') => {
			const s = obj(o);
			if (s && s.makeGraphic) { s._pendingImage = null; s.makeGraphic(w, h, colorFromString(color)); }
		});
		reg('loadGraphic', (v, image, gridX = 0, gridY = 0) => {
			const s = obj(v);
			if (!s || !image) return;
			loadImageInto(s, image, gridX > 0 || gridY > 0, gridX, gridY);
		});
		reg('loadFrames', (v, image) => { const s = obj(v); if (s) loadAtlasInto(s, image); });
		reg('addAnimationByPrefix', (o, name, prefix, fps = 24, loop = true) => {
			const s = obj(o);
			if (!s) return false;
			whenReady(s, () => {
				s.animation.addByPrefix(name, prefix, fps ?? 24, loop ?? true);
				if (!s.animation.curAnim) s.playAnim ? s.playAnim(name, true) : s.animation.play(name, true);
			});
			return true;
		});
		reg('addAnimation', (o, name, frames, fps = 24, loop = true) => {
			const s = obj(o);
			if (!s) return false;
			whenReady(s, () => {
				s.animation.add(name, Array.isArray(frames) ? frames : [frames], fps ?? 24, loop ?? true);
				if (!s.animation.curAnim) s.animation.play(name, true);
			});
			return true;
		});
		reg('addAnimationByIndices', (o, name, prefix, indices, fps = 24, loop = false) => {
			const s = obj(o);
			if (!s) return false;
			if (typeof indices === 'string') indices = indices.trim().split(',').map((x) => parseInt(x.trim()));
			else if (typeof indices === 'number') indices = [indices];
			whenReady(s, () => {
				s.animation.addByIndices(name, prefix, indices || [], '', fps ?? 24, loop ?? false);
				if (!s.animation.curAnim) s.animation.play(name, true);
			});
			return true;
		});
		reg('addAnimationByIndicesLoop', (o, name, prefix, indices, fps = 24) => {
			const s = obj(o);
			if (!s) return false;
			if (typeof indices === 'string') indices = indices.trim().split(',').map((x) => parseInt(x.trim()));
			whenReady(s, () => { s.animation.addByIndices(name, prefix, indices, '', fps, true); if (!s.animation.curAnim) s.animation.play(name, true); });
			return true;
		});
		reg('addOffset', (o, anim, x, y) => {
			const s = obj(o);
			if (s && s.animOffsets) { s.animOffsets[anim] = [x, y]; return true; }
			return false;
		});
		reg('playAnim', (o, name, forced = false, reverse = false, startFrame = 0) => {
			const s = obj(o);
			if (!s) return false;
			whenReady(s, () => {
				if (s.playAnim) s.playAnim(name, !!forced, !!reverse, startFrame || 0);
				else s.animation.play(name, !!forced, !!reverse, startFrame || 0);
			});
			return true;
		});
		L.global.set('objectPlayAnimation', L.global.get('playAnim'));
		reg('setScrollFactor', (o, x, y) => { const s = obj(o); if (s && s.scrollFactor) s.scrollFactor.set(x ?? 0, y ?? 0); });
		reg('scaleObject', (o, x, y, updateHitbox = true) => {
			const s = obj(o);
			if (!s || !s.scale) return;
			s.scale.set(x, y ?? x);
			if (updateHitbox !== false) { s._wantHitbox = true; if (s.updateHitbox) s.updateHitbox(); }
		});
		reg('setGraphicSize', (o, x, y = 0, updateHitbox = true) => {
			const s = obj(o);
			if (!s) return;
			whenReady(s, () => { s.setGraphicSize(x, y ?? 0); if (updateHitbox !== false) s.updateHitbox(); });
		});
		reg('updateHitbox', (o) => { const s = obj(o); if (s && s.updateHitbox) { s._wantHitbox = true; s.updateHitbox(); } });
		reg('updateHitboxFromGroup', (gr, i) => { const grp = obj(gr); const m = grp && (grp.members || grp)[i]; if (m) m.updateHitbox(); });
		reg('screenCenter', (o, pos = 'xy') => {
			const s = obj(o);
			if (!s) return;
			const p = String(pos || 'xy').toLowerCase();
			whenReady(s, () => s.screenCenter(p === 'x' ? 1 : p === 'y' ? 2 : 3));
		});
		reg('addLuaSprite', (tag, front = false) => {
			const s = g.variables.get(tag);
			if (!s) return false;
			const inst = u.targetInstance();
			removeFromAll(s);
			if (front) inst.add(s);
			else if (!g.isDead || !g.subState) inst.insert(inst.members.indexOf(u.lowestCharacterGroup()), s);
			else {
				const sub = g.subState;
				const bi = sub.boyfriend ? sub.members.indexOf(sub.boyfriend) : -1;
				if (bi >= 0) sub.insert(bi, s); else sub.add(s);
			}
			return true;
		});
		L.global.set('addLuaBackdrop', L.global.get('addLuaSprite'));
		reg('removeLuaSprite', (tag, destroy = true, group) => {
			const s = g.variables.get(tag);
			if (!s) return;
			removeFromAll(s);
			if (destroy !== false) { s.destroy(); g.variables.delete(tag); }
		});
		L.global.set('removeLuaBackdrop', L.global.get('removeLuaSprite'));
		reg('luaSpriteExists', (tag) => g.variables.get(tag) instanceof FlxSprite);
		reg('luaTextExists', (tag) => g.variables.get(tag) instanceof FlxText);
		reg('luaSoundExists', (tag) => g.modchartSounds.has(tag));
		reg('setObjectCamera', (o, cam = 'game') => {
			const s = obj(o);
			if (!s) return false;
			s.cameras = [u.cameraFromString(cam ?? 'game')];
			return true;
		});
		reg('setBlendMode', (o, blend = '') => {
			const s = obj(o);
			if (!s) return false;
			s.blend = String(blend || 'normal').toLowerCase().trim();
			return true;
		});
		reg('getObjectOrder', (o, group) => {
			const s = obj(o);
			const grp = group ? obj(group) : u.targetInstance();
			return s && grp && grp.members ? grp.members.indexOf(s) : -1;
		});
		reg('setObjectOrder', (o, pos, group) => {
			const s = obj(o);
			const grp = group ? obj(group) : u.targetInstance();
			if (!s || !grp) return;
			grp.remove(s, true);
			grp.insert(pos, s);
		});
		reg('getMidpointX', (o) => { const s = obj(o); return s ? s.getMidpoint().x : 0; });
		reg('getMidpointY', (o) => { const s = obj(o); return s ? s.getMidpoint().y : 0; });
		reg('getGraphicMidpointX', (o) => { const s = obj(o); return s ? s.getGraphicMidpoint().x : 0; });
		reg('getGraphicMidpointY', (o) => { const s = obj(o); return s ? s.getGraphicMidpoint().y : 0; });
		reg('getScreenPositionX', (o, cam) => { const s = obj(o); return s ? s.getScreenPosition(null, cam ? u.cameraFromString(cam) : null).x : 0; });
		reg('getScreenPositionY', (o, cam) => { const s = obj(o); return s ? s.getScreenPosition(null, cam ? u.cameraFromString(cam) : null).y : 0; });
		reg('getPixelColor', () => 0);
		reg('objectsOverlap', () => false);

		// ---------------- properties
		reg('getProperty', (v) => u.getProperty(String(v)));
		reg('setProperty', (v, value, allowMaps, allowInstances) => {
			if (allowInstances || (typeof value === 'string' && value.startsWith(INSTANCE_STR))) value = u.parseArg(value);
			u.setProperty(String(v), value);
			return true;
		});
		reg('getPropertyFromGroup', (o, index, variable) => {
			const split = String(o).split('.');
			let real = split.length > 1 ? u.getVarInArray(u.getPropertyLoop(split), split[split.length - 1]) : u.getObjectDirectly(o);
			if (real == null) return null;
			const arr = real.members || real;
			const m = arr[index];
			if (m == null) return null;
			if (typeof variable === 'number') return m[variable];
			return groupStuff(m, String(variable));
		});
		reg('setPropertyFromGroup', (o, index, variable, value) => {
			const split = String(o).split('.');
			let real = split.length > 1 ? u.getVarInArray(u.getPropertyLoop(split), split[split.length - 1]) : u.getObjectDirectly(o);
			if (real == null) return;
			const arr = real.members || real;
			const m = arr[index];
			if (m == null) return;
			if (typeof variable === 'number') { m[variable] = value; return; }
			setGroupStuff(m, String(variable), value);
		});
		reg('removeFromGroup', (o, index, destroy = true) => {
			const real = u.getObjectDirectly(o);
			if (!real) return;
			const arr = real.members || real;
			const m = arr[index];
			if (!m) return;
			if (real.remove) real.remove(m, true); else arr.splice(index, 1);
			if (destroy && m.destroy) m.destroy();
		});
		reg('getPropertyFromClass', (cls, variable) => {
			const c = u.resolveClass(cls);
			if (!c) return null;
			return getPath(c, String(variable));
		});
		reg('setPropertyFromClass', (cls, variable, value) => {
			const c = u.resolveClass(cls);
			if (!c) return null;
			setPath(c, String(variable), value);
			return value;
		});
		reg('callMethod', (fn, args = []) => {
			const split = String(fn).split('.');
			let parent = g, name = fn;
			if (split.length > 1) {
				parent = u.getObjectDirectly(split[0]);
				for (let i = 1; i < split.length - 1; i++) parent = u.getVarInArray(parent, split[i]);
				name = split[split.length - 1];
			}
			const f = parent && parent[name];
			if (typeof f !== 'function') return null;
			return f.apply(parent, argList(args).map((a) => u.parseArg(a)));
		});
		reg('callMethodFromClass', (cls, fn, args = []) => {
			let parent = u.resolveClass(cls);
			const split = String(fn).split('.');
			for (let i = 0; i < split.length - 1; i++) parent = parent ? parent[split[i]] : null;
			const name = split[split.length - 1];
			const f = parent && parent[name];
			if (typeof f !== 'function') return null;
			return f.apply(parent, argList(args).map((a) => u.parseArg(a)));
		});
		reg('createInstance', (varName, cls, args = []) => {
			const C = u.resolveClass(cls);
			if (!C) return false;
			const o = new C(...argList(args).map((a) => u.parseArg(a)));
			g.variables.set(varName, o);
			return true;
		});
		reg('addInstance', (varName, front = false) => {
			const o = g.variables.get(varName);
			if (!o) return;
			if (front) u.targetInstance().add(o);
			else u.targetInstance().insert(u.targetInstance().members.indexOf(u.lowestCharacterGroup()), o);
		});
		reg('instanceArg', (name, cls) => INSTANCE_STR + name + (cls ? '::' + cls : ''));
		reg('setVar', (n, v) => { g.variables.set(n, v); return v; });
		reg('getVar', (n) => g.variables.get(n));
		reg('removeVar', (n) => g.variables.delete(n));

		// ---------------- tweens & timers
		reg('doTweenX', (tag, vars, value, dur, e) => oldTween(tag, vars, { x: value }, dur, e, 'doTweenX'));
		reg('doTweenY', (tag, vars, value, dur, e) => oldTween(tag, vars, { y: value }, dur, e, 'doTweenY'));
		reg('doTweenAngle', (tag, vars, value, dur, e) => oldTween(tag, vars, { angle: value }, dur, e, 'doTweenAngle'));
		reg('doTweenAlpha', (tag, vars, value, dur, e) => oldTween(tag, vars, { alpha: value }, dur, e, 'doTweenAlpha'));
		reg('doTweenZoom', (tag, vars, value, dur, e) => oldTween(tag, vars, { zoom: value }, dur, e, 'doTweenZoom'));
		reg('doTweenColor', (tag, vars, color, dur, e) => {
			const target = tweenPrepare(tag, vars);
			if (!target) return;
			const cur = (target.color & 0xffffff) | (Math.round((target.alpha ?? 1) * 255) << 24);
			const to = colorFromString(color);
			const t = FlxTween.color(target, dur, cur, to, {
				ease: ease(e),
				onComplete: () => { g.modchartTweens.delete(tag); g.callOnLuas('onTweenCompleted', [tag, vars]); },
			});
			if (tag != null) g.modchartTweens.set(tag, t);
		});
		reg('startTween', (tag, vars, values, dur, options = {}) => {
			const target = tweenPrepare(tag, vars);
			if (!target) { self.error('startTween', 'Couldnt find object: ' + vars); return; }
			options = options || {};
			const opts = { ease: ease(options.ease || 'linear'), type: (options.type || 'oneshot').toString().toUpperCase(), startDelay: options.startDelay || 0, loopDelay: options.loopDelay || 0 };
			opts.onUpdate = options.onUpdate ? () => g.callOnLuas(options.onUpdate, [tag, vars]) : null;
			opts.onStart = options.onStart ? () => g.callOnLuas(options.onStart, [tag, vars]) : null;
			opts.onComplete = () => {
				if (options.onComplete) g.callOnLuas(options.onComplete, [tag, vars]);
				if (opts.type === 'ONESHOT' || opts.type === 'BACKWARD') g.modchartTweens.delete(tag);
			};
			const t = FlxTween.tween(target, values || {}, dur, opts);
			if (tag != null) g.modchartTweens.set(tag, t);
		});
		reg('noteTweenX', (tag, n, v, d, e) => noteTween(tag, n, 'x', v, d, e));
		reg('noteTweenY', (tag, n, v, d, e) => noteTween(tag, n, 'y', v, d, e));
		reg('noteTweenAngle', (tag, n, v, d, e) => noteTween(tag, n, 'angle', v, d, e));
		reg('noteTweenAlpha', (tag, n, v, d, e) => noteTween(tag, n, 'alpha', v, d, e));
		reg('noteTweenDirection', (tag, n, v, d, e) => noteTween(tag, n, 'direction', v, d, e));
		reg('cancelTween', (tag) => cancelTween(tag));
		reg('runTimer', (tag, time = 1, loops = 1) => {
			cancelTimer(tag);
			const t = new FlxTimer().start(time ?? 1, (tmr) => {
				if (tmr.finished) g.modchartTimers.delete(tag);
				g.callOnLuas('onTimerCompleted', [tag, tmr.loops, tmr.loopsLeft]);
			}, loops ?? 1);
			g.modchartTimers.set(tag, t);
		});
		reg('cancelTimer', (tag) => cancelTimer(tag));

		// ---------------- camera
		reg('cameraSetTarget', (target) => {
			const isDad = String(target).toLowerCase() === 'dad';
			g.moveCamera(isDad);
			return isDad;
		});
		reg('cameraShake', (cam, intensity, dur) => u.cameraFromString(cam).shake(intensity, dur));
		reg('cameraFlash', (cam, color, dur, forced) => u.cameraFromString(cam).flash(colorFromString(color), dur, null, !!forced));
		reg('cameraFade', (cam, color, dur, forced, fadeOut) => u.cameraFromString(cam).fade(colorFromString(color), dur, !!fadeOut, null, !!forced));
		reg('setCameraScroll', (x, y) => g.camGame.scroll.set(x - FlxG.width / 2, y - FlxG.height / 2));
		reg('setCameraFollowPoint', (x, y) => g.camFollow.setPosition(x, y));
		reg('addCameraScroll', (x = 0, y = 0) => g.camGame.scroll.add(x, y));
		reg('addCameraFollowPoint', (x = 0, y = 0) => { g.camFollow.x += x; g.camFollow.y += y; });
		reg('getCameraScrollX', () => g.camGame.scroll.x + FlxG.width / 2);
		reg('getCameraScrollY', () => g.camGame.scroll.y + FlxG.height / 2);
		reg('getCameraFollowX', () => g.camFollow.x);
		reg('getCameraFollowY', () => g.camFollow.y);

		// ---------------- characters
		const charOf = (c) => {
			switch (String(c).toLowerCase()) {
				case 'dad': case 'opponent': return g.dad;
				case 'gf': case 'girlfriend': return g.gf;
				default: return g.boyfriend;
			}
		};
		reg('getCharacterX', (c) => { const ch = charOf(c); return ch ? ch.x : 0; });
		reg('getCharacterY', (c) => { const ch = charOf(c); return ch ? ch.y : 0; });
		reg('setCharacterX', (c, v) => { const ch = charOf(c); if (ch) ch.x = v; });
		reg('setCharacterY', (c, v) => { const ch = charOf(c); if (ch) ch.y = v; });
		reg('characterDance', (c, force) => { const ch = charOf(c); if (ch) ch.dance(force); });
		reg('addCharacterToList', (name, type) => {
			const t = String(type).toLowerCase();
			g.addCharacterToList(name, t === 'dad' ? 1 : t === 'gf' ? 2 : 0);
		});

		// ---------------- health / score
		reg('getHealth', () => g.health);
		reg('setHealth', (v = 0) => (g.health = v));
		reg('addHealth', (v = 0) => (g.health += v));
		reg('setScore', (v = 0) => { g.songScore = v; g.recalculateRating(); });
		reg('addScore', (v = 0) => { g.songScore += v; g.recalculateRating(); });
		reg('getScore', () => g.songScore);
		reg('setMisses', (v = 0) => { g.songMisses = v; g.recalculateRating(); });
		reg('addMisses', (v = 0) => { g.songMisses += v; g.recalculateRating(); });
		reg('getMisses', () => g.songMisses);
		reg('setHits', (v = 0) => { g.songHits = v; g.recalculateRating(); });
		reg('addHits', (v = 0) => { g.songHits += v; g.recalculateRating(); });
		reg('getHits', () => g.songHits);
		reg('setRatingPercent', (v) => (g.ratingPercent = v));
		reg('setRatingName', (v) => (g.ratingName = v));
		reg('setRatingFC', (v) => (g.ratingFC = v));
		reg('setHealthBarColors', (l, r) => g.healthBar.setColors(l ? colorFromString(l) : null, r ? colorFromString(r) : null));
		reg('setTimeBarColors', (l, r) => g.timeBar.setColors(l ? colorFromString(l) : null, r ? colorFromString(r) : null));

		// ---------------- song control
		reg('triggerEvent', (name, v1 = '', v2 = '') => { g.triggerEvent(name, v1 ?? '', v2 ?? '', null); return true; });
		reg('startCountdown', () => { g.startCountdown(); return true; });
		reg('endSong', () => { g.killNotes && g.killNotes(); g.endSong(); return true; });
		reg('restartSong', () => { g.restartSong(); return true; });
		reg('exitSong', () => { g.constructor.checkpointTime = 0; g.exitToMenu(); return true; });
		reg('getSongPosition', () => g.constructor && window.__Conductor ? window.__Conductor.songPosition : 0);
		reg('startDialogue', () => { g.startCountdown(); });
		reg('startVideo', (name) => { g.startCountdown(); return true; });

		// ---------------- input
		const keyFn = (type) => (name) => {
			const n = String(name).toLowerCase();
			if (n === 'space') return FlxG.keys[type].SPACE;
			const map = { left: 'note_left', down: 'note_down', up: 'note_up', right: 'note_right' };
			return controls[type](map[n] || n);
		};
		reg('keyJustPressed', keyFn('justPressed'));
		reg('keyPressed', keyFn('pressed'));
		reg('keyReleased', keyFn('justReleased'));
		reg('keyboardJustPressed', (k) => FlxG.keys.justPressed[String(k).toUpperCase()]);
		reg('keyboardPressed', (k) => FlxG.keys.pressed[String(k).toUpperCase()]);
		reg('keyboardReleased', (k) => FlxG.keys.justReleased[String(k).toUpperCase()]);
		reg('anyGamepadJustPressed', () => false);
		reg('anyGamepadPressed', () => false);
		reg('gamepadJustPressed', () => false);
		reg('gamepadPressed', () => false);
		reg('mouseClicked', () => false);
		reg('mousePressed', () => false);
		reg('mouseReleased', () => false);
		reg('getMouseX', () => FlxG.mouse.x);
		reg('getMouseY', () => FlxG.mouse.y);

		// ---------------- sound
		reg('playMusic', (sound, volume = 1, loop = false) => { FlxG.sound.playMusic(Paths.P.music(sound), volume ?? 1, !!loop); });
		reg('playSound', (sound, volume = 1, tag, loop = false) => {
			if (tag != null && String(tag).length) {
				tag = String(tag).replace(/\./g, '');
				const old = g.modchartSounds.get(tag);
				if (old) old.stop();
				const s = FlxG.sound.play(Paths.P.sound(sound), volume ?? 1, !!loop, null, true, () => {
					if (!loop) g.modchartSounds.delete(tag);
					g.callOnLuas('onSoundFinished', [tag]);
				});
				g.modchartSounds.set(tag, s);
				return tag;
			}
			FlxG.sound.play(Paths.P.sound(sound), volume ?? 1, !!loop);
			return null;
		});
		const snd = (tag) => (tag == null || tag === '' ? FlxG.sound.music : g.modchartSounds.get(tag));
		reg('stopSound', (tag) => { const s = snd(tag); if (s) { s.stop(); if (tag) { s.destroy(); g.modchartSounds.delete(tag); } } });
		reg('pauseSound', (tag) => { const s = snd(tag); if (s) s.pause(); });
		reg('resumeSound', (tag) => { const s = snd(tag); if (s) s.resume ? s.resume() : s.play(); });
		reg('soundFadeIn', (tag, dur, from = 0, to = 1) => { const s = snd(tag); if (s) s.fadeIn(dur, from, to); });
		reg('soundFadeOut', (tag, dur, to = 0) => { const s = snd(tag); if (s) s.fadeOut(dur, to); });
		reg('soundFadeCancel', (tag) => { const s = snd(tag); if (s && s.fadeTween) s.fadeTween.cancel(); });
		reg('getSoundVolume', (tag) => { const s = snd(tag); return s ? s.volume : 0; });
		reg('setSoundVolume', (tag, v) => { const s = snd(tag); if (s) s.volume = v; });
		reg('getSoundTime', (tag) => { const s = snd(tag); return s ? s.time : 0; });
		reg('setSoundTime', (tag, v) => { const s = snd(tag); if (s) s.time = v; });
		reg('getSoundPitch', (tag) => { const s = snd(tag); return s ? s.pitch : 1; });
		reg('setSoundPitch', (tag, v) => { const s = snd(tag); if (s) s.pitch = v; });
		reg('precacheSound', (n) => { loadAudio(Paths.P.sound(n)); });
		reg('precacheMusic', (n) => { loadAudio(Paths.P.music(n)); });
		reg('precacheImage', (n) => { preloadImageKey(n); });

		// ---------------- text
		reg('makeLuaText', (tag, text = '', width = 0, x = 0, y = 0) => {
			tag = String(tag).replace(/\./g, '');
			destroyObject(tag);
			const t = new FlxText(x ?? 0, y ?? 0, width ?? 0, text == null ? '' : String(text), 16);
			t.setFormat('vcr.ttf', 16, 0xffffffff, 'center', 'outline', 0xff000000);
			t.cameras = [g.camHUD];
			t.scrollFactor.set();
			t.borderSize = 2;
			g.variables.set(tag, t);
		});
		const txt = (tag) => { const o = obj(tag); return o instanceof FlxText ? o : null; };
		reg('setTextString', (tag, text) => { const t = txt(tag); if (t) t.text = text == null ? '' : String(text); });
		reg('setTextSize', (tag, size) => { const t = txt(tag); if (t) t.size = size; });
		reg('setTextWidth', (tag, w) => { const t = txt(tag); if (t) t.fieldWidth = w; });
		reg('setTextHeight', (tag, h) => {});
		reg('setTextAutoSize', (tag, v) => { const t = txt(tag); if (t) t.autoSize = !!v; });
		reg('setTextBorder', (tag, size, color, style = 'outline') => {
			const t = txt(tag);
			if (!t) return;
			if (size > 0) { t.borderStyle = String(style || 'outline').toLowerCase(); t.borderSize = size; }
			else t.borderStyle = 'none';
			if (color != null) t.borderColor = colorFromString(color);
		});
		reg('setTextColor', (tag, c) => { const t = txt(tag); if (t) t.color = colorFromString(c); });
		reg('setTextFont', (tag, f) => { const t = txt(tag); if (t) t.font = f; });
		reg('setTextItalic', (tag, v) => { const t = txt(tag); if (t) t.italic = !!v; });
		reg('setTextAlignment', (tag, a = 'left') => { const t = txt(tag); if (t) t.alignment = String(a || 'left').toLowerCase().trim(); });
		reg('getTextString', (tag) => { const t = txt(tag); return t ? t.text : null; });
		reg('getTextSize', (tag) => { const t = txt(tag); return t ? t.size : -1; });
		reg('getTextFont', (tag) => { const t = txt(tag); return t ? t.font : null; });
		reg('getTextWidth', (tag) => { const t = txt(tag); if (!t) return 0; t._regen(); return t.width; });
		reg('getTextHeight', (tag) => { const t = txt(tag); if (!t) return 0; t._regen(); return t.height; });
		reg('addLuaText', (tag) => { const t = g.variables.get(tag); if (t) { removeFromAll(t); u.targetInstance().add(t); } });
		reg('removeLuaText', (tag, destroy = true) => {
			const t = g.variables.get(tag);
			if (!t) return;
			removeFromAll(t);
			if (destroy !== false) { t.destroy(); g.variables.delete(tag); }
		});

		// ---------------- shaders
		reg('initLuaShader', (name) => {
			if (!ClientPrefs.data.shaders) return false;
			return !!initShader(g, name);
		});
		reg('setSpriteShader', (o, shader) => {
			if (!ClientPrefs.data.shaders) return false;
			const src = initShader(g, shader);
			const s = obj(o);
			if (!s || !src) return false;
			s.shader = new FlxRuntimeShader(src);
			s.shader.name = shader;
			return true;
		});
		reg('removeSpriteShader', (o) => { const s = obj(o); if (s) { s.shader = null; return true; } return false; });
		const shaderOf = (o) => { const s = obj(o); return s && s.shader && s.shader.setFloat ? s.shader : null; };
		reg('getShaderBool', (o, p) => { const s = shaderOf(o); return s ? s.getBool(p) : null; });
		reg('getShaderInt', (o, p) => { const s = shaderOf(o); return s ? s.getInt(p) : null; });
		reg('getShaderFloat', (o, p) => { const s = shaderOf(o); return s ? s.getFloat(p) : null; });
		reg('getShaderFloatArray', (o, p) => { const s = shaderOf(o); return s ? s.values[p] : null; });
		reg('setShaderBool', (o, p, v) => { const s = shaderOf(o); if (s) s.setBool(p, v); return !!s; });
		reg('setShaderInt', (o, p, v) => { const s = shaderOf(o); if (s) s.setInt(p, v); return !!s; });
		reg('setShaderFloat', (o, p, v) => { const s = shaderOf(o); if (s) s.setFloat(p, v); return !!s; });
		reg('setShaderBoolArray', (o, p, v) => { const s = shaderOf(o); if (s) s.setBoolArray(p, v); return !!s; });
		reg('setShaderIntArray', (o, p, v) => { const s = shaderOf(o); if (s) s.setIntArray(p, v); return !!s; });
		reg('setShaderFloatArray', (o, p, v) => { const s = shaderOf(o); if (s) s.setFloatArray(p, v); return !!s; });
		reg('setShaderSampler2D', (o, p, img) => {
			const s = shaderOf(o);
			if (!s) return false;
			Paths.preloadImage(img).then((i) => i && s.setSampler2D(p, i));
			return true;
		});

		// ---------------- scripts / misc
		reg('debugPrint', (...a) => { const m = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(''); console.log('[lua]', m); if (window.__luaDebug) window.__luaDebug(m); });
		reg('close', () => { self.closed = true; return true; });
		reg('addLuaScript', (file, ignoreAlreadyRunning = false) => {
			const path = findScript(file, '.lua');
			if (!path) return;
			if (!ignoreAlreadyRunning && g.luaArray.some((l) => l.scriptName === path && !l.closed)) return;
			g.startLua(path);
		});
		L.global.set('loadScript', L.global.get('addLuaScript'));
		reg('addHScript', (file) => { const path = findScript(file, '.hx'); if (path) g.startHx(path); });
		reg('removeLuaScript', (file) => {
			const path = findScript(file, '.lua');
			for (const l of g.luaArray) if (l.scriptName === path || l.scriptName === file) { l.closed = true; l.call('onDestroy'); l.stop(); }
			return true;
		});
		reg('removeHScript', (file) => {
			const path = findScript(file, '.hx');
			for (const l of g.hscriptArray) if (l.scriptName === path) l.stop();
		});
		reg('isRunning', (file) => g.luaArray.some((l) => l.scriptName === findScript(file, '.lua') && !l.closed));
		reg('getRunningScripts', () => g.luaArray.filter((l) => !l.closed).map((l) => l.scriptName));
		reg('setOnLuas', (n, v) => g.setOnLuas(n, v));
		reg('setOnScripts', (n, v) => g.setOnScripts(n, v));
		reg('setOnHScript', (n, v) => g.setOnHScript(n, v));
		reg('callOnLuas', (fn, args = []) => g.callOnLuas(fn, args || []));
		reg('callOnScripts', (fn, args = []) => g.callOnScripts(fn, args || []));
		reg('callOnHScript', (fn, args = []) => g.callOnHScript(fn, args || []));
		reg('callScript', (script, fn, args = []) => {
			const path = findScript(script, '.lua');
			const l = g.luaArray.find((x) => x.scriptName === path);
			return l ? l.call(fn, args || []) : null;
		});
		reg('getGlobalFromScript', (script, v) => {
			const path = findScript(script, '.lua');
			const l = g.luaArray.find((x) => x.scriptName === path);
			return l && l.lua ? l.lua.global.get(v) : null;
		});
		reg('setGlobalFromScript', (script, v, val) => {
			const path = findScript(script, '.lua');
			const l = g.luaArray.find((x) => x.scriptName === path);
			if (l) l.set(v, val);
		});
		reg('runHaxeCode', (code, varsToBring, funcToRun, funcArgs) => {
			const r = runHaxeFor(self, code, varsToBring, funcToRun, funcArgs);
			return isPrimitive(r) || Array.isArray(r) ? r : null;
		});
		reg('runHaxeFunction', (fn, args = []) => {
			if (!self.hx) return null;
			return self.hx.call(fn, args || []);
		});
		reg('addHaxeLibrary', () => {});
		reg('getRandomInt', (min = 0, max = 0x7fffffff, exclude = '') => {
			const ex = String(exclude || '').split(',').map((x) => x.trim()).filter(Boolean).map(Number);
			return FlxG.random.int(min, max, ex);
		});
		reg('getRandomFloat', (min = 0, max = 1) => FlxG.random.float(min, max));
		reg('getRandomBool', (chance = 50) => FlxG.random.bool(chance));
		reg('getColorFromHex', (c) => colorFromString(c));
		reg('getColorFromString', (c) => colorFromString(c));
		reg('getColorFromName', (c) => colorFromString(c));
		reg('FlxColor', (c) => colorFromString(c));
		reg('getModSetting', () => null);
		reg('getDataFromSave', (name, field, def) => { const d = FlxG.save.data['luaSave_' + name] || {}; return d[field] ?? def; });
		reg('setDataFromSave', (name, field, v) => { const k = 'luaSave_' + name; FlxG.save.data[k] = FlxG.save.data[k] || {}; FlxG.save.data[k][field] = v; });
		reg('initSaveData', () => {});
		reg('flushSaveData', () => FlxG.save.flush());
		reg('eraseSaveData', (name) => { delete FlxG.save.data['luaSave_' + name]; });
		reg('openCustomSubstate', (name, pause = false) => { registry.classMap.CustomSubstate.openCustomSubstate(name, !!pause); });
		reg('closeCustomSubstate', () => registry.classMap.CustomSubstate.closeCustomSubstate());
		reg('insertToCustomSubstate', (tag, pos = -1) => registry.classMap.CustomSubstate.insertToCustomSubstate(tag, pos));
		reg('changePresence', () => {});
		reg('checkFileExists', (f) => Paths.exists(f));
		reg('getTextFromFile', () => null);
		reg('directoryFileList', () => []);
		reg('stringStartsWith', (s, p) => String(s).startsWith(p));
		reg('stringEndsWith', (s, p) => String(s).endsWith(p));
		reg('stringSplit', (s, d) => String(s).split(d));
		reg('stringTrim', (s) => String(s).trim());
		reg('getSongPosition', () => window.__Conductor.songPosition);
		reg('setHealthBarColors', () => {});
		reg('gc', () => {});
		reg('musicFadeIn', (d, f = 0, t = 1) => FlxG.sound.music && FlxG.sound.music.fadeIn(d, f, t));
		reg('musicFadeOut', (d, t = 0) => FlxG.sound.music && FlxG.sound.music.fadeOut(d, t));
	}
}

function groupStuff(o, v) {
	const parts = v.split('.');
	let cur = o;
	for (const p of parts) { if (cur == null) return null; cur = cur[p]; }
	return typeof cur === 'function' ? null : cur;
}
function setGroupStuff(o, v, value) {
	const parts = v.split('.');
	let cur = o;
	for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
	cur[parts[parts.length - 1]] = value;
}
function getPath(o, path) {
	for (const p of path.split('.')) {
		if (o == null) return null;
		const m = /^(\w+)\[(\d+)\]$/.exec(p);
		o = m ? (o[m[1]] || [])[+m[2]] : o[p];
	}
	return typeof o === 'function' ? null : o;
}
function setPath(o, path, v) {
	const parts = path.split('.');
	for (let i = 0; i < parts.length - 1; i++) { if (o == null) return; o = o[parts[i]]; }
	if (o != null) o[parts[parts.length - 1]] = v;
}
function findScript(file, ext) {
	file = String(file);
	for (const c of [file, file + ext, 'scripts/' + file, 'scripts/' + file + ext]) if (Paths.exists(c) && c.endsWith(ext)) return c;
	return null;
}

export function initShader(g, name) {
	if (g.runtimeShaders.has(name)) return g.runtimeShaders.get(name);
	const src = shaderSources.get(name.toLowerCase());
	if (!src) return null;
	g.runtimeShaders.set(name, src);
	return src;
}
export const shaderSources = new Map();
export async function preloadShaders() {
	for (const f of Paths.listDir('shaders', '.frag')) {
		const t = await Paths.text('shaders/' + f);
		if (t) shaderSources.set(f.replace(/\.frag$/i, '').toLowerCase(), t);
	}
}

// ---------------------------------------------------------------- sprite loading (sync when preloaded)
export class ModchartSprite extends FlxSprite {
	constructor(x, y) {
		super(x, y);
		this.animOffsets = {};
	}
	playAnim(name, force = false, reverse = false, frame = 0) {
		this.animation.play(name, force, reverse, frame);
		const o = this.animOffsets[name];
		if (o) this.offset.set(o[0], o[1]);
	}
}
const atlasSync = new Map();
export function getAtlasSync(key) { return atlasSync.get(String(key).toLowerCase()) || null; }
export async function preloadImageKey(key) {
	const k = String(key).toLowerCase();
	if (atlasSync.has(k)) return atlasSync.get(k);
	if (!Paths.exists(Paths.P.image(key))) return null;
	const a = await Paths.sparrow(key);
	if (a) atlasSync.set(k, a);
	return a;
}
const STRING_RE = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
export async function preloadAssetsFromCode(code) {
	const keys = new Set();
	let m;
	STRING_RE.lastIndex = 0;
	while ((m = STRING_RE.exec(code))) {
		const s = (m[1] ?? m[2] ?? '').trim();
		if (!s || s.length > 120 || /\s{2}/.test(s)) continue;
		if (Paths.exists(Paths.P.image(s))) keys.add(s);
		if (/\.(ogg)$/.test(s)) continue;
		if (Paths.exists(Paths.P.sound(s))) loadAudio(Paths.P.sound(s));
	}
	await Promise.all([...keys].map((k) => preloadImageKey(k)));
}
function whenReady(s, fn) {
	if (s._pendingImage) (s._readyQueue || (s._readyQueue = [])).push(fn);
	else fn();
}
function finishPending(s) {
	s._pendingImage = null;
	if (s._wantHitbox) s.updateHitbox();
	const q = s._readyQueue || [];
	s._readyQueue = null;
	for (const f of q) f();
}
export function loadImageInto(s, image, animated = false, w = 0, h = 0) {
	const a = getAtlasSync(image);
	if (a) {
		if (animated) s.loadGraphic(a.image, true, w, h);
		else s.loadGraphic(a.image);
		return;
	}
	s._pendingImage = image;
	preloadImageKey(image).then((at) => {
		if (s._destroyed || s._pendingImage !== image) return;
		if (at) { if (animated) s.loadGraphic(at.image, true, w, h); else s.loadGraphic(at.image); }
		finishPending(s);
	});
}
export function loadAtlasInto(s, image) {
	const a = getAtlasSync(image);
	if (a) { s.setFrames(a); return; }
	s._pendingImage = image;
	preloadImageKey(image).then((at) => {
		if (s._destroyed || s._pendingImage !== image) return;
		if (at) s.setFrames(at);
		finishPending(s);
	});
}
