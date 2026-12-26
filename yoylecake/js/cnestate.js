// Codename Engine ports: the conductor, states and sub-states, and the host that runs them inside the page's main loop.
import { W, H, TweenManager, TimerManager, clamp } from './util.js';
import { A, Snd, find, settle, sweep, soundPath, text } from './cneassets.js';
import { ctx, FG, fpsLerp, signal, report, FlxGroup, CCamera, Script, ScriptPack, ev, FlxSprite, HMap, Point } from './cneflx.js';

// ---------------------------------------------------------------- conductor
export const Conductor = {
  songPosition: 0, songOffset: 0, bpm: 100, stepsPerBeat: 4, beatsPerMeasure: 4, changes: [], onBPMChange: signal(), onStepHit: signal(), onBeatHit: signal(), onMeasureHit: signal(), startingBPM: 100,
  get stepCrochet() { return 15000 / this.bpm; }, get crochet() { return this.stepCrochet * this.stepsPerBeat; },
  _step: -1, _beat: -1, _measure: -1,
  reset() { this.changes = []; this.songPosition = 0; this.stepsPerBeat = 4; this.beatsPerMeasure = 4; this._sync(); },
  changeBPM(bpm = 100, bpmeasure = 4, steps = 4) { this.bpm = this.startingBPM = +bpm || 100; this.beatsPerMeasure = bpmeasure || 4; this.stepsPerBeat = steps || 4; this.changes = [{ time: 0, step: 0, beat: 0, measure: 0, bpm: this.bpm, bpmeasure: this.beatsPerMeasure, spb: this.stepsPerBeat }]; this._sync(); this.onBPMChange(this.bpm); },
  mapChanges(song) {
    const m = song.meta || {}; this.changeBPM(m.bpm, m.beatsPerMeasure, m.stepsPerBeat);
    for (const e of (song.events || []).slice().sort((a, b) => a.time - b.time)) {
      const l = this.changes[this.changes.length - 1]; if (e.name !== 'BPM Change' && e.name !== 'Time Signature Change' && e.name !== 'Continuous BPM Change') continue;
      const step = l.step + (e.time - l.time) / (15000 / l.bpm), beat = l.beat + (step - l.step) / l.spb, n = { ...l, time: e.time, step, beat, measure: l.measure + (beat - l.beat) / l.bpmeasure };
      if (e.name === 'Time Signature Change') { n.bpmeasure = e.params[0] || 4; n.spb = e.params[1] || 4; } else n.bpm = +e.params[0] || l.bpm;
      if (n.time === l.time) this.changes.pop(); this.changes.push(n);
    }
    this._sync();
  },
  at(t) { let c = this.changes[0]; for (const x of this.changes) if (x.time <= t) c = x; else break; return c; },
  getStepForTime(t) { const c = this.at(t); return c ? c.step + (t - c.time) / (15000 / c.bpm) : 0; },
  getTimeForStep(s) { let c = this.changes[0]; for (const x of this.changes) if (x.step <= s) c = x; else break; return c ? c.time + (s - c.step) * 15000 / c.bpm : 0; },
  getBeatsInTime(t) { const c = this.at(t); return c ? c.beat + (this.getStepForTime(t) - c.step) / c.spb : 0; }, getTimeForBeat(b) { return this.getTimeForStep(b * this.stepsPerBeat); }, getStepsInTime(t) { return this.getStepForTime(t); },
  bpmAt(t) { const c = this.at(t); return c ? c.bpm : this.bpm; },
  get curStepFloat() { return this.getStepForTime(this.songPosition); },
  get curBeatFloat() { return this.getBeatsInTime(this.songPosition); },
  get curMeasureFloat() { const c = this.at(this.songPosition); return c ? c.measure + (this.curBeatFloat - c.beat) / c.bpmeasure : 0; },
  get curStep() { return Math.floor(this.curStepFloat + 1e-6); }, get curBeat() { return Math.floor(this.curBeatFloat + 1e-6); }, get curMeasure() { return Math.floor(this.curMeasureFloat + 1e-6); },
  getBeats(every, interval, offset) { const v = every === 'STEP' ? this.curStepFloat : every === 'MEASURE' ? this.curMeasureFloat : this.curBeatFloat; return Math.floor((v - offset) / interval) * interval; },
  _sync() { this._step = this.curStep; this._beat = this.curBeat; this._measure = this.curMeasure; },
  // Fires step/beat/measure hits for everything passed since the last frame
  tick(state) {
    const c = this.at(this.songPosition); if (c && c.bpm !== this.bpm) { this.bpm = c.bpm; this.stepsPerBeat = c.spb; this.beatsPerMeasure = c.bpmeasure; this.onBPMChange(c.bpm); }
    const run = (k, now, fn) => { const from = this[k]; if (now < from || now - from > 64) { this[k] = now; return; } for (let i = from + 1; i <= now; i++) { this[k] = i; fn(i); } };
    run('_step', this.curStep, i => { this.onStepHit(i); state.stepHit(i); }); run('_beat', this.curBeat, i => { this.onBeatHit(i); state.beatHit(i); }); run('_measure', this.curMeasure, i => { this.onMeasureHit(i); state.measureHit(i); });
  },
};

// ---------------------------------------------------------------- controls
const KEYS = { ACCEPT: ['Enter', 'Space', 'NumpadEnter'], BACK: ['Escape', 'Backspace'], PAUSE: ['Enter', 'Escape', 'KeyP'], RESET: ['KeyR'], UP: ['ArrowUp', 'KeyW'], DOWN: ['ArrowDown', 'KeyS'], LEFT: ['ArrowLeft', 'KeyA'], RIGHT: ['ArrowRight', 'KeyD'], SWITCHMOD: [], DEV_ACCESS: [], DEV_RELOAD: [], CHANGE_MODE: ['Tab'] };
const NOTE = { NOTE_LEFT: 0, NOTE_DOWN: 1, NOTE_UP: 2, NOTE_RIGHT: 3 };
export const controls = new Proxy({}, {
  has: () => true,
  get(t, k) {
    if (typeof k !== 'string') return undefined; const g = ctx.game, m = /^(.*?)(?:_(P|R|HOLD))?$/.exec(k), name = m[1], kind = m[2] || (name in NOTE || /^(UP|DOWN|LEFT|RIGHT)$/.test(name) ? 'HOLD' : 'P'); // bare ACCEPT, BACK, PAUSE... mean just pressed
    const codes = name in NOTE ? g.settings.binds[NOTE[name]].filter(Boolean) : KEYS[name]; if (!codes) return k === 'getPressed' || k === 'getJustPressed' ? (n => false) : false;
    return codes.some(c => kind === 'P' ? g.input.justPressed(c) : kind === 'R' ? g.input.justReleased(c) : g.input.pressed(c));
  },
});

// ---------------------------------------------------------------- states
export class CState extends FlxGroup {
  constructor(scriptsAllowed = true, scriptName = null) {
    super(); this.scriptsAllowed = scriptsAllowed; this.scriptName = scriptName; this.persistentUpdate = false; this.persistentDraw = true; this.subState = null; this.stateScripts = new ScriptPack('state', this);
    this.graphicCache = { cache: p => { host.image(p); return null; }, cacheGraphic() { }, destroy() { } }; this.cancelConductorUpdate = false; this._bg = null; this.destroySubStates = true; this.transitionIn = true;
  }
  get className() { return 'State'; }
  get camera() { return this.cameras && this.cameras[0] || host.camera; } set camera(c) { this.cameras = [c]; }
  get bgColor() { return host.camera ? host.camera.bgColor : 0; } set bgColor(v) { if (host.camera) host.camera.bgColor = v; }
  get controls() { return controls; } get controlsP1() { return controls; } get controlsP2() { return controls; }
  get curStep() { return Conductor.curStep; } get curBeat() { return Conductor.curBeat; } get curMeasure() { return Conductor.curMeasure; } get curStepFloat() { return Conductor.curStepFloat; } get curBeatFloat() { return Conductor.curBeatFloat; } get curMeasureFloat() { return Conductor.curMeasureFloat; } get songPos() { return Conductor.songPosition; }
  loadScript() { if (this.scriptsAllowed) { this.stateScripts.addPath('data/states/' + (this.scriptName || this.className)); this.stateScripts.load(); } }
  create() { this.loadScript(); this.call('create'); }
  createPost() { this.persistentUpdate = true; this.call('postCreate'); }
  call(n, a = [], d = null) { return this.stateScripts ? this.stateScripts.call(n, a) : d; }
  callOne(n, a) { return this.call(n, [a]); }
  event(n, e) { return this.stateScripts ? this.stateScripts.event(n, e) : e; }
  lerp(a, b, r, sensitive = false) { return sensitive ? a + (b - a) * r : fpsLerp(a, b, r); }
  tryUpdate(dt) {
    if (this.persistentUpdate || !this.subState) { this.call('preUpdate', [dt]); this.update(dt); this.call('postUpdate', [dt]); }
    if (host.busy) return;
    if (this._req !== undefined) { const s = this._req; this._req = undefined; this._setSub(s); return; } // no update yet: the key that opened it would count again inside it
    if (this.subState) this.subState.tryUpdate(dt);
  }
  update(dt) { this.call('update', [dt]); super.update(dt); }
  stepHit(n) { for (const m of this.members.slice()) if (m && m.stepHit) m.stepHit(n); this.call('stepHit', [n]); if (this.subState && this.subState.stepHit && !this.subState.cancelConductorUpdate) this.subState.stepHit(n); }
  beatHit(n) { for (const m of this.members.slice()) if (m && m.beatHit) m.beatHit(n); this.call('beatHit', [n]); if (this.subState && this.subState.beatHit && !this.subState.cancelConductorUpdate) this.subState.beatHit(n); }
  measureHit(n) { for (const m of this.members.slice()) if (m && m.measureHit) m.measureHit(n); this.call('measureHit', [n]); if (this.subState && this.subState.measureHit && !this.subState.cancelConductorUpdate) this.subState.measureHit(n); }
  openSubState(s) { const e = this.event('onOpenSubState', ev({ substate: s })); if (!e.cancelled) this._req = e.substate; }
  closeSubState() { const e = this.event('onCloseSubState', ev({ substate: this.subState })); if (!e.cancelled) this._req = null; }
  _setSub(s) {
    const old = this.subState; if (old) { this.subState = null; if (old.closeCallback) try { old.closeCallback(); } catch (e) { report('closeCallback', e); } old.destroy(); }
    if (!s) return; this.subState = s; s._parentState = s.parent = this;
    if (!s._created) { s._created = true; s.create(); s.createPost(); } if (s.openCallback) s.openCallback();
  }
  get deepest() { let s = this; while (s.subState) s = s.subState; return s; }
  // Members of this state, then of whatever is open above it
  collect(out) { if (this.persistentDraw || !this.subState) out.push(this); if (this.subState) this.subState.collect(out); return out; }
  startTransition(next = null) { let s = this; while (s.subState && !(s.subState instanceof Transition)) s = s.subState; s.persistentUpdate = s === this ? s.persistentUpdate : false; s.openSubState(new Transition(next)); }
  switchTo(next) {
    const e = this.event('onStateSwitch', ev({ substate: next })); if (e.cancelled) return false;
    if (host.skipTransOut) return true;
    this.startTransition(e.substate); this.persistentUpdate = false; return false;
  }
  destroy() { if (this.subState) { this.subState.destroy(); this.subState = null; } super.destroy(); if (this.stateScripts) this.stateScripts.destroy(); }
}
export class SubState extends CState {
  constructor(...a) { super(...a); this.parent = null; this.closeCallback = null; this.openCallback = null; }
  createPost() { this.call('postCreate'); }
  close() { const e = this.event('onClose', ev()); if (e.cancelled) return; if (this._parentState && (this._parentState.subState === this || this._parentState._req === this)) this._parentState._req = null; }
}
export class ModState extends CState { constructor(name, data = null) { super(true, name); this.data = data; } }
export class ModSubState extends SubState { constructor(name, data = null) { super(true, name); this.data = data; } }

export class Transition extends SubState {
  constructor(next) { super(false); this.newState = next; }
  create() {
    if (this.newState) host.freeze(); // what the old state was animating stops, as FunkinParentDisabler does
    this.cam = new CCamera(); this.cam.bgColor = 0; host.addCamera(this.cam, false); this.cameras = [this.cam];
    this.script = Script.create(host.transitionScript); if (this.script) { this.script.setParent(this); this.script.load(); }
    const e = ev({ transOut: !!this.newState, newState: this.newState }); if (this.script) this.script.call('create', [e]);
    this.newState = e.newState; if (e.cancelled) return;
    const s = this.add(new FlxSprite().makeGraphic(W, H, 0xFF000000)); s.alpha = e.transOut ? 0 : 1; ctx.tweens.tween(s, { alpha: e.transOut ? 1 : 0 }, 0.4, { onComplete: () => this.finish() });
  }
  createPost() { }
  update(dt) { if (this.script) this.script.call('update', [dt]); super.update(dt); }
  finish() { if (this.done) return; this.done = true; if (this.newState) host.doSwitch(this.newState); else this.close(); }
  destroy() { if (this.script) this.script.destroy(); host.removeCamera(this.cam); super.destroy(); }
}

// ---------------------------------------------------------------- host: game.state of a Codename port
export const host = {
  state: null, cameras: [], defaults: [], music: null, busy: true, requested: null, skipTransOut: false, skipTransIn: false, transitionScript: 'data/scripts/MusicBeatTransition', globalScript: null, signals: {}, timeScale: 1, frame: 0, image: () => null,
  get camera() { return this.cameras[0]; },
  get cfg() { return this.state && this.state.isPlayState ? this.state : null; }, get ready() { return !this.busy && !!(this.state && this.state.startedCountdown); }, get leaving() { return this.busy; },
  addCamera(c, def = true) { if (!this.cameras.includes(c)) this.cameras.push(c); if (def && !this.defaults.includes(c)) this.defaults.push(c); return c; },
  insertCamera(c, i, def = true) { if (!this.cameras.includes(c)) this.cameras.splice(i < 0 ? this.cameras.length : i, 0, c); if (def && !this.defaults.includes(c)) this.defaults.push(c); return c; },
  removeCamera(c) { this.cameras = this.cameras.filter(x => x !== c); this.defaults = this.defaults.filter(x => x !== c); },
  resetCameras(c) { this.cameras = []; this.defaults = []; this.addCamera(c || new CCamera()); },
  // Tweens and timers of the running state are set aside while a pause menu or transition is open
  freeze() { (this.frozen = this.frozen || []).push([ctx.tweens, ctx.timers]); ctx.tweens = new TweenManager(); ctx.timers = new TimerManager(); },
  thaw() { const f = this.frozen && this.frozen.pop(); if (f) [ctx.tweens, ctx.timers] = f; },
  playMusic(p, vol = 1, loop = true) { if (this.music) this.music.stop(); const s = this.music = new Snd(p, vol, loop); s.persist = true; s.play(); return s; },
  switchState(next) {
    if (this.leavingTo) return; if (typeof next === 'function' && !(next instanceof CState)) next = next();
    if (!this.state) { this.doSwitch(next); return; }
    if (this.state.switchTo(next)) this.next = next; else this.leavingTo = next;
  },
  async doSwitch(next) {
    if (this.busy && this.state) return; this.busy = true; this.leavingTo = next; this.requested = next; this.next = null;
    if (this.globalScript) this.globalScript.call('preStateSwitch', []); next = this.requested;
    const old = this.state; if (old) { try { old.destroy(); } catch (e) { report('destroy', e); } }
    this.frozen = []; ctx.tweens = new TweenManager(); ctx.timers = new TimerManager();
    for (const s of [...A.sounds]) if (!(s === this.music && s.persist)) s.stop();
    A.gen++; if (this.music && this.music.real) { const b = A.bufs.get(this.music.real); if (b) b.gen = A.gen; }
    this.resetCameras(); this.state = ctx.state = next; next._created = true; A.hold = new Promise(r => { this.release = r; });
    if (!next.isPlayState && !(this.music && this.music.playing)) Conductor.reset();
    try { next.create(); next.createPost(); } catch (e) { console.error(e); report('create', e); }
    sweep();
    const slow = setTimeout(() => this.showLoading(true), 350);
    await settle(); clearTimeout(slow); this.showLoading(false);
    if (this.state !== next) return;
    A.hold = null; this.release(); this.leavingTo = null; this.busy = false; this.last = 0; Conductor._sync();
    if (!this.skipTransIn) next.startTransition(null); this.skipTransIn = this.skipTransOut = false;
    if (next.live) next.live();
  },
  showLoading(on) { const el = document.getElementById('loading'); if (el) el.hidden = !on; const t = document.getElementById('loadStatus'); if (t && on) t.textContent = 'Loading…'; },
  update(dt) {
    const m = this.mouse; m.tick();
    if (this.busy) { m.end(); return; }
    dt = Math.min(dt, 0.1) * this.timeScale; FG.elapsed = dt || 1e-6; this.frame++;
    for (const s of [...A.sounds]) s.tick(dt);
    if (this.signals.preUpdate) this.signals.preUpdate();
    const guard = (n, f) => { try { f(); } catch (e) { report(n, e); } };
    guard('tween', () => ctx.tweens.update(dt)); guard('timer', () => ctx.timers.update(dt));
    if (this.busy) return;
    const st = this.state;
    if (!st.isPlayState && this.music && this.music.playing) Conductor.songPosition = this.music.time;
    if (Conductor.changes.length && !(st.subState && st.subState.cancelConductorUpdate)) guard('beat', () => Conductor.tick(st));
    guard('update', () => st.tryUpdate(dt));
    if (this.next) { const n = this.next; this.doSwitch(n); return; }
    if (this.busy) return;
    for (const c of this.cameras) guard('camera', () => c.update(dt));
    if (this.signals.postUpdate) this.signals.postUpdate();
    m.end();
  },
  render(r) {
    if (this.busy) { if (!this.blank) { this.blank = { members: [] }; } r.gameFilters = null; r.render(this.blank, [], null); return; }
    const cams = this.cameras.filter(c => c && c.exists), list = this.state.collect([]);
    for (const s of list) { const e = ev(); if (s.scripts) s.scripts.event('draw', e); s.event('draw', e); s._hide = e.cancelled; }
    // cameras without filters share the canvas below them, so blend modes reach the game picture and less is uploaded
    let base = null; for (const c of cams) { c.host = null; if (!c.visible || c.alpha <= 0) continue; if (c.filtersOn) base = null; else if (base) c.host = base; else base = c; }
    r.gameFilters = this.gameShaders && this.gameShaders.length ? this.gameShaders : null;
    r.render({ members: list.filter(s => !s._hide) }, cams, this.defaults);
    for (const s of list) { const e = ev(); if (s.scripts) s.scripts.event('postDraw', e); s.event('postDraw', e); }
  },
  destroy() { },
};
