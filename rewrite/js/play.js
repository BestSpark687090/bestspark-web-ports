// Psych Engine 1.0 PlayState port (gameplay, characters, notes, events, scripting hooks).
import {
	FlxG, FlxSprite, FlxText, FlxObject, FlxCamera, FlxGroup, FlxCamGroup, FlxSpriteGroup, FlxTween, FlxEase, FlxTimer, FlxSound, FlxPoint, FlxRect,
	FlxColor, FlxMath, colorFromString, rgbaOf, loadAudio, controls, CONTROLS, Lib, FlxTextBorderStyle, audioCtx,
} from './flixel.js';
import { Shader } from './gl.js';
import * as Paths from './paths.js';
import { ClientPrefs } from './prefs.js';
import { FlxState, FlxSubState } from './game.js';
import { LuaScript, FUNC } from './lua.js';
import { HxScript } from './hx.js';

// ------------------------------------------------------------------ Conductor
export const Conductor = {
	bpm: 100,
	crochet: 600,
	stepCrochet: 150,
	songPosition: 0,
	offset: 0,
	safeZoneOffset: (10 / 60) * 1000,
	bpmChangeMap: [],
	set_bpm(v) { this.bpm = v; this.crochet = (60 / v) * 1000; this.stepCrochet = this.crochet / 4; },
	changeBPM(v) { this.set_bpm(v); },
	mapBPMChanges(song) {
		this.bpmChangeMap = [];
		let cur = song.bpm, steps = 0, pos = 0;
		song.notes.forEach((s, i) => {
			if (s.changeBPM && s.bpm !== cur) {
				cur = s.bpm;
				this.bpmChangeMap.push({ stepTime: steps, songTime: pos, bpm: cur, stepCrochet: ((60 / cur) * 1000) / 4 });
			}
			const d = Math.round(sectionBeats(s) * 4);
			steps += d;
			pos += (((60 / cur) * 1000) / 4) * d;
		});
	},
	getBPMFromSeconds(t) {
		let last = { stepTime: 0, songTime: 0, bpm: this._baseBpm || this.bpm, stepCrochet: this.stepCrochet };
		for (const c of this.bpmChangeMap) if (t >= c.songTime) last = c;
		return last;
	},
	getBPMFromStep(step) {
		let last = { stepTime: 0, songTime: 0, bpm: this._baseBpm || this.bpm, stepCrochet: ((60 / (this._baseBpm || this.bpm)) * 1000) / 4 };
		for (const c of this.bpmChangeMap) if (c.stepTime <= step) last = c;
		return last;
	},
	getStep(t) {
		const c = this.getBPMFromSeconds(t);
		return c.stepTime + (t - c.songTime) / c.stepCrochet;
	},
	beatToSeconds(beat) {
		const step = beat * 4;
		const c = this.getBPMFromStep(step);
		return c.songTime + (step - c.stepTime) * c.stepCrochet;
	},
	stepToSeconds(step) {
		const c = this.getBPMFromStep(step);
		return c.songTime + (step - c.stepTime) * c.stepCrochet;
	},
	getCrotchetAtTime(t) { return this.getBPMFromSeconds(t).stepCrochet * 4; },
};
function sectionBeats(s) {
	if (s == null) return 4;
	if (s.sectionBeats != null) return s.sectionBeats;
	if (s.lengthInSteps != null) return s.lengthInSteps / 4;
	return 4;
}

export const CoolUtil = {
	floorDecimal(v, d) { if (d < 1) return Math.floor(v); const m = Math.pow(10, d); return Math.floor(v * m) / m; },
	boundTo: (v, a, b) => Math.max(a, Math.min(b, v)),
	colorFromString,
	coolTextFile: () => [],
	quantize: (f, s) => Math.round(f * s) / s,
	browserLoad: (u) => window.open(u, '_blank'),
	capitalize: (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
	getComboColor: () => 0xffffffff,
	numberArray: (max, min = 0) => Array.from({ length: max - min }, (_, i) => min + i),
};

// ------------------------------------------------------------------ RGB palette shader (Psych note colors)
const RGB_FRAG = `#pragma header
uniform vec3 r;
uniform vec3 g;
uniform vec3 b;
uniform float mult;
vec4 flixel_texture2DCustom(sampler2D bitmap, vec2 coord) {
	vec4 color = flixel_texture2D(bitmap, coord);
	if (!hasTransform || color.a == 0.0 || mult == 0.0) return color;
	vec4 newColor = color;
	newColor.rgb = min(color.r * r + color.g * g + color.b * b, vec3(1.0));
	newColor.a = color.a;
	color = mix(color, newColor, mult);
	if (color.a > 0.0) return vec4(color.rgb, color.a);
	return vec4(0.0, 0.0, 0.0, 0.0);
}
void main() { gl_FragColor = flixel_texture2DCustom(bitmap, openfl_TextureCoordv); }`;

export class RGBPalette {
	constructor() {
		this.shader = new Shader(RGB_FRAG, 'rgb');
		this._r = 0; this._g = 0; this._b = 0; this._mult = 1;
		this.r = 0xffff0000; this.g = 0xff00ff00; this.b = 0xff0000ff; this.mult = 1;
	}
	_set(n, c) { const [cr, cg, cb] = rgbaOf(c); this.shader.values[n] = [cr, cg, cb]; }
	get r() { return this._r; } set r(c) { this._r = c | 0; this._set('r', c); }
	get g() { return this._g; } set g(c) { this._g = c | 0; this._set('g', c); }
	get b() { return this._b; } set b(c) { this._b = c | 0; this._set('b', c); }
	get mult() { return this._mult; } set mult(v) { this._mult = Math.max(0, Math.min(1, v)); this.shader.values.mult = [this._mult]; }
}
// Per-object reference that shares a palette until modified (like Psych's RGBShaderReference)
export class RGBShaderReference {
	constructor(owner, parent) {
		this.owner = owner;
		this.parent = parent;
		this._enabled = true;
		this._own = false;
		owner.shader = parent.shader;
	}
	_mine() {
		if (this._own) return;
		const p = new RGBPalette();
		p.r = this.parent.r; p.g = this.parent.g; p.b = this.parent.b; p.mult = this.parent.mult;
		this.parent = p;
		this._own = true;
		if (this._enabled) this.owner.shader = p.shader;
	}
	get r() { return this.parent.r; } set r(v) { this._mine(); this.parent.r = v; }
	get g() { return this.parent.g; } set g(v) { this._mine(); this.parent.g = v; }
	get b() { return this.parent.b; } set b(v) { this._mine(); this.parent.b = v; }
	get mult() { return this.parent.mult; } set mult(v) { this._mine(); this.parent.mult = v; }
	get enabled() { return this._enabled; }
	set enabled(v) { this._enabled = v; this.owner.shader = v ? this.parent.shader : null; }
	copyValues(o) { if (o) { this.r = o.r; this.g = o.g; this.b = o.b; this.mult = o.mult; } }
}
const globalPalettes = [];
function notePalette(d) {
	d %= 4;
	if (!globalPalettes[d]) {
		const p = new RGBPalette();
		const c = ClientPrefs.data.arrowRGB[d];
		p.r = c[0]; p.g = c[1]; p.b = c[2];
		globalPalettes[d] = p;
	}
	return globalPalettes[d];
}

// ------------------------------------------------------------------ Character
export class Character extends FlxSprite {
	constructor(x, y, name = 'bf', isPlayer = false) {
		super(x, y);
		this.curCharacter = name;
		this.isPlayer = isPlayer;
		this.animOffsets = {};
		this.holdTimer = 0;
		this.heyTimer = 0;
		this.specialAnim = false;
		this.stunned = false;
		this.singDuration = 4;
		this.idleSuffix = '';
		this.danceIdle = false;
		this.skipDance = false;
		this.danced = false;
		this.danceEveryNumBeats = 2;
		this.healthIcon = 'face';
		this.healthColorArray = [255, 0, 0];
		this.positionArray = [0, 0];
		this.cameraPosition = [0, 0];
		this.hasMissAnimations = false;
		this.debugMode = false;
		this.missingCharacter = false;
		this.animationsArray = [];
		this.jsonScale = 1;
		this.imageFile = '';
		this.originalFlipX = false;
		this.noAntialiasing = false;
		this.vocalsFile = '';
		this.editorIsPlayer = null;
	}
	async load() {
		let json = await Paths.json(`characters/${this.curCharacter}.json`);
		if (!json) {
			this.missingCharacter = true;
			json = await Paths.json('characters/bf.json');
			if (!json) return this;
		}
		this.json = json;
		this.imageFile = json.image;
		const images = json.image.split(',').map((s) => s.trim());
		const atlases = await Promise.all(images.map((i) => Paths.sparrow(i)));
		const valid = atlases.filter(Boolean);
		if (!valid.length) return this;
		// merge multiatlas: frames reference their image
		let atlas = valid[0];
		if (valid.length > 1) {
			// we cannot draw from multiple textures in one atlas; keep frames grouped by image
			atlas = { image: valid[0].image, frames: valid[0].frames.slice(), multi: valid };
		}
		this.setFrames(atlas);
		this._multi = valid.length > 1 ? valid : null;
		this.jsonScale = json.scale ?? 1;
		if (this.jsonScale !== 1) { this.scale.set(this.jsonScale, this.jsonScale); }
		this.positionArray = json.position || [0, 0];
		this.cameraPosition = json.camera_position || [0, 0];
		this.healthIcon = json.healthicon || 'face';
		this.singDuration = json.sing_duration ?? 4;
		this.originalFlipX = !!json.flip_x;
		this.flipX = this.originalFlipX !== this.isPlayer;
		this.healthColorArray = json.healthbar_colors || [161, 161, 161];
		this.vocalsFile = json.vocals_file || '';
		this.noAntialiasing = !!json.no_antialiasing;
		this.antialiasing = ClientPrefs.data.antialiasing && !this.noAntialiasing;
		this.animationsArray = json.animations || [];
		for (const a of this.animationsArray) {
			const name = a.anim, prefix = a.name, fps = a.fps ?? 24, loop = !!a.loop, idx = a.indices || [];
			if (this._multi) this._addMulti(name, prefix, idx, fps, loop);
			else if (idx.length) this.animation.addByIndices(name, prefix, idx, '', fps, loop);
			else this.animation.addByPrefix(name, prefix, fps, loop);
			if (a.offsets && a.offsets.length > 1) this.addOffset(name, a.offsets[0], a.offsets[1]);
			else this.addOffset(name, 0, 0);
		}
		this.hasMissAnimations = this.animation.exists('singLEFTmiss') || this.animation.exists('singDOWNmiss') || this.animation.exists('singUPmiss') || this.animation.exists('singRIGHTmiss');
		this.recalculateDanceIdle();
		this.dance();
		if (this.jsonScale !== 1) this.updateHitbox();
		return this;
	}
	_addMulti(name, prefix, idx, fps, loop) {
		// find the atlas containing the prefix, switch image on play
		for (const at of this._multi) {
			if (at.frames.some((f) => f.name.startsWith(prefix))) {
				const save = this._frames;
				this._frames = at;
				if (idx.length) this.animation.addByIndices(name, prefix, idx, '', fps, loop);
				else this.animation.addByPrefix(name, prefix, fps, loop);
				const anim = this.animation.getByName(name);
				if (anim) anim._atlas = at;
				this._frames = save;
				return;
			}
		}
	}
	addOffset(name, x = 0, y = 0) { this.animOffsets[name] = [x, y]; }
	hasAnimation(n) { return this.animation.exists(n); }
	getAnimationName() { return this.animation.curAnim ? this.animation.curAnim.name : ''; }
	isAnimationNull() { return !this.animation.curAnim; }
	isAnimationFinished() { return this.animation.curAnim ? this.animation.curAnim.finished : true; }
	finishAnimation() { this.animation.finish(); }
	get animPaused() { return this.animation.paused; }
	set animPaused(v) { this.animation.paused = v; }
	playAnim(name, force = false, reversed = false, frame = 0) {
		this.specialAnim = false;
		const a = this.animation.getByName(name);
		if (a && a._atlas && this._frames !== a._atlas) this._frames = a._atlas;
		this.animation.play(name, force, reversed, frame);
		const o = this.animOffsets[name];
		if (o) this.offset.set(o[0], o[1]);
		else this.offset.set(0, 0);
		if (this.curCharacter.startsWith('gf-') || this.curCharacter === 'gf') {
			if (name === 'singLEFT') this.danced = true;
			else if (name === 'singRIGHT') this.danced = false;
			if (name === 'singUP' || name === 'singDOWN') this.danced = !this.danced;
		}
	}
	recalculateDanceIdle() {
		const last = this.danceIdle;
		this.danceIdle = this.animation.exists('danceLeft' + this.idleSuffix) && this.animation.exists('danceRight' + this.idleSuffix);
		if (this._settingChars === undefined) this.danceEveryNumBeats = this.danceIdle ? 1 : 2;
		else if (last !== this.danceIdle) {
			let calc = this.danceEveryNumBeats;
			if (this.danceIdle) calc /= 2; else calc *= 2;
			this.danceEveryNumBeats = Math.round(Math.max(calc, 1));
		}
		this._settingChars = true;
	}
	dance() {
		if (this.debugMode || this.skipDance || this.specialAnim) return;
		if (this.danceIdle) {
			this.danced = !this.danced;
			this.playAnim((this.danced ? 'danceRight' : 'danceLeft') + this.idleSuffix);
		} else if (this.animation.exists('idle' + this.idleSuffix)) this.playAnim('idle' + this.idleSuffix);
	}
	update(dt) {
		if (!this.debugMode && this.animation.curAnim) {
			const a = this.animation.curAnim;
			if (this.heyTimer > 0) {
				this.heyTimer -= dt * (PlayState.instance ? PlayState.instance.playbackRate : 1);
				if (this.heyTimer <= 0) {
					const n = a.name;
					if (this.specialAnim && (n === 'hey' || n === 'cheer')) { this.specialAnim = false; this.dance(); }
					this.heyTimer = 0;
				}
			} else if (this.specialAnim && a.finished) {
				this.specialAnim = false;
				this.dance();
			} else if (a.name.endsWith('miss') && a.finished) {
				this.dance();
				this.animation.finish();
			}
			const n = this.animation.curAnim.name;
			if (n.startsWith('sing')) this.holdTimer += dt;
			else if (this.isPlayer) this.holdTimer = 0;
			if (!this.isPlayer && this.holdTimer >= Conductor.stepCrochet * 0.0011 * this.singDuration) {
				this.dance();
				this.holdTimer = 0;
			}
			const cur = this.animation.curAnim;
			if (cur && cur.finished && this.animation.exists(cur.name + '-loop')) this.playAnim(cur.name + '-loop');
		}
		super.update(dt);
	}
}

// ------------------------------------------------------------------ Notes
const COLORS = ['purple', 'blue', 'green', 'red'];
const DIRS = ['LEFT', 'DOWN', 'UP', 'RIGHT'];
export const SWAG_WIDTH = 160 * 0.7;

async function loadNoteSkin(tex) {
	let a = await Paths.sparrow(tex);
	if (!a) a = await Paths.sparrow('noteSkins/NOTE_assets');
	return a;
}

export class StrumNote extends FlxSprite {
	constructor(x, y, data, player) {
		super(x, y);
		this.noteData = data;
		this.player = player;
		this.resetAnim = 0;
		this.direction = 90;
		this.downScroll = false;
		this.sustainReduce = true;
		this._texture = '';
		this.useRGBShader = true;
		this.rgbShader = new RGBShaderReference(this, notePalette(data));
		this.rgbShader.enabled = false;
		this.ID = data;
	}
	get texture() { return this._texture; }
	set texture(v) { if (v !== this._texture) { this._texture = v; this.reloadNote(); } }
	async init(tex) { this._texture = tex; this._atlas = await loadNoteSkin(tex); this.reloadNote(); return this; }
	reloadNote() {
		const apply = (atlas) => {
			if (!atlas) return;
			const last = this.animation.curAnim ? this.animation.curAnim.name : null;
			this.setFrames(atlas);
			this.antialiasing = ClientPrefs.data.antialiasing;
			this.setGraphicSize(Math.floor(this.width * 0.7));
			const d = DIRS[this.noteData % 4].toLowerCase();
			this.animation.addByPrefix('green', 'arrowUP');
			this.animation.addByPrefix('blue', 'arrowDOWN');
			this.animation.addByPrefix('purple', 'arrowLEFT');
			this.animation.addByPrefix('red', 'arrowRIGHT');
			this.animation.addByPrefix('static', 'arrow' + DIRS[this.noteData % 4]);
			this.animation.addByPrefix('pressed', d + ' press', 24, false);
			this.animation.addByPrefix('confirm', d + ' confirm', 24, false);
			this.updateHitbox();
			if (last) this.playAnim(last, true);
		};
		const cached = this._atlas && this._atlasKey === this._texture;
		if (cached) apply(this._atlas);
		else loadNoteSkin(this._texture).then((a) => { this._atlas = a; this._atlasKey = this._texture; apply(a); });
	}
	playerPosition() {
		this.x += SWAG_WIDTH * this.noteData;
		this.x += 50;
		this.x += (FlxG.width / 2) * this.player;
	}
	playAnim(anim, force = false) {
		this.animation.play(anim, force);
		if (this.animation.curAnim) { this.centerOffsets(); this.centerOrigin(); }
		if (this.useRGBShader) this.rgbShader.enabled = !!(this.animation.curAnim && this.animation.curAnim.name !== 'static');
	}
	update(dt) {
		if (this.resetAnim > 0) {
			this.resetAnim -= dt;
			if (this.resetAnim <= 0) { this.playAnim('static'); this.resetAnim = 0; }
		}
		super.update(dt);
	}
}

export class Note extends FlxSprite {
	constructor(strumTime, noteData, prevNote, sustainNote = false, tex) {
		super(0, -2000);
		this.strumTime = strumTime;
		this.noteData = noteData;
		this.prevNote = prevNote || this;
		this.isSustainNote = sustainNote;
		this.mustPress = false;
		this.canBeHit = false;
		this.tooLate = false;
		this.wasGoodHit = false;
		this.missed = false;
		this.ignoreNote = false;
		this.hitByOpponent = false;
		this.noteWasHit = false;
		this.nextNote = null;
		this.spawned = false;
		this.tail = [];
		this.parent = null;
		this.blockHit = false;
		this.sustainLength = 0;
		this._noteType = '';
		this.eventName = '';
		this.eventVal1 = '';
		this.eventVal2 = '';
		this.animSuffix = '';
		this.gfNote = false;
		this.earlyHitMult = 1;
		this.lateHitMult = 1;
		this.lowPriority = false;
		this.noAnimation = false;
		this.noMissAnimation = false;
		this.hitCausesMiss = false;
		this.distance = 2000;
		this.hitsoundDisabled = false;
		this.hitsoundChartEditor = true;
		this.hitsound = 'hitsound';
		this.offsetX = 0;
		this.offsetY = 0;
		this.offsetAngle = 0;
		this.multAlpha = 1;
		this.multSpeed = 1;
		this.copyX = true;
		this.copyY = true;
		this.copyAngle = true;
		this.copyAlpha = true;
		this.hitHealth = 0.02;
		this.missHealth = 0.1;
		this.rating = 'unknown';
		this.ratingMod = 0;
		this.ratingDisabled = false;
		this.texture_ = '';
		this.noteSplashData = { disabled: false, texture: null, useGlobalShader: false, useRGBShader: true, antialiasing: true, r: -1, g: -1, b: -1, a: ClientPrefs.data.splashAlpha };
		this.correctionOffset = 0;
		this.rgbShader = new RGBShaderReference(this, notePalette(noteData));
		this.x += (ClientPrefs.data.middleScroll ? -278 : 42) + 50;
		this.y -= 2000;
		this._tex = tex;
	}
	get noteType() { return this._noteType; }
	set noteType(v) {
		this._noteType = v || '';
		switch (v) {
			case 'Hurt Note':
				this.ignoreNote = this.mustPress;
				this.rgbShader.r = 0xff101010; this.rgbShader.g = 0xffff0000; this.rgbShader.b = 0xff990022;
				this.lowPriority = true;
				this.missHealth = this.isSustainNote ? 0.25 : 0.1;
				this.hitCausesMiss = true;
				this.hitsound = 'cancelMenu';
				this.hitsoundChartEditor = false;
				break;
			case 'Alt Animation': this.animSuffix = '-alt'; break;
			case 'No Animation': this.noAnimation = true; this.noMissAnimation = true; break;
			case 'GF Sing': this.gfNote = true; break;
		}
	}
	get texture() { return this._texName; }
	set texture(v) { if (v !== this._texName) { this._texName = v; this.reloadNote(v); } }
	// Sync setup: atlas must be preloaded in noteSkinCache
	reloadNote(tex) {
		const atlas = noteSkinCache.get(tex) || noteSkinCache.get('noteSkins/NOTE_assets');
		if (!atlas) {
			loadNoteSkin(tex).then((a) => { noteSkinCache.set(tex, a); this.reloadNote(tex); });
			return;
		}
		const anim = this.animation.curAnim ? this.animation.curAnim.name : null;
		const lastScaleY = this.scale.y;
		this.setFrames(atlas);
		this.loadNoteAnims();
		if (!this.isSustainNote) { this.centerOffsets(); this.centerOrigin(); }
		if (this.isSustainNote) this.scale.y = lastScaleY;
		this.updateHitbox();
		if (anim) this.animation.play(anim, true);
	}
	loadNoteAnims() {
		const c = COLORS[this.noteData % 4];
		if (this.isSustainNote) {
			this.animation.addByPrefix(c + 'holdend', c + ' hold end');
			if (!this.animation.exists(c + 'holdend')) this.animation.addByPrefix(c + 'holdend', c === 'purple' ? 'pruple end hold' : c + ' end hold');
			this.animation.addByPrefix(c + 'hold', c + ' hold piece');
		} else this.animation.addByPrefix(c + 'Scroll', c + '0');
		this.setGraphicSize(Math.floor(this.frameWidth * 0.7));
		this.updateHitbox();
	}
	setup(songSpeed) {
		this._texName = this._tex;
		const atlas = noteSkinCache.get(this._tex) || noteSkinCache.get('noteSkins/NOTE_assets');
		if (atlas) {
			this.setFrames(atlas);
			this.loadNoteAnims();
		}
		this.antialiasing = ClientPrefs.data.antialiasing;
		const c = COLORS[this.noteData % 4];
		if (!this.isSustainNote && this.noteData > -1) this.animation.play(c + 'Scroll');
		if (this.isSustainNote && this.prevNote) {
			this.alpha = 0.6;
			this.multAlpha = 0.6;
			this.hitsoundDisabled = true;
			if (ClientPrefs.data.downScroll) this.flipY = true;
			this.offsetX += this.width / 2;
			this.copyAngle = false;
			this.animation.play(c + 'holdend');
			this.updateHitbox();
			this.offsetX -= this.width / 2;
			if (this.prevNote.isSustainNote) {
				this.prevNote.animation.play(COLORS[this.prevNote.noteData % 4] + 'hold');
				this.prevNote.scale.y *= (Conductor.stepCrochet / 100) * 1.05;
				this.prevNote.scale.y *= songSpeed;
				this.prevNote.updateHitbox();
			}
			this.earlyHitMult = 0;
		} else if (!this.isSustainNote) {
			this.centerOffsets();
			this.centerOrigin();
		}
		this.x += this.offsetX;
	}
	resizeByRatio(ratio) {
		if (this.isSustainNote && this.animation.curAnim && !this.animation.curAnim.name.endsWith('end')) {
			this.scale.y *= ratio;
			this.updateHitbox();
		}
	}
	update(dt) {
		super.update(dt);
		const pos = Conductor.songPosition;
		if (this.mustPress) {
			this.canBeHit = this.strumTime > pos - Conductor.safeZoneOffset * this.lateHitMult && this.strumTime < pos + Conductor.safeZoneOffset * this.earlyHitMult;
			if (this.strumTime < pos - Conductor.safeZoneOffset && !this.wasGoodHit) this.tooLate = true;
		} else {
			this.canBeHit = false;
			if (this.strumTime < pos + Conductor.safeZoneOffset * this.earlyHitMult) {
				if ((this.isSustainNote && this.prevNote.wasGoodHit) || this.strumTime <= pos) this.wasGoodHit = true;
			}
		}
		if (this.tooLate && !this.inEditor) { if (this.alpha > 0.3) this.alpha = 0.3; }
	}
	followStrumNote(strum, songSpeed = 1) {
		const ang = strum.direction;
		this.distance = 0.45 * (Conductor.songPosition - this.strumTime) * songSpeed * this.multSpeed;
		if (!strum.downScroll) this.distance *= -1;
		const rad = (ang * Math.PI) / 180;
		if (this.copyAngle) this.angle = ang - 90 + strum.angle + this.offsetAngle;
		if (this.copyAlpha) this.alpha = strum.alpha * this.multAlpha;
		if (this.copyX) this.x = strum.x + this.offsetX + Math.cos(rad) * this.distance;
		if (this.copyY) {
			this.y = strum.y + this.offsetY + this.correctionOffset + Math.sin(rad) * this.distance;
			if (strum.downScroll && this.isSustainNote) {
				this.y -= this.frameHeight * this.scale.y - SWAG_WIDTH / 2;
			}
		}
	}
	clipToStrumNote(strum) {
		const center = strum.y + this.offsetY + SWAG_WIDTH / 2;
		if ((this.mustPress || !this.ignoreNote) && (this.wasGoodHit || (this.prevNote.wasGoodHit && !this.canBeHit))) {
			const r = this.clipRect || new FlxRect(0, 0, this.frameWidth, this.frameHeight);
			r.x = 0; r.width = this.frameWidth;
			if (strum.downScroll) {
				if (this.y - this.offset.y * this.scale.y + this.height >= center) {
					r.width = this.frameWidth;
					r.height = (center - this.y) / this.scale.y;
					r.y = this.frameHeight - r.height;
				}
			} else if (this.y + this.offset.y * this.scale.y <= center) {
				r.y = (center - this.y) / this.scale.y;
				r.width = this.width / this.scale.x;
				r.height = this.height / this.scale.y - r.y;
			}
			this.clipRect = r;
		}
	}
}
export const noteSkinCache = new Map();

export class NoteSplash extends FlxSprite {
	constructor() {
		super();
		this.rgbShader = null;
		this.config = null;
	}
	async loadSkin(skin) {
		this.skin = skin;
		const atlas = await Paths.sparrow(skin);
		if (!atlas) return false;
		this.setFrames(atlas);
		const txt = await Paths.text(`images/${skin}.txt`);
		let cfg = { anim: 'note splash', minFps: 22, maxFps: 26, offsets: [[0, 0]] };
		if (txt) {
			const lines = txt.split('\n').map((l) => l.trim()).filter(Boolean);
			const fps = (lines[1] || '22 26').split(' ').map(Number);
			cfg = { anim: lines[0], minFps: fps[0] || 22, maxFps: fps[1] || 26, offsets: lines.slice(2).map((l) => l.split(' ').map(Number)) };
			if (!cfg.offsets.length) cfg.offsets = [[0, 0]];
		}
		this.config = cfg;
		this.maxAnims = 0;
		for (let i = 1; i < 3; i++) {
			let ok = true;
			for (let j = 0; j < 4; j++) {
				this.animation.addByPrefix(`note${j}-${i}`, `${cfg.anim} ${COLORS[j]} ${i}`, 24, false);
				if (!this.animation.exists(`note${j}-${i}`)) ok = false;
			}
			if (!ok) break;
			this.maxAnims = i;
		}
		if (this.maxAnims === 0) {
			for (let j = 0; j < 4; j++) this.animation.addByPrefix(`note${j}-1`, `${cfg.anim} ${COLORS[j]}`, 24, false);
			this.maxAnims = 1;
		}
		this.antialiasing = ClientPrefs.data.antialiasing;
		return true;
	}
	setupNoteSplash(x, y, direction, note) {
		this.setPosition(x - SWAG_WIDTH * 0.95, y - SWAG_WIDTH);
		this.alpha = ClientPrefs.data.splashAlpha;
		const animNum = 1 + Math.floor(Math.random() * this.maxAnims);
		this.offset.set(10, 10);
		this.animation.play(`note${direction}-${animNum}`, true);
		const cfg = this.config;
		if (cfg) {
			const id = direction + (animNum - 1) * 4;
			const o = cfg.offsets[id % cfg.offsets.length] || [0, 0];
			this.offset.x += o[0];
			this.offset.y += o[1];
			if (this.animation.curAnim) this.animation.curAnim.frameRate = cfg.minFps + Math.floor(Math.random() * (cfg.maxFps - cfg.minFps + 1));
		}
		if (note && note.rgbShader) {
			const ref = this.rgbShader || (this.rgbShader = new RGBShaderReference(this, notePalette(direction)));
			ref.copyValues(note.rgbShader.parent);
		}
		this.revive();
		this.visible = true;
	}
	update(dt) {
		if (this.animation.curAnim && this.animation.curAnim.finished) this.kill();
		super.update(dt);
	}
}

export class HealthIcon extends FlxSprite {
	constructor(char = 'face', isPlayer = false) {
		super();
		this.isPlayer = isPlayer;
		this.char = '';
		this.sprTracker = null;
		this.iconOffsets = [0, 0];
		this.changeIcon(char);
		this.scrollFactor.set();
	}
	async changeIcon(char) {
		if (this.char === char) return;
		this.char = char;
		let name = 'icons/' + char;
		if (!Paths.exists(Paths.P.image(name))) name = 'icons/icon-' + char;
		if (!Paths.exists(Paths.P.image(name))) name = 'icons/icon-face';
		const img = await Paths.preloadImage(name);
		if (!img || this.char !== char) return;
		const frames = img.width >= img.height * 2 ? 2 : 1;
		const fw = Math.floor(img.width / frames);
		this.loadGraphic(img, true, fw, img.height);
		this.iconOffsets = [(this.width - 150) / frames, (this.height - 150) / frames];
		this.updateHitbox();
		this.animation.add(char, frames === 2 ? [0, 1] : [0], 0, false, this.isPlayer);
		this.animation.play(char);
		this.antialiasing = ClientPrefs.data.antialiasing && !char.endsWith('-pixel');
	}
	getCharacter() { return this.char; }
	updateHitbox() {
		super.updateHitbox();
		this.offset.x = this.iconOffsets[0];
		this.offset.y = this.iconOffsets[1];
	}
	update(dt) {
		super.update(dt);
		if (this.sprTracker) this.setPosition(this.sprTracker.x + this.sprTracker.width + 12, this.sprTracker.y - 30);
	}
}

// Psych 1.0 Bar (health/time bar)
export class Bar extends FlxSpriteGroup {
	constructor(x, y, image, valueFn, min = 0, max = 1) {
		super(x, y);
		this.valueFunction = valueFn;
		this.bounds = { min, max };
		this.percent = 0;
		this.leftToRight = true;
		this.barCenter = 0;
		this.barOffset = new FlxPoint(3, 3);
		this.bg = new FlxSprite(0, 0);
		this.leftBar = new FlxSprite(0, 0);
		this.rightBar = new FlxSprite(0, 0);
		this.enabled = true;
		this.barWidth = 1;
		this.barHeight = 1;
		this._ready = Paths.preloadImage(image).then((img) => {
			if (!img) { this.bg.makeGraphic(601, 19, 0xff000000); }
			else this.bg.loadGraphic(img);
			this.barWidth = Math.floor(this.bg.width - 6);
			this.barHeight = Math.floor(this.bg.height - 6);
			this.leftBar.makeGraphic(this.barWidth, this.barHeight, 0xffffffff);
			this.rightBar.makeGraphic(this.barWidth, this.barHeight, 0xffffffff);
			this.rightBar.color = 0xff000000;
			this.regenerateClips();
		});
		this.add(this.leftBar);
		this.add(this.rightBar);
		this.add(this.bg);
		for (const s of [this.bg, this.leftBar, this.rightBar]) s.antialiasing = ClientPrefs.data.antialiasing;
	}
	get width() { return this.bg.width; }
	get height() { return this.bg.height; }
	update(dt) {
		if (!this.enabled) return super.update(dt);
		const v = FlxMath.bound(this.valueFunction(), this.bounds.min, this.bounds.max);
		this.percent = FlxMath.remapToRange(v, this.bounds.min, this.bounds.max, 0, 100);
		this.updateBar();
		super.update(dt);
	}
	setBounds(min, max) { this.bounds.min = min; this.bounds.max = max; }
	setColors(left, right) {
		if (left != null) this.leftBar.color = left;
		if (right != null) this.rightBar.color = right;
	}
	updateBar() {
		if (!this.leftBar || !this.rightBar) return;
		this.leftBar.setPosition(this.bg.x, this.bg.y);
		this.rightBar.setPosition(this.bg.x, this.bg.y);
		const lw = (this.leftToRight ? this.percent / 100 : 1 - this.percent / 100) * this.barWidth;
		this.leftBar.clipRect = new FlxRect(this.barOffset.x, this.barOffset.y, Math.max(0, lw), this.barHeight);
		this.rightBar.clipRect = new FlxRect(this.barOffset.x + lw, this.barOffset.y, Math.max(0, this.barWidth - lw), this.barHeight);
		this.barCenter = this.leftBar.x + lw + this.barOffset.x;
	}
	regenerateClips() {
		this.leftBar.setGraphicSize(Math.floor(this.bg.width), Math.floor(this.bg.height));
		this.leftBar.updateHitbox();
		this.rightBar.setGraphicSize(Math.floor(this.bg.width), Math.floor(this.bg.height));
		this.rightBar.updateHitbox();
		// solid frames are bg-sized; clip in frame coords
		this.leftBar.makeGraphic(Math.floor(this.bg.width), Math.floor(this.bg.height), 0xffffffff);
		this.rightBar.makeGraphic(Math.floor(this.bg.width), Math.floor(this.bg.height), 0xffffffff);
		this.updateBar();
	}
	screenCenter(axes = 3) {
		if (axes & 1) this.x = (FlxG.width - this.width) / 2;
		if (axes & 2) this.y = (FlxG.height - this.height) / 2;
	}
}

// ------------------------------------------------------------------ PlayState
export class PlayState extends FlxState {
	constructor(opts) {
		super();
		this.opts = opts; // {song, variation, difficulty}
		PlayState.instance = this;
		this.variables = new Map();
		this.modchartTweens = new Map();
		this.modchartTimers = new Map();
		this.modchartSounds = new Map();
		this.runtimeShaders = new Map();
		this.luaArray = [];
		this.hscriptArray = [];
		this.closeLuas = [];
		this.health = 1;
		this.healthGain = ClientPrefs.getGameplaySetting('healthgain', 1);
		this.healthLoss = ClientPrefs.getGameplaySetting('healthloss', 1);
		this.instakillOnMiss = false;
		this.practiceMode = false;
		this.cpuControlled = !!ClientPrefs.getGameplaySetting('botplay');
		this._videos = [];
		this.playbackRate = 1;
		this.combo = 0;
		this.songScore = 0;
		this.songHits = 0;
		this.songMisses = 0;
		this.totalPlayed = 0;
		this.totalNotesHit = 0;
		this.ratingPercent = 0;
		this.ratingName = '?';
		this.ratingFC = '';
		this.ratingsData = [
			{ name: 'sick', image: 'sick', ratingMod: 1, score: 350, hitWindow: ClientPrefs.data.sickWindow, noteSplash: true, hits: 0 },
			{ name: 'good', image: 'good', ratingMod: 0.67, score: 200, hitWindow: ClientPrefs.data.goodWindow, noteSplash: false, hits: 0 },
			{ name: 'bad', image: 'bad', ratingMod: 0.34, score: 100, hitWindow: ClientPrefs.data.badWindow, noteSplash: false, hits: 0 },
			{ name: 'shit', image: 'shit', ratingMod: 0, score: 50, hitWindow: null, noteSplash: false, hits: 0 },
		];
		this.camZooming = false;
		this.camZoomingMult = 1;
		this.camZoomingDecay = 1;
		this.defaultCamZoom = 1.05;
		this.cameraSpeed = 1;
		this.isCameraOnForcedPos = false;
		this.startingSong = false;
		this.startedCountdown = false;
		this.endingSong = false;
		this.generatedMusic = false;
		this.inCutscene = false;
		this.skipCountdown = false;
		this.skipArrowStartTween = false;
		this.canPause = true;
		this.paused = false;
		this.isDead = false;
		this.canReset = true;
		this.showRating = true;
		this.showComboNum = true;
		this.showCombo = false;
		this.updateTime = true;
		this.transitioning = false;
		this.songSpeedType = 'multiplicative';
		this._songSpeed = 1;
		this.noteKillOffset = 350;
		this.spawnTime = 2000;
		this.gfSpeed = 1;
		this.lastStepHit = -1;
		this.lastBeatHit = -1;
		this.curStep = 0;
		this.curBeat = 0;
		this.curSection = 0;
		this.curDecStep = 0;
		this.curDecBeat = 0;
		this.stepsToDo = 0;
		this.introSoundsSuffix = '';
		this.isPixelStage = false;
		this.keysArray = ['note_left', 'note_down', 'note_up', 'note_right'];
		this.singAnimations = ['singLEFT', 'singDOWN', 'singUP', 'singRIGHT'];
		this.strumsBlocked = [];
		this.keysPressed = [];
		this.boyfriendMap = new Map();
		this.dadMap = new Map();
		this.gfMap = new Map();
		this.eventNotes = [];
		this.unspawnNotes = [];
		this.startOnTime = PlayState.checkpointTime || 0; // the mod restarts from its last checkpoint
		this.persistentUpdate = true;
		this.persistentDraw = true;
		this.songLength = 0;
		this.healthBarShown = true;
		this.opponentCameraOffset = [0, 0];
		this.boyfriendCameraOffset = [0, 0];
		this.girlfriendCameraOffset = [0, 0];
		this.lastScore = [];
		this.stageUI = 'normal';
		this.uiPrefix = '';
		this.uiPostfix = '';
		this.comboOffset = [0, 0, 0, 0];
		this.isStoryMode = false;
		this.storyDifficulty = 0;
		this.chartingMode = false;
		this.customSubstate = null;
	}
	get songSpeed() { return this._songSpeed; }
	set songSpeed(v) {
		if (this.generatedMusic) {
			const ratio = v / this._songSpeed;
			if (ratio !== 1 && isFinite(ratio)) {
				for (const n of this.notes.members) n.resizeByRatio(ratio);
				for (const n of this.unspawnNotes) n.resizeByRatio(ratio);
			}
		}
		this._songSpeed = v;
		this.noteKillOffset = Math.max(Conductor.stepCrochet, (350 / v) * this.playbackRate);
	}
	get songName() { return this.SONG.song; }
	get screenWidth() { return FlxG.width; }
	get screenHeight() { return FlxG.height; }
	get curSong() { return this.SONG.song; }
	get members_() { return this.members; }
	get camFollowPos() { return this.camFollow; }
	get grpNoteSplashes() { return this._grpNoteSplashes; }

	// ---------------------------------------------------------- create
	async create() {
		const { song, chart } = this.opts;
		Paths.listDir; // keep import
		const json = await Paths.json(chart);
		if (!json) throw new Error('Chart not found: ' + chart);
		const SONG = (this.SONG = PlayState.SONG = json.song || json);
		SONG.events = SONG.events || [];
		if (SONG.speed == null) SONG.speed = 1;
		this.songPostfix = this.opts.postfix || '';
		GameOverSubstate.resetVariables(SONG);

		// cameras (custom engine: camFX under camGame, camVideo above)
		FlxG.resizeGame(1280, 720);
		FlxG.resizeWindow(1280, 720);
		this.camGame = FlxG.camera;
		this.camGame.setSize(1280, 720);
		this.camFX = new FlxCamera();
		this.camVideo = new FlxCamera();
		this.camHUD = new FlxCamera();
		this.camOther = new FlxCamera();
		this.camVideo.bgColor = this.camHUD.bgColor = this.camOther.bgColor = 0;
		FlxG.cameras.list.length = 0;
		FlxG.cameras.defaults.length = 0;
		FlxG.cameras.add(this.camFX, false);
		FlxG.cameras.add(this.camGame, true);
		FlxG.cameras.add(this.camVideo, false);
		FlxG.cameras.add(this.camHUD, false);
		FlxG.cameras.add(this.camOther, false);
		this.camGame.bgColor = 0;
		this.camFX.bgColor = 0xff000000 | 0;

		Conductor._baseBpm = SONG.bpm;
		Conductor.mapBPMChanges(SONG);
		Conductor.set_bpm(SONG.bpm);
		Conductor.songPosition = -5000;

		// stage
		this.curStage = SONG.stage || 'stage';
		const stageData = (await Paths.json(`stages/${this.curStage}.json`)) || { defaultZoom: 0.9, boyfriend: [770, 100], girlfriend: [400, 130], opponent: [100, 100], hide_girlfriend: false, camera_boyfriend: [0, 0], camera_opponent: [0, 0], camera_girlfriend: [0, 0], camera_speed: 1 };
		this.stageData = stageData;
		this.defaultCamZoom = stageData.defaultZoom ?? 0.9;
		this.isPixelStage = !!stageData.isPixelStage;
		this.BF_X = stageData.boyfriend[0]; this.BF_Y = stageData.boyfriend[1];
		this.GF_X = stageData.girlfriend[0]; this.GF_Y = stageData.girlfriend[1];
		this.DAD_X = stageData.opponent[0]; this.DAD_Y = stageData.opponent[1];
		if (stageData.camera_speed != null) this.cameraSpeed = stageData.camera_speed;
		this.boyfriendCameraOffset = stageData.camera_boyfriend || [0, 0];
		this.opponentCameraOffset = stageData.camera_opponent || [0, 0];
		this.girlfriendCameraOffset = stageData.camera_girlfriend || [0, 0];

		this.boyfriendGroup = new FlxSpriteGroup(this.BF_X, this.BF_Y);
		this.dadGroup = new FlxSpriteGroup(this.DAD_X, this.DAD_Y);
		this.gfGroup = new FlxSpriteGroup(this.GF_X, this.GF_Y);
		this.add(this.gfGroup);
		this.add(this.dadGroup);
		this.add(this.boyfriendGroup);

		// HUD groups
		this.comboGroup = new FlxSpriteGroup();
		this.uiGroup = new FlxSpriteGroup();
		this.noteGroup = new FlxCamGroup();
		this.add(this.comboGroup);
		this.add(this.uiGroup);
		this.add(this.noteGroup);
		this.strumLineNotes = new FlxCamGroup();
		this.opponentStrums = new FlxGroup();
		this.playerStrums = new FlxGroup();
		this._grpNoteSplashes = new FlxCamGroup();
		this.notes = new FlxCamGroup();
		this.noteGroup.add(this.strumLineNotes);
		this.noteGroup.add(this._grpNoteSplashes);
		this.noteGroup.add(this.notes);
		this.noteGroup.cameras = [this.camHUD];
		this.uiGroup.cameras = [this.camHUD];
		this.comboGroup.cameras = [this.camHUD];

		this.camFollow = new FlxObject(0, 0, 1, 1);
		this.camGame.follow(this.camFollow, 0, 0);
		this.camGame.zoom = this.defaultCamZoom;

		// preload note skins & splash
		this.noteSkinTex = SONG.arrowSkin && SONG.arrowSkin.length ? SONG.arrowSkin : 'noteSkins/NOTE_assets';
		for (const t of new Set([this.noteSkinTex, 'noteSkins/NOTE_assets'])) noteSkinCache.set(t, await loadNoteSkin(t));
		this.splashSkin = SONG.splashSkin && SONG.splashSkin.length ? SONG.splashSkin : 'noteSplashes/noteSplashes';

		// audio
		const songName = SONG.song;
		this._loadingText = 'audio';
		const [inst, vocP, vocO, vocOld] = await Promise.all([
			loadAudio(Paths.P.inst(songName, this.songPostfix)).then((b) => b || loadAudio(Paths.P.inst(songName))),
			loadAudio(Paths.P.voices(songName, '-Player', this.songPostfix)).then((b) => b || loadAudio(Paths.P.voices(songName, '-Player'))),
			loadAudio(Paths.P.voices(songName, '-Opponent', this.songPostfix)).then((b) => b || loadAudio(Paths.P.voices(songName, '-Opponent'))),
			loadAudio(Paths.P.voices(songName, '', this.songPostfix)),
		]);
		this.inst = new FlxSound(inst);
		this.vocals = new FlxSound(vocP || vocOld);
		this.opponentVocals = new FlxSound(vocO);
		for (const s of [this.inst, this.vocals, this.opponentVocals]) { s.persist = false; FlxG.sound.list.add(s); }

		// global/stage scripts
		this.setLuaGlobalsBase();
		for (const f of Paths.listDir('scripts', '')) {
			if (f.endsWith('.lua')) await this.startLua('scripts/' + f);
			else if (f.endsWith('.hx')) await this.startHx('scripts/' + f);
		}
		await this.startLuasNamed(`stages/${this.curStage}`);

		// characters
		const gfVersion = SONG.gfVersion || SONG.player3 || 'gf';
		if (!stageData.hide_girlfriend) {
			this.gf = await this.makeChar(gfVersion, 2);
			this.gfGroup.scrollFactor.set(0.95, 0.95);
			this.gf.scrollFactor.set(0.95, 0.95);
			this.gfGroup.add(this.gf);
			this.gfMap.set(gfVersion, this.gf);
		}
		this.dad = await this.makeChar(SONG.player2, 1);
		this.dadGroup.add(this.dad);
		this.dadMap.set(SONG.player2, this.dad);
		this.boyfriend = await this.makeChar(SONG.player1, 0);
		this.boyfriendGroup.add(this.boyfriend);
		this.boyfriendMap.set(SONG.player1, this.boyfriend);
		if (this.gf && this.dad.curCharacter.startsWith('gf')) { this.dad.setPosition(this.GF_X, this.GF_Y); this.gf.visible = false; }

		// HUD
		this.setupHUD();

		this.generateSong();
		// preload characters used by Change Character events
		const toAdd = new Map();
		for (const ev of this.eventNotes) if (ev.event === 'Change Character') {
			let t = ev.value1.toLowerCase().trim();
			const type = t === 'gf' || t === 'girlfriend' || t === '2' ? 2 : t === 'dad' || t === 'opponent' || t === '1' ? 1 : 0;
			toAdd.set(type + ':' + ev.value2, [ev.value2, type]);
		}
		for (const [, [n, t]] of toAdd) await this.addCharacterToList(n, t);

		// splash preload
		const splash = new NoteSplash();
		this._splashOk = await splash.loadSkin(this.splashSkin);
		if (!this._splashOk) this._splashOk = await splash.loadSkin('noteSplashes/noteSplashes');
		this._splashTemplate = splash;
		splash.kill();
		splash.alpha = 0.00001;
		this._grpNoteSplashes.add(splash);

		// custom events & note types
		const evNames = new Set(this.eventNotes.map((e) => e.event));
		for (const e of evNames) await this.startLuasNamed('custom_events/' + e);
		const ntNames = new Set(this.unspawnNotes.map((n) => n.noteType).filter(Boolean));
		for (const n of ntNames) await this.startLuasNamed('custom_notetypes/' + n);

		// song scripts
		for (const f of Paths.listDir(`data/${Paths.formatSong(songName)}`, '')) {
			if (f.endsWith('.lua')) await this.startLua(`data/${Paths.formatSong(songName)}/${f}`);
			else if (f.endsWith('.hx')) await this.startHx(`data/${Paths.formatSong(songName)}/${f}`);
		}

		// precache common assets used by scripts
		await Promise.all(['ready', 'set', 'go', 'sick', 'good', 'bad', 'shit', 'combo', ...Array.from({ length: 10 }, (_, i) => 'num' + i)].map((k) => Paths.preloadImage(k)));

		this.songSpeed = SONG.speed * ClientPrefs.getGameplaySetting('scrollspeed', 1);
		this.startCallbacks();
		this.moveCameraSection();
		this.camGame.snapToTarget();
		this.callOnScripts('onCreatePost');
		this.cachePopUpScore();
		this.startCountdown();
		this.recalculateRating();

		this._keyHandler = (type, key) => this.onKeyEvent(type, key);
		FlxG.keys.listeners.push(this._keyHandler);
	}

	async makeChar(name, type) {
		const isPlayer = type === 0;
		const c = new Character(0, 0, name, isPlayer);
		await c.load();
		c.x += c.positionArray[0];
		c.y += c.positionArray[1];
		await this.startLuasNamed('characters/' + name);
		return c;
	}
	async addCharacterToList(name, type) {
		const map = type === 0 ? this.boyfriendMap : type === 1 ? this.dadMap : this.gfMap;
		const group = type === 0 ? this.boyfriendGroup : type === 1 ? this.dadGroup : this.gfGroup;
		if (map.has(name)) return;
		const c = await this.makeChar(name, type);
		if (type === 2) c.scrollFactor.set(0.95, 0.95);
		map.set(name, c);
		group.add(c);
		c.alpha = 0.00001;
	}

	setupHUD() {
		const down = ClientPrefs.data.downScroll;
		this.healthBar = new Bar(0, FlxG.height * (!down ? 0.89 : 0.11), 'healthBar', () => this.health, 0, 2);
		this.healthBar.leftToRight = false;
		this.healthBar._ready.then(() => { this.healthBar.screenCenter(1); this.reloadHealthBarColors(); });
		this.healthBar.scrollFactor.set();
		this.healthBar.visible = !ClientPrefs.data.hideHud;
		this.healthBar.alpha = ClientPrefs.data.healthBarAlpha;
		this.uiGroup.add(this.healthBar);
		this.iconP1 = new HealthIcon(this.boyfriend.healthIcon, true);
		this.iconP1.y = this.healthBar.y - 75;
		this.iconP2 = new HealthIcon(this.dad.healthIcon, false);
		this.iconP2.y = this.healthBar.y - 75;
		for (const i of [this.iconP1, this.iconP2]) { i.visible = !ClientPrefs.data.hideHud; i.alpha = ClientPrefs.data.healthBarAlpha; this.uiGroup.add(i); }
		this.scoreTxt = new FlxText(0, this.healthBar.y + 40, FlxG.width, '', 20);
		this.scoreTxt.setFormat('vcr.ttf', 20, 0xffffffff, 'center', 'outline', 0xff000000);
		this.scoreTxt.scrollFactor.set();
		this.scoreTxt.borderSize = 1.25;
		this.scoreTxt.visible = !ClientPrefs.data.hideHud;
		this.uiGroup.add(this.scoreTxt);
		this.botplayTxt = new FlxText(400, this.healthBar.y - 90, FlxG.width - 800, 'BOTPLAY', 32);
		this.botplayTxt.setFormat('vcr.ttf', 32, 0xffffffff, 'center', 'outline', 0xff000000);
		this.botplayTxt.visible = false;
		this.uiGroup.add(this.botplayTxt);
		this.timeTxt = new FlxText(42 + FlxG.width / 2 - 248, 19, 400, '', 32);
		this.timeTxt.setFormat('vcr.ttf', 32, 0xffffffff, 'center', 'outline', 0xff000000);
		this.timeTxt.scrollFactor.set();
		this.timeTxt.alpha = 0;
		this.timeTxt.borderSize = 2;
		if (down) this.timeTxt.y = FlxG.height - 44;
		this.timeBar = new Bar(0, this.timeTxt.y + this.timeTxt.height / 4, 'timeBar', () => this.songPercent || 0, 0, 1);
		this.timeBar._ready.then(() => { this.timeBar.screenCenter(1); this.timeBar.setColors(0xffffffff, 0xff000000); });
		this.timeBar.scrollFactor.set();
		this.timeBar.alpha = 0;
		this.timeBarBG = this.timeBar.bg;
		this.uiGroup.add(this.timeBar);
		this.uiGroup.add(this.timeTxt);
	}
	reloadHealthBarColors() {
		const c = (a) => FlxColor.fromRGB(a[0], a[1], a[2]);
		this.healthBar.setColors(c(this.dad.healthColorArray), c(this.boyfriend.healthColorArray));
	}

	// ---------------------------------------------------------- scripts
	async startLuasNamed(base) {
		if (Paths.exists(base + '.lua')) await this.startLua(base + '.lua');
		if (Paths.exists(base + '.hx')) await this.startHx(base + '.hx');
	}
	async startLua(path) {
		if (this.luaArray.some((l) => l.scriptName.toLowerCase() === path.toLowerCase())) return null;
		const code = await Paths.text(path);
		if (code == null) return null;
		const s = new LuaScript(this, path);
		this.luaArray.push(s);
		try {
			await s.init(code);
		} catch (e) {
			console.error('[lua] ' + path, e);
		}
		return s;
	}
	async startHx(path) {
		if (this.hscriptArray.some((l) => l.scriptName.toLowerCase() === path.toLowerCase())) return null;
		const code = await Paths.text(path);
		if (code == null) return null;
		const s = new HxScript(this, path);
		this.hscriptArray.push(s);
		s.init(code);
		return s;
	}
	callOnScripts(name, args = [], ignoreStops = false, exclusions = [], excludeValues = []) {
		let r = this.callOnLuas(name, args, ignoreStops, exclusions, excludeValues);
		if (r !== FUNC.Stop && r !== FUNC.StopAll && r !== FUNC.StopHScript) {
			const r2 = this.callOnHScript(name, args, ignoreStops, exclusions, excludeValues);
			if (r2 != null && r2 !== FUNC.Continue) r = r2;
		}
		return r;
	}
	callOnLuas(name, args = [], ignoreStops = false, exclusions = [], excludeValues = []) {
		let ret = FUNC.Continue;
		for (const s of this.luaArray.slice()) {
			if (s.closed || exclusions.includes(s.scriptName)) continue;
			const r = s.call(name, args);
			if ((r === FUNC.StopLua || r === FUNC.StopAll) && !excludeValues.includes(r) && !ignoreStops) { ret = r; break; }
			if (r != null && !excludeValues.includes(r)) ret = r;
		}
		this.luaArray = this.luaArray.filter((s) => !s.closed);
		return ret;
	}
	callOnHScript(name, args = [], ignoreStops = false, exclusions = [], excludeValues = []) {
		let ret = FUNC.Continue;
		for (const s of this.hscriptArray.slice()) {
			if (s.closed || exclusions.includes(s.scriptName)) continue;
			const r = s.call(name, args);
			if ((r === FUNC.StopHScript || r === FUNC.StopAll) && !excludeValues.includes(r) && !ignoreStops) { ret = r; break; }
			if (r != null && !excludeValues.includes(r)) ret = r;
		}
		return ret;
	}
	setOnScripts(name, v) { this.setOnLuas(name, v); this.setOnHScript(name, v); }
	setOnLuas(name, v) { for (const s of this.luaArray) s.set(name, v); }
	setOnHScript(name, v) { for (const s of this.hscriptArray) s.set(name, v); }
	getLuaObject(tag) { return this.variables.get(tag) ?? null; }

	setLuaGlobalsBase() {
		// values every new Lua script receives (see LuaScript.init)
	}
	startCallbacks() {}

	// ---------------------------------------------------------- song generation
	generateSong() {
		const SONG = this.SONG;
		this.songSpeedType = ClientPrefs.getGameplaySetting('scrolltype', 'multiplicative');
		let bpm = SONG.bpm;
		let last = null;
		const tex = this.noteSkinTex;
		const legacy = !(SONG.format && String(SONG.format).startsWith('psych_v1'));
		for (const section of SONG.notes) {
			if (section.changeBPM) bpm = section.bpm;
			const stepCrochet = ((60 / bpm) * 1000) / 4;
			for (const n of section.sectionNotes || []) {
				if (n[1] < 0) {
					// legacy event inside notes
					this.pushEvent(n[0], n[2], n[3], n[4]);
					continue;
				}
				const strumTime = n[0];
				const data = Math.floor(n[1] % 4);
				let gottaHit = legacy ? section.mustHitSection : n[1] < 4;
				if (legacy && n[1] > 3) gottaHit = !section.mustHitSection;
				const note = new Note(strumTime, data, last, false, tex);
				note.mustPress = gottaHit;
				note.sustainLength = n[2] || 0;
				note.gfNote = !!(section.gfSection && (legacy ? (gottaHit === section.mustHitSection) : n[1] < 4));
				note.noteType = typeof n[3] === 'string' ? n[3] : '';
				note.scrollFactor.set();
				Conductor.stepCrochet = stepCrochet;
				note.setup(this._songSpeedFromChart());
				this.unspawnNotes.push(note);
				last = note;
				const sus = note.sustainLength / stepCrochet;
				const floorSus = Math.floor(sus);
				if (floorSus > 0) {
					for (let i = 0; i <= floorSus; i++) {
						const sn = new Note(strumTime + stepCrochet * i, data, last, true, tex);
						sn.mustPress = gottaHit;
						sn.gfNote = note.gfNote;
						sn.noteType = note.noteType;
						sn.scrollFactor.set();
						sn.parent = note;
						sn.setup(this._songSpeedFromChart());
						note.tail.push(sn);
						this.unspawnNotes.push(sn);
						last = sn;
					}
				}
			}
		}
		Conductor.set_bpm(SONG.bpm);
		for (const ev of SONG.events || []) for (const e of ev[1]) this.pushEvent(ev[0], e[0], e[1], e[2]);
		this.unspawnNotes.sort((a, b) => a.strumTime - b.strumTime);
		this.eventNotes.sort((a, b) => a.strumTime - b.strumTime);
		this.generatedMusic = true;
	}
	_songSpeedFromChart() { return this.SONG.speed * ClientPrefs.getGameplaySetting('scrollspeed', 1); }
	pushEvent(time, name, v1, v2) {
		const e = { strumTime: time + ClientPrefs.data.noteOffset, event: name, value1: v1 == null ? '' : String(v1), value2: v2 == null ? '' : String(v2) };
		this.eventNotes.push(e);
	}

	// ---------------------------------------------------------- countdown / song
	generateStaticArrows(player) {
		const mid = ClientPrefs.data.middleScroll;
		const x = mid ? -278 : 42;
		const y = ClientPrefs.data.downScroll ? FlxG.height - 150 : 50;
		for (let i = 0; i < 4; i++) {
			let target = 1;
			if (player < 1) { if (!ClientPrefs.data.opponentStrums) target = 0; else if (mid) target = 0.35; }
			const s = new StrumNote(x, y, i, player);
			s.downScroll = ClientPrefs.data.downScroll;
			s._texture = this.noteSkinTex;
			s._atlas = noteSkinCache.get(this.noteSkinTex);
			s._atlasKey = this.noteSkinTex;
			s.reloadNote();
			s.playAnim('static');
			if (!this.isStoryMode && !this.skipArrowStartTween) {
				s.y -= 10;
				s.alpha = 0;
				FlxTween.tween(s, { y: s.y + 10, alpha: target }, 1, { ease: FlxEase.circOut, startDelay: 0.5 + 0.2 * i });
			} else s.alpha = target;
			if (player === 1) this.playerStrums.add(s);
			else {
				if (mid) { s.x += 310; if (i > 1) s.x += FlxG.width / 2 + 25; }
				this.opponentStrums.add(s);
			}
			this.strumLineNotes.add(s);
			s.playerPosition();
		}
	}
	startCountdown() {
		if (this.startedCountdown) { this.callOnScripts('onStartCountdown'); return false; }
		this.inCutscene = false;
		const ret = this.callOnScripts('onStartCountdown', [], true);
		if (ret === FUNC.Stop) return false;
		if (this.skipCountdown || this.startOnTime > 0) this.skipArrowStartTween = true;
		if (!this.strumLineNotes.length) {
			this.generateStaticArrows(0);
			this.generateStaticArrows(1);
		}
		for (let i = 0; i < this.playerStrums.length; i++) {
			this.setOnScripts('defaultPlayerStrumX' + i, this.playerStrums.members[i].x);
			this.setOnScripts('defaultPlayerStrumY' + i, this.playerStrums.members[i].y);
		}
		for (let i = 0; i < this.opponentStrums.length; i++) {
			this.setOnScripts('defaultOpponentStrumX' + i, this.opponentStrums.members[i].x);
			this.setOnScripts('defaultOpponentStrumY' + i, this.opponentStrums.members[i].y);
		}
		this.startedCountdown = true;
		this.startingSong = true;
		Conductor.songPosition = -Conductor.crochet * 5 + Conductor.offset;
		this.setOnScripts('startedCountdown', true);
		this.callOnScripts('onCountdownStarted');
		if (this.startOnTime > 0) {
			this.clearNotesBefore(this.startOnTime);
			this.setSongTime(this.startOnTime - 350);
			return true;
		} else if (this.skipCountdown) {
			this.setSongTime(0);
			return true;
		}
		this.moveCameraSection();
		let counter = 0;
		this.startTimer = new FlxTimer().start(Conductor.crochet / 1000 / this.playbackRate, (tmr) => {
			this.characterBopper(tmr.loopsLeft);
			const sfx = this.introSoundsSuffix;
			switch (counter) {
				case 0: FlxG.sound.play(Paths.P.sound('intro3' + sfx), 0.6); break;
				case 1: this.countdownReady = this.createCountdownSprite('ready'); FlxG.sound.play(Paths.P.sound('intro2' + sfx), 0.6); break;
				case 2: this.countdownSet = this.createCountdownSprite('set'); FlxG.sound.play(Paths.P.sound('intro1' + sfx), 0.6); break;
				case 3: this.countdownGo = this.createCountdownSprite('go'); FlxG.sound.play(Paths.P.sound('introGo' + sfx), 0.6); break;
			}
			this.callOnLuas('onCountdownTick', [counter]);
			this.callOnHScript('onCountdownTick', [counter, counter]);
			counter++;
		}, 5);
		return true;
	}
	createCountdownSprite(img) {
		const s = new FlxSprite(0, 0, img);
		s.cameras = [this.camHUD];
		s.scrollFactor.set();
		s.updateHitbox();
		s.screenCenter();
		s.antialiasing = ClientPrefs.data.antialiasing;
		this.insert(this.members.indexOf(this.noteGroup), s);
		FlxTween.tween(s, { alpha: 0 }, Conductor.crochet / 1000, { ease: FlxEase.cubeInOut, onComplete: () => { this.remove(s); s.destroy(); } });
		return s;
	}
	clearNotesBefore(time) {
		this.unspawnNotes = this.unspawnNotes.filter((n) => n.strumTime - 350 >= time);
		for (const n of this.notes.members.slice()) if (n.strumTime - 350 < time) this.invalidateNote(n);
	}
	setSongTime(time) {
		if (time < 0) time = 0;
		for (const s of [this.inst, this.vocals, this.opponentVocals]) { s.pause(); s.time = time; }
		if (!this.startingSong) this.playAllAudio(time);
		Conductor.songPosition = time;
	}
	playAllAudio(time) {
		const at = ctxNow() + 0.03;
		for (const s of [this.inst, this.vocals, this.opponentVocals]) {
			s.pitch = this.playbackRate;
			if (s.buffer) s.playAt(at, time);
		}
	}
	startSong() {
		this.startingSong = false;
		FlxG.sound.music = this.inst;
		this.inst.onComplete = () => this.finishSong();
		this.playAllAudio(Math.max(0, this.startOnTime - 500) + Conductor.offset);
		this.startOnTime = 0;
		this.songLength = this.inst.length;
		FlxTween.tween(this.timeBar, { alpha: 1 }, 0.5, { ease: FlxEase.circOut });
		FlxTween.tween(this.timeTxt, { alpha: 1 }, 0.5, { ease: FlxEase.circOut });
		this.setOnScripts('songLength', this.songLength);
		this.callOnScripts('onSongStart');
	}
	finishSong() {
		this.updateTime = false;
		for (const s of [this.inst, this.vocals, this.opponentVocals]) { s.volume = 0; s.pause(); }
		this.endSong();
	}
	endSong() {
		if (!this.startingSong) {
			for (const n of this.notes.members) if (n.strumTime < this.songLength - Conductor.safeZoneOffset) this.health -= 0.05 * this.healthLoss;
			for (const n of this.unspawnNotes) if (n.strumTime < this.songLength - Conductor.safeZoneOffset) this.health -= 0.05 * this.healthLoss;
			if (this.doDeathCheck()) return false;
		}
		this.timeBar.visible = false;
		this.timeTxt.visible = false;
		this.canPause = false;
		this.endingSong = true;
		this.camZooming = false;
		this.updateTime = false;
		this.setOnScripts('inGameOver', false);
		const ret = this.callOnScripts('onEndSong', [], true);
		if (ret !== FUNC.Stop && !this.transitioning) {
			this.transitioning = true;
			PlayState.checkpointTime = 0;
			PlayState.deathCounter = 0;
			this.exitToMenu();
		}
		return true;
	}
	exitToMenu() {
		import('./menu.js').then((m) => FlxG.game.switchState(new m.MenuState()));
	}
	restartSong() {
		const opts = this.opts;
		FlxG.game.switchState(new PlayState(opts));
	}

	// ---------------------------------------------------------- update
	update(dt) {
		if (!this.SONG) return;
		this.callOnScripts('onUpdate', [dt]);
		if (!this.inCutscene && !this.paused) this.camGame.followLerp = Math.min(1, 0.04 * this.cameraSpeed * this.playbackRate);
		else this.camGame.followLerp = 0;

		// conductor
		if (this.startingSong) {
			if (this.startedCountdown && !this.paused) {
				Conductor.songPosition += dt * 1000 * this.playbackRate;
				if (Conductor.songPosition >= Conductor.offset) this.startSong();
			}
		} else if (!this.paused && this.inst.playing) {
			Conductor.songPosition = this.inst.time + Conductor.offset;
		} else if (!this.paused && !this.endingSong && this.updateTime) {
			Conductor.songPosition += dt * 1000 * this.playbackRate;
		}
		this.updateCurStep();

		super.update(dt);

		this.setOnScripts('curDecStep', this.curDecStep);
		this.setOnScripts('curDecBeat', this.curDecBeat);

		// icons
		if (this.healthBar) {
			const mult = FlxMath.lerp(1, this.iconP1.scale.x, Math.exp(-dt * 9 * this.playbackRate));
			this.iconP1.scale.set(mult, mult);
			this.iconP1.updateHitbox();
			const mult2 = FlxMath.lerp(1, this.iconP2.scale.x, Math.exp(-dt * 9 * this.playbackRate));
			this.iconP2.scale.set(mult2, mult2);
			this.iconP2.updateHitbox();
			const center = this.healthBar.barCenter;
			this.iconP1.x = center + (150 * this.iconP1.scale.x - 150) / 2 - 26;
			this.iconP2.x = center - (150 * this.iconP2.scale.x) / 2 - 26 * 2;
			this.iconP1.y = this.healthBar.y - 75;
			this.iconP2.y = this.healthBar.y - 75;
			const pct = this.healthBar.percent;
			this.iconP1.animation.curAnim && (this.iconP1.animation.curAnim.curFrame = pct < 20 ? 1 : 0);
			this.iconP2.animation.curAnim && (this.iconP2.animation.curAnim.curFrame = pct > 80 ? 1 : 0);
			this.iconP1.animation._sync();
			this.iconP2.animation._sync();
		}
		if (this.health > 2) this.health = 2;

		if (!this.startingSong && !this.paused && this.updateTime && this.songLength > 0) {
			const cur = Math.max(0, Conductor.songPosition - ClientPrefs.data.noteOffset);
			this.songPercent = cur / this.songLength;
			const secs = Math.max(0, Math.floor((this.songLength - cur) / 1000));
			this.timeTxt.text = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
		}

		if (this.camZooming) {
			const k = Math.exp(-dt * 3.125 * this.camZoomingDecay * this.playbackRate);
			this.camGame.zoom = FlxMath.lerp(this.defaultCamZoom, this.camGame.zoom, k);
			this.camHUD.zoom = FlxMath.lerp(1, this.camHUD.zoom, k);
		}

		if (!ClientPrefs.data.noReset && controls.justPressed('reset') && this.canReset && !this.inCutscene && this.startedCountdown && !this.endingSong) this.health = 0;
		this.doDeathCheck();

		// spawn notes
		if (this.unspawnNotes.length) {
			let time = this.spawnTime * this.playbackRate;
			if (this.songSpeed < 1) time /= this.songSpeed;
			while (this.unspawnNotes.length && this.unspawnNotes[0].strumTime - Conductor.songPosition < time) {
				const n = this.unspawnNotes.shift();
				this.notes.insert(0, n);
				n.spawned = true;
				this.callOnLuas('onSpawnNote', [this.notes.members.indexOf(n), n.noteData, n.noteType, n.isSustainNote, n.strumTime]);
				this.callOnHScript('onSpawnNote', [n]);
			}
		}

		if (this.generatedMusic) {
			if (!this.inCutscene) {
				if (!this.cpuControlled) this.keysCheck();
				else this.playerDance();
				if (this.notes.length) {
					if (this.startedCountdown) {
						const fakeCrochet = (60 / this.SONG.bpm) * 1000;
						for (const n of this.notes.members.slice()) {
							if (!n.exists || !n.alive) continue;
							const group = n.mustPress ? this.playerStrums : this.opponentStrums;
							const strum = group.members[n.noteData];
							if (!strum) continue;
							n.followStrumNote(strum, this.songSpeed / this.playbackRate);
							if (n.mustPress) {
								if (this.cpuControlled && !n.blockHit && n.canBeHit && (n.isSustainNote || n.strumTime <= Conductor.songPosition)) this.goodNoteHit(n);
							} else if (n.wasGoodHit && !n.hitByOpponent && !n.ignoreNote) this.opponentNoteHit(n);
							if (n.isSustainNote && strum.sustainReduce) n.clipToStrumNote(strum);
							if (Conductor.songPosition - n.strumTime > this.noteKillOffset) {
								if (n.mustPress && !this.cpuControlled && !n.ignoreNote && !this.endingSong && (n.tooLate || !n.wasGoodHit)) this.noteMiss(n);
								n.active = n.visible = false;
								this.invalidateNote(n);
							}
						}
					} else {
						for (const n of this.notes.members) { n.canBeHit = false; n.wasGoodHit = false; }
					}
				}
			}
			this.checkEventNote();
		}
		this.setOnScripts('cameraX', this.camFollow.x);
		this.setOnScripts('cameraY', this.camFollow.y);
		this.setOnScripts('botPlay', this.cpuControlled);
		this.callOnScripts('onUpdatePost', [dt]);
		this.luaArray = this.luaArray.filter((s) => !s.closed);
	}

	updateCurStep() {
		const old = this.curStep;
		const c = Conductor.getBPMFromSeconds(Conductor.songPosition);
		const shit = (Conductor.songPosition - ClientPrefs.data.noteOffset - c.songTime) / c.stepCrochet;
		this.curDecStep = c.stepTime + shit;
		this.curStep = c.stepTime + Math.floor(shit);
		this.curDecBeat = this.curDecStep / 4;
		this.curBeat = Math.floor(this.curStep / 4);
		if (old !== this.curStep) {
			// replay steps skipped by a slow frame so scripts' `curStep == N` checks still fire
			if (old < this.curStep && this.curStep - old <= 16) {
				const target = this.curStep;
				for (let s = Math.max(old + 1, 1); s < target; s++) {
					this.curStep = s;
					this.curBeat = Math.floor(s / 4);
					this.stepHit();
				}
				this.curStep = target;
				this.curBeat = Math.floor(target / 4);
			}
			if (this.curStep > 0) this.stepHit();
			if (old < this.curStep) this.updateSection();
			else this.rollbackSection();
		}
	}
	updateSection() {
		if (this.stepsToDo < 1) this.stepsToDo = Math.round(sectionBeats(this.SONG.notes[0]) * 4);
		while (this.curStep >= this.stepsToDo) {
			this.curSection++;
			this.stepsToDo += Math.round(sectionBeats(this.SONG.notes[this.curSection]) * 4);
			this.sectionHit();
		}
	}
	rollbackSection() {
		if (this.curStep < 0) return;
		const last = this.curSection;
		this.curSection = 0;
		this.stepsToDo = 0;
		for (let i = 0; i < this.SONG.notes.length; i++) {
			this.stepsToDo += Math.round(sectionBeats(this.SONG.notes[i]) * 4);
			if (this.stepsToDo > this.curStep) break;
			this.curSection++;
		}
		if (this.curSection > last) this.sectionHit();
	}
	stepHit() {
		if (this.curStep % 4 === 0) this.beatHit();
		if (this.curStep === this.lastStepHit) return;
		this.lastStepHit = this.curStep;
		this.setOnScripts('curStep', this.curStep);
		this.callOnScripts('onStepHit');
	}
	beatHit() {
		if (this.lastBeatHit >= this.curBeat) return;
		this.iconP1.scale.set(1.2, 1.2);
		this.iconP2.scale.set(1.2, 1.2);
		this.iconP1.updateHitbox();
		this.iconP2.updateHitbox();
		this.characterBopper(this.curBeat);
		this.lastBeatHit = this.curBeat;
		this.setOnScripts('curBeat', this.curBeat);
		this.callOnScripts('onBeatHit');
	}
	sectionHit() {
		const sec = this.SONG.notes[this.curSection];
		if (sec) {
			if (this.generatedMusic && !this.endingSong && !this.isCameraOnForcedPos) this.moveCameraSection();
			if (this.camZooming && this.camGame.zoom < 1.35 && ClientPrefs.data.camZooms) {
				this.camGame.zoom += 0.015 * this.camZoomingMult;
				this.camHUD.zoom += 0.03 * this.camZoomingMult;
			}
			if (sec.changeBPM) {
				Conductor.set_bpm(sec.bpm);
				this.setOnScripts('curBpm', Conductor.bpm);
				this.setOnScripts('crochet', Conductor.crochet);
				this.setOnScripts('stepCrochet', Conductor.stepCrochet);
			}
			this.setOnScripts('mustHitSection', !!sec.mustHitSection);
			this.setOnScripts('altAnim', !!sec.altAnim);
			this.setOnScripts('gfSection', !!sec.gfSection);
		}
		this.setOnScripts('curSection', this.curSection);
		this.callOnScripts('onSectionHit');
	}
	characterBopper(beat) {
		const ok = (c) => c && !c.getAnimationName().startsWith('sing') && !c.stunned;
		if (this.gf && beat % Math.round(this.gfSpeed * this.gf.danceEveryNumBeats) === 0 && ok(this.gf)) this.gf.dance();
		if (this.boyfriend && beat % this.boyfriend.danceEveryNumBeats === 0 && ok(this.boyfriend)) this.boyfriend.dance();
		if (this.dad && beat % this.dad.danceEveryNumBeats === 0 && ok(this.dad)) this.dad.dance();
	}

	// ---------------------------------------------------------- camera
	moveCameraSection(sec) {
		sec = sec ?? this.curSection;
		const s = this.SONG.notes[Math.max(0, sec)];
		if (!s) return;
		if (this.gf && s.gfSection) {
			this.moveCameraToGirlfriend();
			this.callOnScripts('onMoveCamera', ['gf']);
			return;
		}
		const isDad = !s.mustHitSection;
		this.moveCamera(isDad);
		this.callOnScripts('onMoveCamera', [isDad ? 'dad' : 'boyfriend']);
	}
	moveCameraToGirlfriend() {
		const m = this.gf.getMidpoint();
		this.camFollow.setPosition(m.x, m.y);
		this.camFollow.x += this.gf.cameraPosition[0] + this.girlfriendCameraOffset[0];
		this.camFollow.y += this.gf.cameraPosition[1] + this.girlfriendCameraOffset[1];
	}
	moveCamera(isDad) {
		if (isDad) {
			if (!this.dad) return;
			const m = this.dad.getMidpoint();
			this.camFollow.setPosition(m.x + 150, m.y - 100);
			this.camFollow.x += this.dad.cameraPosition[0] + this.opponentCameraOffset[0];
			this.camFollow.y += this.dad.cameraPosition[1] + this.opponentCameraOffset[1];
		} else {
			if (!this.boyfriend) return;
			const m = this.boyfriend.getMidpoint();
			this.camFollow.setPosition(m.x - 100, m.y - 100);
			this.camFollow.x -= this.boyfriend.cameraPosition[0] - this.boyfriendCameraOffset[0];
			this.camFollow.y += this.boyfriend.cameraPosition[1] + this.boyfriendCameraOffset[1];
		}
	}

	// ---------------------------------------------------------- events
	checkEventNote() {
		while (this.eventNotes.length) {
			const e = this.eventNotes[0];
			let lead = e._early || 0;
			if (Conductor.songPosition < e.strumTime - lead) break;
			this.eventNotes.shift();
			this.triggerEvent(e.event, e.value1, e.value2, e.strumTime);
		}
	}
	triggerEvent(name, value1 = '', value2 = '', strumTime) {
		value1 = value1 == null ? '' : String(value1);
		value2 = value2 == null ? '' : String(value2);
		strumTime = strumTime ?? Conductor.songPosition;
		const fl1 = value1.trim() === '' || isNaN(parseFloat(value1)) ? null : parseFloat(value1);
		const fl2 = value2.trim() === '' || isNaN(parseFloat(value2)) ? null : parseFloat(value2);
		const charOf = (v) => {
			switch (v.toLowerCase().trim()) {
				case 'bf': case 'boyfriend': case '0': return this.boyfriend;
				case 'gf': case 'girlfriend': case '2': return this.gf;
				default: return this.dad;
			}
		};
		switch (name) {
			case 'Hey!': {
				const v = value1.toLowerCase().trim();
				const t = fl2 ?? 0.6;
				if (v !== 'bf' && v !== 'boyfriend' && v !== '0' && this.gf) { this.gf.playAnim('cheer', true); this.gf.specialAnim = true; this.gf.heyTimer = t; }
				if (v !== 'gf' && v !== 'girlfriend' && v !== '1') { this.boyfriend.playAnim('hey', true); this.boyfriend.specialAnim = true; this.boyfriend.heyTimer = t; }
				break;
			}
			case 'Set GF Speed': this.gfSpeed = Math.round(fl1 ?? 1) || 1; break;
			case 'Add Camera Zoom':
				if (ClientPrefs.data.camZooms && this.camGame.zoom < 1.35) {
					this.camGame.zoom += fl1 ?? 0.015;
					this.camHUD.zoom += fl2 ?? 0.03;
				}
				break;
			case 'Play Animation': {
				const c = charOf(value2);
				if (c) { c.playAnim(value1, true); c.specialAnim = true; }
				break;
			}
			case 'Camera Follow Pos':
				this.isCameraOnForcedPos = false;
				if (fl1 != null || fl2 != null) {
					this.isCameraOnForcedPos = true;
					this.camFollow.x = fl1 ?? 0;
					this.camFollow.y = fl2 ?? 0;
				}
				break;
			case 'Alt Idle Animation': {
				const c = charOf(value1);
				if (c) { c.idleSuffix = value2; c.recalculateDanceIdle(); }
				break;
			}
			case 'Screen Shake': {
				[[value1, this.camGame], [value2, this.camHUD]].forEach(([v, cam]) => {
					const sp = v.split(',');
					const d = parseFloat(sp[0]) || 0, i = parseFloat(sp[1]) || 0;
					if (d > 0 && i !== 0) cam.shake(i, d / this.playbackRate);
				});
				break;
			}
			case 'Change Character': {
				const t = value1.toLowerCase().trim();
				const type = t === 'gf' || t === 'girlfriend' || t === '2' ? 2 : t === 'dad' || t === 'opponent' || t === '1' ? 1 : (parseInt(t) || 0);
				this.changeCharacter(type, value2);
				break;
			}
			case 'Change Scroll Speed': {
				if (this.songSpeedType !== 'constant') {
					const nv = this.SONG.speed * ClientPrefs.getGameplaySetting('scrollspeed', 1) * (fl1 ?? 1);
					const d = fl2 ?? 0;
					if (this.songSpeedTween) this.songSpeedTween.cancel();
					if (d <= 0) this.songSpeed = nv;
					else this.songSpeedTween = FlxTween.tween(this, { songSpeed: nv }, d / this.playbackRate, { ease: FlxEase.linear, onComplete: () => (this.songSpeedTween = null) });
				}
				break;
			}
			case 'Set Property': {
				let v = value2.trim();
				if (v === 'true' || v === 'false') v = v === 'true';
				else if (fl2 != null) v = fl2;
				else v = value2;
				try { this._lua && this._lua.setProperty(value1, v); } catch (e) { console.warn('Set Property', e); }
				break;
			}
			case 'Play Sound': FlxG.sound.play(Paths.P.sound(value1), fl2 ?? 1); break;
		}
		this.setOnScripts('checkpointTime', PlayState.checkpointTime);
		this.callOnScripts('onEvent', [name, value1, value2, strumTime]);
	}
	changeCharacter(type, name) {
		const keepAlpha = (oldC, newC) => { const a = oldC.alpha; oldC.alpha = 0.00001; newC.alpha = a; };
		const go = () => {
			if (type === 0) {
				if (this.boyfriend.curCharacter !== name && this.boyfriendMap.has(name)) {
					const n = this.boyfriendMap.get(name);
					keepAlpha(this.boyfriend, n);
					this.boyfriend = n;
					this.iconP1.changeIcon(n.healthIcon);
				}
				this.setOnScripts('boyfriendName', this.boyfriend.curCharacter);
			} else if (type === 1) {
				if (this.dad.curCharacter !== name && this.dadMap.has(name)) {
					const wasGf = this.dad.curCharacter.startsWith('gf-') || this.dad.curCharacter === 'gf';
					const n = this.dadMap.get(name);
					keepAlpha(this.dad, n);
					this.dad = n;
					if (!n.curCharacter.startsWith('gf-') && n.curCharacter !== 'gf') { if (wasGf && this.gf) this.gf.visible = true; }
					else if (this.gf) this.gf.visible = false;
					this.iconP2.changeIcon(n.healthIcon);
				}
				this.setOnScripts('dadName', this.dad.curCharacter);
			} else if (type === 2 && this.gf) {
				if (this.gf.curCharacter !== name && this.gfMap.has(name)) {
					const n = this.gfMap.get(name);
					keepAlpha(this.gf, n);
					this.gf = n;
				}
				this.setOnScripts('gfName', this.gf.curCharacter);
			}
			this.reloadHealthBarColors();
		};
		const map = type === 0 ? this.boyfriendMap : type === 1 ? this.dadMap : this.gfMap;
		if (!map.has(name)) this.addCharacterToList(name, type).then(go);
		else go();
	}

	// ---------------------------------------------------------- input
	onKeyEvent(type, key) {
		if (this._destroyed || this.paused || this.isDead || this.subState) return;
		const idx = this.keysArray.findIndex((k) => CONTROLS[k].includes(key));
		if (idx < 0) return;
		if (type === 'down') this.keyPressed(idx);
		else this.keyReleased(idx);
	}
	keyPressed(key) {
		if (this.cpuControlled || this.paused || this.inCutscene || !this.generatedMusic || this.endingSong || (this.boyfriend && this.boyfriend.stunned)) return;
		if (this.callOnScripts('onKeyPressPre', [key]) === FUNC.Stop) return;
		const last = Conductor.songPosition;
		if (Conductor.songPosition >= 0 && this.inst.playing) Conductor.songPosition = this.inst.time + Conductor.offset;
		const cands = this.notes.members.filter((n) => n && n.alive && !this.strumsBlocked[n.noteData] && n.canBeHit && n.mustPress && !n.tooLate && !n.wasGoodHit && !n.blockHit && !n.isSustainNote && n.noteData === key);
		cands.sort((a, b) => (a.lowPriority && !b.lowPriority ? 1 : !a.lowPriority && b.lowPriority ? -1 : a.strumTime - b.strumTime));
		if (cands.length) {
			let n = cands[0];
			if (cands.length > 1) {
				const d = cands[1];
				if (Math.abs(d.strumTime - n.strumTime) < 1) this.invalidateNote(d);
				else if (d.strumTime < n.strumTime) n = d;
			}
			this.goodNoteHit(n);
		} else if (ClientPrefs.data.ghostTapping) this.callOnScripts('onGhostTap', [key]);
		else this.noteMissPress(key);
		this.keysPressed[key] = true;
		Conductor.songPosition = last;
		const spr = this.playerStrums.members[key];
		if (!this.strumsBlocked[key] && spr && spr.animation.curAnim && spr.animation.curAnim.name !== 'confirm') {
			spr.playAnim('pressed');
			spr.resetAnim = 0;
		}
		this.callOnScripts('onKeyPress', [key]);
	}
	keyReleased(key) {
		if (this.cpuControlled || !this.startedCountdown || this.paused) return;
		const spr = this.playerStrums.members[key];
		if (spr) { spr.playAnim('static'); spr.resetAnim = 0; }
		// guitar-hero sustains: releasing early drops the rest of the hold
		for (const n of this.notes.members) {
			if (n.mustPress && n.isSustainNote && n.noteData === key && n.parent && n.parent.wasGoodHit && !n.wasGoodHit && !n.tooLate && n.strumTime > Conductor.songPosition + Conductor.stepCrochet) {
				const parent = n.parent;
				if (!parent._dropped) { parent._dropped = true; this.noteMiss(n); }
				for (const t of parent.tail) if (!t.wasGoodHit) { t.ignoreNote = true; t.blockHit = true; t.multAlpha = 0.3; }
				break;
			}
		}
		this.callOnScripts('onKeyRelease', [key]);
	}
	keysCheck() {
		const hold = this.keysArray.map((k) => controls.pressed(k));
		if (this.startedCountdown && !this.inCutscene && !this.boyfriend.stunned && this.generatedMusic) {
			for (const n of this.notes.members) {
				if (n.alive && !this.strumsBlocked[n.noteData] && n.canBeHit && n.mustPress && !n.tooLate && !n.wasGoodHit && !n.blockHit && n.isSustainNote && hold[n.noteData] && !n.ignoreNote) this.goodNoteHit(n);
			}
			if (!hold.includes(true) || this.endingSong) this.playerDance();
		}
	}
	playerDance() {
		const a = this.boyfriend.getAnimationName();
		if (this.boyfriend.holdTimer > Conductor.stepCrochet * 0.0011 * this.boyfriend.singDuration && a.startsWith('sing') && !a.endsWith('miss')) this.boyfriend.dance();
	}

	// ---------------------------------------------------------- hit/miss
	goodNoteHit(note) {
		if (note.wasGoodHit) return;
		if (this.cpuControlled && note.ignoreNote) return;
		const ret = this.callOnLuas('goodNoteHitPre', [this.notes.members.indexOf(note), note.noteData, note.noteType, note.isSustainNote]);
		if (ret !== FUNC.Stop) this.callOnHScript('goodNoteHitPre', [note]);
		note.wasGoodHit = true;
		if (note.hitCausesMiss) {
			if (!note.noMissAnimation && note.noteType === 'Hurt Note' && this.boyfriend.animation.exists('hurt')) { this.boyfriend.playAnim('hurt', true); this.boyfriend.specialAnim = true; }
			this.noteMiss(note);
			if (!note.isSustainNote) this.invalidateNote(note);
			return;
		}
		if (!note.noAnimation) {
			const anim = this.singAnimations[note.noteData] + note.animSuffix;
			const c = note.gfNote ? this.gf : this.boyfriend;
			if (c) { c.playAnim(anim, true); c.holdTimer = 0; }
		}
		const spr = this.playerStrums.members[note.noteData];
		if (spr) {
			spr.playAnim('confirm', true);
			if (this.cpuControlled) spr.resetAnim = Conductor.stepCrochet * 1.25 / 1000 / this.playbackRate;
		}
		this.vocals.volume = 1;
		if (!note.isSustainNote) {
			this.combo++;
			if (this.combo > 9999) this.combo = 9999;
			this.popUpScore(note);
		}
		const gain = !(ClientPrefs.data.guitarHeroSustains && note.isSustainNote);
		if (gain) this.health += note.hitHealth * this.healthGain;
		const r = this.callOnLuas('goodNoteHit', [this.notes.members.indexOf(note), Math.round(Math.abs(note.noteData)), note.noteType, note.isSustainNote]);
		if (r !== FUNC.Stop && r !== FUNC.StopHScript && r !== FUNC.StopAll) this.callOnHScript('goodNoteHit', [note]);
		if (!note.isSustainNote) this.invalidateNote(note);
	}
	opponentNoteHit(note) {
		const ret = this.callOnLuas('opponentNoteHitPre', [this.notes.members.indexOf(note), Math.abs(note.noteData), note.noteType, note.isSustainNote]);
		if (ret !== FUNC.Stop) this.callOnHScript('opponentNoteHitPre', [note]);
		if (this.songName.toLowerCase() !== 'tutorial') this.camZooming = true;
		if (!note.noAnimation) {
			const sec = this.SONG.notes[this.curSection];
			let alt = sec && sec.altAnim && !sec.gfSection ? '-alt' : '';
			alt += note.animSuffix;
			const c = note.gfNote ? this.gf : this.dad;
			if (c) {
				let a = this.singAnimations[note.noteData] + alt;
				if (!c.animation.exists(a)) a = this.singAnimations[note.noteData];
				c.playAnim(a, true);
				c.holdTimer = 0;
			}
		}
		if (!this.opponentVocals.buffer) this.vocals.volume = 1;
		this.strumPlayAnim(true, note.noteData, (Conductor.stepCrochet * 1.25) / 1000 / this.playbackRate);
		note.hitByOpponent = true;
		const r = this.callOnLuas('opponentNoteHit', [this.notes.members.indexOf(note), Math.abs(note.noteData), note.noteType, note.isSustainNote]);
		if (r !== FUNC.Stop && r !== FUNC.StopHScript && r !== FUNC.StopAll) this.callOnHScript('opponentNoteHit', [note]);
		if (!note.isSustainNote) this.invalidateNote(note);
	}
	strumPlayAnim(isDad, id, time) {
		const s = (isDad ? this.opponentStrums : this.playerStrums).members[id];
		if (s) { s.playAnim('confirm', true); s.resetAnim = time; }
	}
	noteMiss(note) {
		for (const n of this.notes.members.slice()) if (n !== note && n.mustPress && n.noteData === note.noteData && n.isSustainNote === note.isSustainNote && Math.abs(n.strumTime - note.strumTime) < 1) this.invalidateNote(n);
		if (note.parent && note.isSustainNote) {
			if (note.parent._dropped && note !== note.parent.tail.find((t) => !t.wasGoodHit)) return;
		}
		this.noteMissCommon(note.noteData, note);
		const r = this.callOnLuas('noteMiss', [this.notes.members.indexOf(note), note.noteData, note.noteType, note.isSustainNote]);
		if (r !== FUNC.Stop && r !== FUNC.StopHScript && r !== FUNC.StopAll) this.callOnHScript('noteMiss', [note]);
	}
	noteMissPress(dir) {
		if (ClientPrefs.data.ghostTapping) return;
		this.noteMissCommon(dir);
		FlxG.sound.play(Paths.P.sound('missnote' + (1 + Math.floor(Math.random() * 3))), 0.1 + Math.random() * 0.1);
		this.callOnScripts('noteMissPress', [dir]);
	}
	noteMissCommon(dir, note) {
		let sub = this.missHealthOf(note);
		if (note && note.isSustainNote && note.parent && note.parent._missedOnce) sub = 0;
		if (note && note.parent) note.parent._missedOnce = true;
		if (this.instakillOnMiss) { this.vocals.volume = 0; this.opponentVocals.volume = 0; this.doDeathCheck(true); }
		this.health -= sub * this.healthLoss;
		this.combo = 0;
		if (!this.practiceMode) this.songScore -= 10;
		if (!this.endingSong) this.songMisses++;
		this.totalPlayed++;
		this.recalculateRating(true);
		const c = note && note.gfNote ? this.gf : this.boyfriend;
		if (c && !(note && note.noMissAnimation) && c.hasMissAnimations) {
			const a = this.singAnimations[dir] + 'miss' + (note ? note.animSuffix : '');
			c.playAnim(c.animation.exists(a) ? a : this.singAnimations[dir] + 'miss', true);
		}
		this.vocals.volume = 0;
	}
	missHealthOf(note) { return note ? note.missHealth : 0.05; }
	invalidateNote(n) {
		n.active = false;
		n.visible = false;
		n.alive = false;
		n.exists = false;
		this.notes.remove(n, true);
	}
	popUpScore(note) {
		const diff = Math.abs(note.strumTime - Conductor.songPosition + ClientPrefs.data.ratingOffset);
		let rating = this.ratingsData[this.ratingsData.length - 1];
		for (const r of this.ratingsData) if (r.hitWindow != null && diff <= r.hitWindow) { rating = r; break; }
		note.ratingMod = rating.ratingMod;
		if (!note.ratingDisabled) rating.hits++;
		note.rating = rating.name;
		this.totalNotesHit += rating.ratingMod;
		if (rating.noteSplash && !note.noteSplashData.disabled) this.spawnNoteSplashOnNote(note);
		if (!this.practiceMode && !this.cpuControlled) {
			this.songScore += rating.score;
			if (!note.ratingDisabled) { this.songHits++; this.totalPlayed++; this.recalculateRating(false); }
		}
		if (!this.showRating && !this.showComboNum && !this.showCombo) return;
		if (ClientPrefs.data.hideHud) return;
		const placement = FlxG.width * 0.35;
		const spr = new FlxSprite(0, 0, rating.image);
		spr.screenCenter();
		spr.x = placement - 40;
		spr.y -= 60;
		spr.acceleration.y = 550;
		spr.velocity.y -= 140 + Math.random() * 35;
		spr.velocity.x -= Math.random() * 10;
		spr.visible = this.showRating;
		spr.setGraphicSize(Math.floor(spr.width * 0.7));
		spr.updateHitbox();
		spr.antialiasing = ClientPrefs.data.antialiasing;
		this.comboGroup.add(spr);
		const toRemove = [spr];
		const s = String(this.combo).padStart(3, '0');
		if (this.showComboNum && (this.combo >= 10 || this.combo === 0 || true)) {
			[...s].forEach((d, i) => {
				const n = new FlxSprite(0, 0, 'num' + d);
				n.screenCenter();
				n.x = placement + 43 * i - 90;
				n.y += 80;
				n.setGraphicSize(Math.floor(n.width * 0.5));
				n.updateHitbox();
				n.acceleration.y = 200 + Math.random() * 100;
				n.velocity.y -= 140 + Math.random() * 20;
				n.velocity.x = -5 + Math.random() * 10;
				n.antialiasing = ClientPrefs.data.antialiasing;
				this.comboGroup.add(n);
				toRemove.push(n);
			});
		}
		for (const o of toRemove) {
			FlxTween.tween(o, { alpha: 0 }, 0.2 / this.playbackRate, {
				startDelay: Conductor.crochet * 0.001 / this.playbackRate,
				onComplete: () => { this.comboGroup.remove(o); o.destroy(); },
			});
		}
	}
	cachePopUpScore() {}
	spawnNoteSplashOnNote(note) {
		if (!this._splashOk) return;
		const strum = this.playerStrums.members[note.noteData];
		if (!strum) return;
		let s = this._grpNoteSplashes.members.find((m) => !m.alive && m instanceof NoteSplash);
		if (!s) {
			s = new NoteSplash();
			s.setFrames(this._splashTemplate.frames);
			s.config = this._splashTemplate.config;
			s.maxAnims = this._splashTemplate.maxAnims;
			for (const [k, a] of Object.entries(this._splashTemplate.animation._anims)) s.animation._anims[k] = Object.assign(Object.create(Object.getPrototypeOf(a)), a, { parent: s.animation });
			s.antialiasing = this._splashTemplate.antialiasing;
			this._grpNoteSplashes.add(s);
		}
		s.setupNoteSplash(strum.x, strum.y, note.noteData, note);
		s.alpha = ClientPrefs.data.splashAlpha;
	}
	recalculateRating(badHit = false) {
		this.setOnScripts('score', this.songScore);
		this.setOnScripts('misses', this.songMisses);
		this.setOnScripts('hits', this.songHits);
		this.setOnScripts('combo', this.combo);
		const ret = this.callOnScripts('onRecalculateRating', [], true);
		if (ret !== FUNC.Stop) {
			this.ratingName = '?';
			if (this.totalPlayed !== 0) {
				this.ratingPercent = Math.min(1, Math.max(0, this.totalNotesHit / this.totalPlayed));
				const stuff = [['You Suck!', 0.2], ['Shit', 0.4], ['Bad', 0.5], ['Bruh', 0.6], ['Meh', 0.69], ['Nice', 0.7], ['Good', 0.8], ['Great', 0.9], ['Sick!', 1], ['Perfect!!', 1]];
				this.ratingName = stuff[stuff.length - 1][0];
				if (this.ratingPercent < 1) for (const [n, p] of stuff) if (this.ratingPercent < p) { this.ratingName = n; break; }
			}
			const [sicks, goods, bads, shits] = this.ratingsData.map((r) => r.hits);
			this.ratingFC = '';
			if (this.songMisses === 0) {
				if (bads > 0 || shits > 0) this.ratingFC = 'FC';
				else if (goods > 0) this.ratingFC = 'GFC';
				else if (sicks > 0) this.ratingFC = 'SFC';
			} else this.ratingFC = this.songMisses < 10 ? 'SDCB' : 'Clear';
		}
		this.updateScore(badHit);
		this.setOnScripts('rating', this.ratingPercent);
		this.setOnScripts('ratingName', this.ratingName);
		this.setOnScripts('ratingFC', this.ratingFC);
		this.setOnScripts('totalPlayed', this.totalPlayed);
		this.setOnScripts('totalNotesHit', this.totalNotesHit);
	}
	updateScore(miss = false) {
		const ret = this.callOnScripts('preUpdateScore', [miss], true);
		if (ret === FUNC.Stop) return;
		const pct = CoolUtil.floorDecimal(this.ratingPercent * 100, 2);
		let str = this.ratingName;
		if (this.totalPlayed !== 0) str += ` (${pct}%) - ${this.ratingFC}`;
		this.scoreTxt.text = `Score: ${this.songScore} | Misses: ${this.songMisses} | Rating: ${str}`;
		this.callOnScripts('onUpdateScore', [miss]);
	}

	// ---------------------------------------------------------- death / pause
	doDeathCheck(skip = false) {
		if (((skip || this.health <= 0) && !this.practiceMode && !this.isDead) || false) {
			const ret = this.callOnScripts('onGameOver', [], true);
			if (ret !== FUNC.Stop) {
				if (!this.boyfriend) return false;
				this.boyfriend.stunned = true;
				PlayState.deathCounter++;
				this.paused = true;
				for (const s of [this.inst, this.vocals, this.opponentVocals]) s.stop();
				this.persistentUpdate = false;
				this.persistentDraw = false;
				for (const t of FlxTimer.globalManager.list.slice()) t.active = false;
				for (const t of FlxTween.globalManager.list.slice()) t.active = false;
				this.isDead = true;
				this.setOnScripts('inGameOver', true);
				this.openSubState(new GameOverSubstate(this));
				return true;
			}
		}
		return false;
	}
	pause() {
		if (!this.canPause || !this.startedCountdown || this.paused || this.isDead) return;
		const ret = this.callOnScripts('onPause', [], true);
		if (ret === FUNC.Stop) return;
		this.openPauseMenu();
	}
	openPauseMenu() {
		this.persistentUpdate = false;
		this.persistentDraw = true;
		this.paused = true;
		this.pauseAudio();
		this.openSubState(new PauseSubState(this));
	}
	pauseAudio() {
		for (const s of [this.inst, this.vocals, this.opponentVocals]) if (s.playing) s.pause();
		for (const t of FlxTimer.globalManager.list) if (!t.finished && t.active) { t.active = false; t._pausedByGame = true; }
		for (const t of FlxTween.globalManager.list) if (!t.finished && t.active) { t.active = false; t._pausedByGame = true; }
		for (const s of this.modchartSounds.values()) if (s.playing) { s.pause(); s._pausedByGame = true; }
		this.videosPaused = true;
		for (const s of this._videos || []) { const v = s.video; if (v && !v.paused) { v.pause(); v._pausedByGame = true; } }
	}
	resumeAudio() {
		if (!this.startingSong) {
			const t = Conductor.songPosition;
			this.playAllAudio(Math.max(0, t));
		}
		for (const t of FlxTimer.globalManager.list) if (t._pausedByGame) { t.active = true; t._pausedByGame = false; }
		for (const t of FlxTween.globalManager.list) if (t._pausedByGame) { t.active = true; t._pausedByGame = false; }
		for (const s of this.modchartSounds.values()) if (s._pausedByGame) { s.resume(); s._pausedByGame = false; }
		for (const s of this._videos || []) { const v = s.video; if (v && v._pausedByGame) { v._pausedByGame = false; v.play().catch(() => {}); } }
	}
	closeSubState() {
		super.closeSubState();
		if (this.paused && !this.isDead) {
			this.paused = false;
			this.persistentUpdate = true;
			this.resumeAudio();
			this.callOnScripts('onResume');
		}
	}
	tryUpdate(dt) {
		if (!this.subState && !this.paused && !this.isDead && this.SONG && controls.justPressed('pause') && !this._pauseHandledByScript()) this.pause();
		super.tryUpdate(dt);
	}
	_pauseHandledByScript() {
		// pauseScreen.hx opens its own custom substate on the pause key
		return this.hscriptArray.some((s) => !s.closed && s.scriptName.toLowerCase().includes('pausescreen'));
	}
	onFocusLost() { this.callOnScripts('onFocusLost'); }
	onFocus() { this.callOnScripts('onFocus'); }
	destroy() {
		this.callOnScripts('onDestroy');
		for (const s of this.luaArray) s.stop();
		for (const s of this.hscriptArray) s.stop();
		this.luaArray = [];
		this.hscriptArray = [];
		const i = FlxG.keys.listeners.indexOf(this._keyHandler);
		if (i >= 0) FlxG.keys.listeners.splice(i, 1);
		for (const v of this._videos || []) v.destroy();
		document.title = 'Vs Sonic';
		Lib.application.window.opacity = 1;
		FlxG.game.setFilters([]);
		FlxG.resizeGame(1280, 720);
		super.destroy();
		if (PlayState.instance === this) PlayState.instance = null;
	}

	// API for Lua add/insert
	addBehindGF(o) { return this.insert(this.members.indexOf(this.gfGroup), o); }
	addBehindBF(o) { return this.insert(this.members.indexOf(this.boyfriendGroup), o); }
	addBehindDad(o) { return this.insert(this.members.indexOf(this.dadGroup), o); }
}
PlayState.instance = null;
PlayState.deathCounter = 0;
PlayState.checkpointTime = 0;
PlayState.campaignMisses = 0;
PlayState.songVariation = null;
PlayState.isStoryMode = false;
PlayState.chartingMode = false;
PlayState.isPixelStage = false;
PlayState.daPixelZoom = 6;
PlayState.STRUM_X = 42;
PlayState.STRUM_X_MIDDLESCROLL = -278;
PlayState.getStageSizeScaleMode = () => 'stage';
PlayState.getRatioScaleMode = () => 'ratio';

function ctxNow() { return audioCtx.currentTime; }
window.__Conductor = Conductor;

// ------------------------------------------------------------------ Game over
export class GameOverSubstate extends FlxSubState {
	constructor(play) {
		super();
		this.play = play;
		GameOverSubstate.instance = this;
		this.isEnding = false;
		this.startedDeath = false;
		this.updateCamera = false;
	}
	get boyfriend() { return this._bf; }
	async create() {
		const play = this.play;
		window.__Conductor.songPosition = 0;
		let name = GameOverSubstate.characterName;
		if (!Paths.exists(`characters/${name}.json`)) name = Paths.exists('characters/bf-dead.json') ? 'bf-dead' : 'bf';
		const pbf = play.boyfriend;
		const sp = pbf.getScreenPosition();
		const bf = new Character(sp.x, sp.y, name, true);
		await bf.load();
		bf.x += bf.positionArray[0] - pbf.positionArray[0];
		bf.y += bf.positionArray[1] - pbf.positionArray[1];
		bf.skipDance = true;
		this._bf = bf;
		this.add(bf);
		FlxG.sound.play(Paths.P.sound(GameOverSubstate.deathSoundName));
		FlxG.camera.scroll.set();
		FlxG.camera.target = null;
		bf.playAnim('firstDeath');
		const m = bf.getGraphicMidpoint();
		this.camFollow = new FlxObject(m.x + bf.cameraPosition[0], m.y + bf.cameraPosition[1], 1, 1);
		FlxG.camera.focusOn(new FlxPoint(FlxG.camera.scroll.x + FlxG.camera.width / 2, FlxG.camera.scroll.y + FlxG.camera.height / 2));
		FlxG.camera.follow(this.camFollow, 0, 0);
		this.add(this.camFollow);
		play.setOnScripts('inGameOver', true);
		play.callOnScripts('onGameOverStart', []);
	}
	update(dt) {
		super.update(dt);
		const play = this.play;
		play.callOnScripts('onUpdate', [dt]);
		const bf = this._bf;
		if (!this.isEnding && controls.justPressed('accept')) this.endBullshit();
		if (!this.isEnding && controls.justPressed('back')) {
			play.callOnScripts('onGameOverConfirm', [false]);
			if (FlxG.sound.music) FlxG.sound.music.stop();
			PlayState.deathCounter = 0;
			PlayState.checkpointTime = 0;
			this.isEnding = true;
			play.exitToMenu();
			return;
		}
		if (bf && bf.animation.curAnim && bf.animation.curAnim.name === 'firstDeath') {
			if (bf.animation.curAnim.curFrame >= 12 && !this.updateCamera) { FlxG.camera.follow(this.camFollow, 0, 0.01); this.updateCamera = true; }
			if (bf.animation.curAnim.finished && !this.startedDeath) {
				this.startedDeath = true;
				bf.playAnim('deathLoop');
				FlxG.sound.playMusic(Paths.P.music(GameOverSubstate.loopSoundName), 1);
			}
		} else if (!bf && !this.startedDeath) {
			this.startedDeath = true;
			FlxG.sound.playMusic(Paths.P.music(GameOverSubstate.loopSoundName), 1);
		}
		if (this.updateCamera) FlxG.camera.followLerp = 0.6 / 60;
		play.callOnScripts('onUpdatePost', [dt]);
	}
	endBullshit() {
		if (this.isEnding) return;
		this.isEnding = true;
		if (this._bf) this._bf.playAnim('deathConfirm', true);
		if (FlxG.sound.music) FlxG.sound.music.stop();
		FlxG.sound.play(Paths.P.music(GameOverSubstate.endSoundName));
		new FlxTimer().start(0.7, () => {
			FlxG.camera.fade(0xff000000, 2, false, () => this.play.restartSong());
		});
		this.play.callOnScripts('onGameOverConfirm', [true]);
	}
}

// ------------------------------------------------------------------ Simple pause fallback
export class PauseSubState extends FlxSubState {
	constructor(play) { super(); this.play = play; this.sel = 0; this.items = ['Resume', 'Restart Song', 'Exit to menu']; }
	create() {
		const bg = new FlxSprite().makeGraphic(1, 1, 0xff000000);
		bg.scale.set(FlxG.width * 2, FlxG.height * 2);
		bg.updateHitbox();
		bg.alpha = 0.6;
		bg.scrollFactor.set();
		bg.cameras = [this.play.camOther];
		this.add(bg);
		this.texts = this.items.map((t, i) => {
			const tx = new FlxText(0, 250 + i * 80, FlxG.width, t, 48);
			tx.setFormat('vcr.ttf', 48, 0xffffffff, 'center', 'outline', 0xff000000);
			tx.cameras = [this.play.camOther];
			this.add(tx);
			return tx;
		});
		this.change(0);
	}
	change(d) {
		this.sel = (this.sel + d + this.items.length) % this.items.length;
		this.texts.forEach((t, i) => (t.alpha = i === this.sel ? 1 : 0.5));
	}
	update(dt) {
		super.update(dt);
		if (controls.justPressed('ui_up')) this.change(-1);
		if (controls.justPressed('ui_down')) this.change(1);
		if (controls.justPressed('back')) return this.close();
		if (controls.justPressed('accept')) {
			if (this.sel === 0) this.close();
			else if (this.sel === 1) this.play.restartSong();
			else { PlayState.checkpointTime = 0; this.play.exitToMenu(); }
		}
	}
}

// ------------------------------------------------------------------ Custom substate (Psych CustomSubstate)
export class CustomSubstate extends FlxSubState {
	constructor(play, name) { super(); this.play = play; this.name = name; CustomSubstate.instance = this; }
	create() {
		this.play.callOnScripts('onCustomSubstateCreate', [this.name]);
		this.play.callOnScripts('onCustomSubstateCreatePost', [this.name]);
	}
	update(dt) {
		this.play.callOnScripts('onCustomSubstateUpdate', [this.name, dt]);
		super.update(dt);
		this.play.callOnScripts('onCustomSubstateUpdatePost', [this.name, dt]);
	}
	destroy() {
		this.play.callOnScripts('onCustomSubstateDestroy', [this.name]);
		CustomSubstate.instance = null;
		// do not destroy members owned by scripts
		this.members = [];
		super.destroy();
	}
	static openCustomSubstate(name, pauseGame = false) {
		const p = PlayState.instance;
		if (!p) return;
		if (pauseGame) {
			p.persistentUpdate = false;
			p.persistentDraw = true;
			p.paused = true;
			p.pauseAudio();
		}
		p.openSubState(new CustomSubstate(p, name));
		p.setOnHScript('customSubstate', p._requestedSub);
	}
	static closeCustomSubstate() {
		const p = PlayState.instance;
		if (!p || !CustomSubstate.instance) return false;
		p.closeSubState();
		return true;
	}
	static insertToCustomSubstate(tag, pos) {
		const p = PlayState.instance;
		const o = p && p.getLuaObject(tag);
		if (o && CustomSubstate.instance) { CustomSubstate.instance.insert(pos, o); return true; }
		return false;
	}
}
CustomSubstate.instance = null;
GameOverSubstate.instance = null;
GameOverSubstate.resetVariables = function (song) {
	GameOverSubstate.characterName = (song && song.gameOverChar) || 'bf-dead';
	GameOverSubstate.deathSoundName = (song && song.gameOverSound) || 'fnf_loss_sfx';
	GameOverSubstate.loopSoundName = (song && song.gameOverLoop) || 'gameOver';
	GameOverSubstate.endSoundName = (song && song.gameOverEnd) || 'gameOverEnd';
	GameOverSubstate.deathDelay = 0;
};
GameOverSubstate.resetVariables();
export const PauseSubStateStatics = { restartSong: () => PlayState.instance && PlayState.instance.restartSong() };
PauseSubState.restartSong = PauseSubStateStatics.restartSong;
