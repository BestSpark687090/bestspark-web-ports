// Virtual file system mirroring Psych Engine's lookup order:
// mods/<mod>/<path>  ->  assets/shared/<path>  ->  assets/<path>
// Lookups are case-insensitive (the mod was made on Windows).

const ROOTS = ['mods/', 'base/shared/', 'base/'];
let lowerMap = new Map(); // lowercase path -> real path

export async function initPaths() {
	const list = await (await fetch('files.json')).json();
	for (const f of list) lowerMap.set(f.toLowerCase(), f);
}

// Returns real asset URL for a logical path, or null.
export function resolve(path) {
	path = path.replace(/\\/g, '/').replace(/^\/+/, '');
	for (const r of ROOTS) {
		const hit = lowerMap.get((r + path).toLowerCase());
		if (hit) return 'assets/' + hit;
	}
	return null;
}
export const exists = (p) => resolve(p) != null;

// Files in a logical folder (merged across roots), returns logical names.
export function listDir(dir, ext) {
	dir = dir.replace(/\/?$/, '/').toLowerCase();
	const out = new Map(); // lowercase -> name (first root wins)
	for (const r of ROOTS) {
		const lr = r + dir;
		for (const real of lowerMap.values()) {
			if (!real.toLowerCase().startsWith(lr)) continue;
			const rest = real.substring(lr.length);
			if (!rest.includes('/') && (!ext || rest.toLowerCase().endsWith(ext)) && !out.has(rest.toLowerCase())) out.set(rest.toLowerCase(), rest);
		}
	}
	return [...out.values()];
}

export const P = {
	image: (k) => `images/${k}.png`,
	xml: (k) => `images/${k}.xml`,
	txt: (k) => `images/${k}.txt`,
	sound: (k) => `sounds/${k}.ogg`,
	music: (k) => `music/${k}.ogg`,
	font: (k) => `fonts/${k}`,
	video: (k) => `videos/${k}.mp4`,
	inst: (song, post = '') => `songs/${formatSong(song)}/Inst${post}.ogg`,
	voices: (song, suffix, post = '') => `songs/${formatSong(song)}/Voices${suffix}${post}.ogg`,
};

export function formatSong(s) {
	return s.toLowerCase().replace(/ /g, '-');
}

// ---------- caches ----------
const textCache = new Map();
export async function text(path) {
	const url = resolve(path);
	if (!url) return null;
	if (textCache.has(url)) return textCache.get(url);
	const p = fetch(url).then((r) => (r.ok ? r.text() : null));
	textCache.set(url, p);
	return p;
}
export async function json(path) {
	const t = await text(path);
	if (t == null) return null;
	try {
		return JSON.parse(t);
	} catch (e) {
		// Psych JSONs sometimes have trailing commas
		return JSON.parse(t.replace(/,(\s*[}\]])/g, '$1'));
	}
}

const imageCache = new Map();
export function image(key) {
	// key: logical image key ("characters/Sonic") or full path ending in .png
	const path = key.endsWith('.png') ? key : P.image(key);
	const url = resolve(path);
	if (!url) return Promise.resolve(null);
	if (imageCache.has(url)) return imageCache.get(url);
	const p = new Promise((res) => {
		const img = new Image();
		img.onload = () => res(img);
		img.onerror = () => res(null);
		img.src = url;
	});
	imageCache.set(url, p);
	return p;
}
// synchronous peek of an already-loaded image
const loadedImages = new Map();
export async function preloadImage(key) {
	const img = await image(key);
	if (img) loadedImages.set(key.toLowerCase(), img);
	return img;
}
export function imageSync(key) {
	return loadedImages.get(key.toLowerCase()) || null;
}

// Sparrow atlas -> frames
const atlasCache = new Map();
export async function sparrow(key) {
	const k = key.toLowerCase();
	if (atlasCache.has(k)) return atlasCache.get(k);
	const p = (async () => {
		const [img, xml] = await Promise.all([preloadImage(key), text(P.xml(key))]);
		if (!img) return null;
		if (!xml) return { image: img, frames: [{ name: '', x: 0, y: 0, w: img.width, h: img.height, fx: 0, fy: 0, fw: img.width, fh: img.height, rot: false }] };
		return { image: img, frames: parseSparrow(xml) };
	})();
	atlasCache.set(k, p);
	return p;
}

export function parseSparrow(xml) {
	const frames = [];
	const re = /<SubTexture\b([^>]*)\/?>/g;
	let m;
	while ((m = re.exec(xml))) {
		const a = {};
		m[1].replace(/(\w+)\s*=\s*"([^"]*)"/g, (_, k, v) => (a[k] = v));
		const rot = a.rotated === 'true';
		const w = +a.width, h = +a.height;
		const fx = a.frameX != null ? -+a.frameX : 0; // offset of trimmed rect inside source
		const fy = a.frameY != null ? -+a.frameY : 0;
		const sw = rot ? h : w, sh = rot ? w : h; // displayed size of the region
		frames.push({
			name: decodeXml(a.name || ''),
			x: +a.x, y: +a.y, w, h, rot,
			fx, fy,
			fw: a.frameWidth != null ? +a.frameWidth : sw,
			fh: a.frameHeight != null ? +a.frameHeight : sh,
		});
	}
	return frames;
}
function decodeXml(s) {
	return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

const fontCache = new Map();
// Loads a font file, returns the CSS family name to use.
export async function font(file) {
	if (!file) return 'vcr';
	const name = file.split('/').pop();
	const k = name.toLowerCase();
	if (fontCache.has(k)) return fontCache.get(k);
	const p = (async () => {
		const url = resolve(P.font(name)) || resolve(P.font(name + '.ttf'));
		if (!url) return 'vcr';
		const fam = 'f_' + k.replace(/[^a-z0-9]/g, '_');
		try {
			const ff = new FontFace(fam, `url("${url}")`);
			await ff.load();
			document.fonts.add(ff);
		} catch (e) {
			return 'vcr';
		}
		return fam;
	})();
	fontCache.set(k, p);
	return p;
}
export function fontSync(file) {
	if (!file) return 'vcr';
	const k = file.split('/').pop().toLowerCase();
	return 'f_' + k.replace(/[^a-z0-9]/g, '_');
}
