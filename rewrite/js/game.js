// Game loop, state machine and frame compositing.
import { FlxG, FlxGroup, FlxCamera, FlxTween, FlxTimer, Lib } from './flixel.js';
import { Renderer } from './gl.js';

export class FlxState extends FlxGroup {
	constructor() {
		super();
		this.persistentUpdate = false;
		this.persistentDraw = true;
		this.subState = null;
		this._requestedSub = null;
		this._closeRequested = false;
	}
	async create() {}
	openSubState(s) { this._requestedSub = s; }
	closeSubState() { this._closeRequested = true; }
	onFocus() {}
	onFocusLost() {}
	// internal tick
	tryUpdate(dt) {
		if (this._closeRequested) {
			this._closeRequested = false;
			const s = this.subState;
			this.subState = null;
			if (s) { s.closeCallback && s.closeCallback(); s.destroy(); }
		}
		if (this._requestedSub) {
			const s = this._requestedSub;
			this._requestedSub = null;
			if (this.subState) this.subState.destroy();
			this.subState = s;
			s._parentState = this;
			s.create();
			s.openCallback && s.openCallback();
		}
		if (!this.subState || this.persistentUpdate) this.update(dt);
		if (this.subState) this.subState.tryUpdate(dt);
	}
	tryDraw() {
		if (!this.subState || this.persistentDraw) this.draw();
		if (this.subState) this.subState.tryDraw();
	}
}
export class FlxSubState extends FlxState {
	constructor() {
		super();
		this._parentState = null;
		this.closeCallback = null;
		this.openCallback = null;
	}
	close() { if (this._parentState) this._parentState.closeSubState(); }
}

export class Game {
	constructor(canvas) {
		this.canvas = canvas;
		this.r = new Renderer(canvas);
		FlxG.renderer = this.r;
		FlxG.game = this;
		this.state = null;
		this.filters = null;
		this.gameRT = null;
		this.last = performance.now();
		this.nextState = null;
		this.switching = false;
		FlxG.onResize = () => { this._gameResized = true; };
		this.resize();
		window.addEventListener('resize', () => this.resize());
		document.addEventListener('visibilitychange', () => {
			if (!this.state) return;
			if (document.hidden) this.state.onFocusLost && this.state.onFocusLost();
			else this.state.onFocus && this.state.onFocus();
		});
		requestAnimationFrame((t) => this.loop(t));
	}
	setFilters(f) { this.filters = f && f.length ? f : null; }
	// The canvas is the OpenFL window; the game (FlxG.width x height) is drawn centred in it, ratio-scaled.
	// FlxG.resizeGame without a window resize does not re-centre: the old offset sticks as a push (in game units)
	// that survives later window resizes. Trinity's widescreen part relies on it ("camera gets pushed to the right").
	syncWindow() {
		const win = Lib.application.window;
		const winChanged = win.width !== this._ww || win.height !== this._wh;
		if (this._gameResized && !winChanged) {
			const s = Math.min(this.stageW / FlxG.width, this.stageH / FlxG.height);
			this.pushX = this.stageOffX / this.stageScale - (this.stageW - FlxG.width * s) / 2 / s;
			this.pushY = this.stageOffY / this.stageScale - (this.stageH - FlxG.height * s) / 2 / s;
			this.resize();
		} else if (winChanged) {
			if (this._gameResized) this.pushX = this.pushY = 0;
			this.resize();
		}
		this._gameResized = false;
	}
	resize() {
		const win = Lib.application.window;
		const W = Math.max(1, Math.round(win.width)), H = Math.max(1, Math.round(win.height));
		this._ww = win.width; this._wh = win.height;
		this.stageScale = Math.min(W / FlxG.width, H / FlxG.height);
		this.stageOffX = (W - FlxG.width * this.stageScale) / 2 + (this.pushX || 0) * this.stageScale;
		this.stageOffY = (H - FlxG.height * this.stageScale) / 2 + (this.pushY || 0) * this.stageScale;
		this.stageW = W; this.stageH = H;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const s = Math.min(window.innerWidth / W, window.innerHeight / H);
		this.scale = Math.max(1, Math.round(s * dpr * 100) / 100);
		this.canvas.width = Math.round(W * this.scale);
		this.canvas.height = Math.round(H * this.scale);
		this.canvas.style.width = Math.floor(W * s) + 'px';
		this.canvas.style.height = Math.floor(H * s) + 'px';
	}
	async switchState(s) {
		if (this.switching) return;
		this.switching = true;
		if (this.state) {
			try { this.state.destroy(); } catch (e) { console.error(e); }
		}
		this.state = null;
		this.pushX = this.pushY = 0;
		this._gameResized = false;
		FlxTween.globalManager.clear();
		FlxTimer.globalManager.clear();
		FlxG.sound.destroy(false);
		FlxG.cameras.reset();
		FlxG.camera.bgColor = 0xff000000 | 0;
		this.filters = null;
		FlxG.state = s;
		try {
			await s.create();
		} catch (e) {
			console.error('State create failed', e);
			showError(e);
		}
		this.state = s;
		this.switching = false;
		this.last = performance.now();
	}
	resetState() { if (this.state && this.state.constructor) this.switchState(this.state.reset ? this.state.reset() : new this.state.constructor()); }

	loop(t) {
		requestAnimationFrame((tt) => this.loop(tt));
		let dt = (t - this.last) / 1000;
		this.last = t;
		if (dt > 0.1) dt = 0.1;
		if (dt <= 0) return;
		dt *= FlxG.timeScale;
		FlxG.elapsed = dt;
		if (!this.state || this.switching) return;
		try {
			FlxG.keys.update();
			this.state.tryUpdate(dt);
			if (this.state) {
				FlxTween.globalManager.update(dt);
				FlxTimer.globalManager.update(dt);
				for (const c of FlxG.cameras.list.slice()) if (c.exists && c.active) c.update(dt);
			}
			this.render();
		} catch (e) {
			console.error(e);
			showError(e);
		}
	}

	render() {
		const r = this.r;
		const cams = FlxG.cameras.list.filter((c) => c.exists);
		for (const c of cams) c.beginFrame(r);
		if (this.state) this.state.tryDraw();
		const outs = [];
		for (const c of cams) {
			c.endFrame(r);
			outs.push(c.applyFilters(r));
		}
		this.syncWindow();
		const w = this.stageW, h = this.stageH;
		if (!this.gameRT) this.gameRT = r.createTarget(w, h);
		r.resizeTarget(this.gameRT, w, h);
		r.bindTarget(this.gameRT);
		r.clear(0, 0, 0, 1);
		cams.forEach((c, i) => c.composite(r, outs[i], this.stageOffX, this.stageOffY, this.stageScale));
		r.flush();
		let src = this.gameRT;
		if (this.filters) {
			for (const f of this.filters) {
				const sh = f && (f.shader || f);
				if (!sh || !sh.getProgram) continue;
				if (!this.gameRT2) this.gameRT2 = r.createTarget(w, h);
				const dst = src === this.gameRT ? (this.gameRT2) : this.gameRT;
				r.resizeTarget(dst, w, h);
				r.bindTarget(dst);
				r.clear(0, 0, 0, 1);
				r.blitTarget(src, [0, 0, w, 0, 0, h, w, h], 1, null, sh);
				r.flush();
				src = dst;
			}
		}
		r.bindTarget(null);
		const cw = this.canvas.width, ch = this.canvas.height;
		r.clear(0, 0, 0, 1);
		r.blitTarget(src, [0, 0, cw, 0, 0, ch, cw, ch], 1, null, null, true);
		r.flush();
	}
}

let errBox = null;
export function showError(e) {
	if (!errBox) {
		errBox = document.createElement('pre');
		errBox.style.cssText = 'position:fixed;left:0;bottom:0;max-height:40vh;overflow:auto;margin:0;padding:6px;background:rgba(80,0,0,.85);color:#fff;font:11px monospace;z-index:99;white-space:pre-wrap;pointer-events:auto';
		errBox.onclick = () => { errBox.remove(); errBox = null; };
		document.body.appendChild(errBox);
	}
	errBox.textContent = (errBox.textContent + '\n' + (e && e.stack ? e.stack : String(e))).slice(-4000);
}
