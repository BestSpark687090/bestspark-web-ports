// Psych Engine ClientPrefs equivalent (persisted in localStorage).
const DEFAULTS = {
	downScroll: false,
	middleScroll: false,
	opponentStrums: true,
	showFPS: false,
	flashing: true,
	autoPause: true,
	antialiasing: true,
	noteSkin: 'Default',
	splashSkin: 'Psych',
	splashAlpha: 0.6,
	lowQuality: false,
	shaders: true,
	cacheOnGPU: false,
	framerate: 60,
	camZooms: true,
	hideHud: false,
	noteOffset: 0,
	arrowRGB: [
		[0xffc24b99 | 0, 0xffffffff | 0, 0xff3c1f56 | 0],
		[0xff00ffff | 0, 0xffffffff | 0, 0xff1542b7 | 0],
		[0xff12fa05 | 0, 0xffffffff | 0, 0xff0a4447 | 0],
		[0xfff9393f | 0, 0xffffffff | 0, 0xff651038 | 0],
	],
	arrowRGBPixel: [
		[0xffe276ff | 0, 0xffffffff | 0, 0xff60008d | 0],
		[0xff3dcaff | 0, 0xffffffff | 0, 0xff003060 | 0],
		[0xff71e300 | 0, 0xffffffff | 0, 0xff003100 | 0],
		[0xffff884e | 0, 0xffffffff | 0, 0xff6c0000 | 0],
	],
	ghostTapping: true,
	timeBarType: 'Time Left',
	scoreZoom: true,
	noReset: false,
	healthBarAlpha: 1,
	hitsoundVolume: 0,
	pauseMusic: 'Tea Time',
	checkForUpdates: false,
	comboStacking: true,
	ratingOffset: 0,
	sickWindow: 45,
	goodWindow: 90,
	badWindow: 135,
	safeFrames: 10,
	guitarHeroSustains: true,
	discordRPC: false,
	loadingScreen: false,
	language: 'en-US',
	// mod-specific (Vs Sonic custom engine)
	remixedLegacySongs: false,
	subtitles: true,
	windowEffects: true,
	gameplaySettings: {
		scrollspeed: 1.0, scrolltype: 'multiplicative', songspeed: 1.0, healthgain: 1.0, healthloss: 1.0,
		instakill: false, practice: false, botplay: false, opponentplay: false,
	},
};

function load() {
	try {
		const s = JSON.parse(localStorage.getItem('vssonic_prefs') || '{}');
		return Object.assign(structuredClone(DEFAULTS), s);
	} catch (e) {
		return structuredClone(DEFAULTS);
	}
}

export const ClientPrefs = {
	data: load(),
	defaultData: structuredClone(DEFAULTS),
	saveSettings() { localStorage.setItem('vssonic_prefs', JSON.stringify(ClientPrefs.data)); },
	loadPrefs() {},
	getGameplaySetting(name, def) { const v = ClientPrefs.data.gameplaySettings[name]; return v == null ? def : v; },
};
