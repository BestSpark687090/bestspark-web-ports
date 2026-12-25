// Web Audio: decoded buffers, synced song playback (inst + vocals), one-shot sounds, looping music.
const bufCache = new Map();

export class AudioSys {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master);
    this.menuMusic = null; this.shots = new Set();
  }
  resume() { if (this.ctx.state !== 'running') return this.ctx.resume(); }
  set volume(v) { this.master.gain.value = v; }
  get volume() { return this.master.gain.value; }
  load(url) {
    if (!url) return Promise.resolve(null);
    if (!bufCache.has(url)) {
      bufCache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); })
        .then(ab => this.ctx.decodeAudioData(ab))
        .catch(e => { console.warn('audio load failed', url, e); bufCache.delete(url); return null; }));
    }
    return bufCache.get(url);
  }
  play(buf, volume = 1, loop = false) {
    if (!buf) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = loop;
    const g = this.ctx.createGain(); g.gain.value = volume;
    src.connect(g); g.connect(this.sfxGain);
    src.start();
    const h = { src, gain: g, stop() { try { src.stop(); } catch (e) { } } };
    this.shots.add(h); src.addEventListener('ended', () => this.shots.delete(h));
    return h;
  }
  // Flixel destroys playing sounds when the state changes (long death sounds, voice lines)
  stopShots() { for (const h of this.shots) if (h !== this.menuMusic) h.stop(); }
  async playUrl(url, volume = 1) { const b = await this.load(url); return this.play(b, volume); }
  // Only one menu track may ever exist. A request made while the track is still loading
  // reuses that request, and stopMenuMusic() cancels it so it can't start late.
  async playMenuMusic(url, volume = 0.7) {
    if ((this.menuMusic && this.menuMusic.url === url) || this.menuMusicWanted === url) return;
    this.stopMenuMusic();
    this.menuMusicWanted = url;
    const b = await this.load(url);
    if (!b || this.menuMusicWanted !== url || this.menuMusic) return;
    const h = this.play(b, volume, true);
    h.url = url; h.started = this.ctx.currentTime; this.menuMusic = h;
  }
  stopMenuMusic() { this.menuMusicWanted = null; if (this.menuMusic) { this.menuMusic.stop(); this.menuMusic = null; } }
}

// Several buffers played in lockstep; time is derived from the audio clock.
export class SongPlayer {
  constructor(audio, buffers) {
    this.audio = audio; this.buffers = buffers.filter(Boolean);
    this.gains = this.buffers.map(() => { const g = audio.ctx.createGain(); g.connect(audio.musicGain); return g; });
    this.sources = [];
    this.playing = false; this.startCtx = 0; this.offset = 0; this.rate = 1;
    this.onComplete = null;
    this.length = Math.max(0, ...this.buffers.map(b => b.duration * 1000));
    this._smooth = 0; this._lastCtx = 0;
  }
  setVolume(i, v) { if (this.gains[i]) this.gains[i].gain.value = v; }
  play(fromMs = 0) {
    this.stopSources();
    const ctx = this.audio.ctx;
    const when = ctx.currentTime + 0.05;
    this.sources = this.buffers.map((b, i) => {
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(this.gains[i]);
      s.start(when, Math.max(0, fromMs / 1000));
      return s;
    });
    if (this.sources[0]) this.sources[0].onended = () => { if (this.playing && this.sources.length) { this.playing = false; this.onComplete && this.onComplete(); } };
    this.startCtx = when - fromMs / 1000;
    this.playing = true;
  }
  stopSources() {
    for (const s of this.sources) { s.onended = null; try { s.stop(); } catch (e) { } }
    this.sources = [];
  }
  pause() { if (!this.playing) return; this.offset = this.time; this.playing = false; this.stopSources(); }
  resume() { if (this.playing) return; this.play(this.offset); }
  stop() { this.playing = false; this.stopSources(); }
  get time() {
    if (!this.playing) return this.offset;
    return (this.audio.ctx.currentTime - this.startCtx) * 1000;
  }
}
