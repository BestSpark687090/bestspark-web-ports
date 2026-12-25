import funkin.audio.visualize.PolygonSpectogram;
import funkin.audio.visualize.PolygonSpectogram.VISTYPE;
import funkin.audio.visualize.SpectogramSprite.SPECDIRECTION;

public var audioWaveInst:PolygonSpectogram;

function onCreatePost(){
	if(!ClientPrefs.lowQuality){
		audioWaveInst = new PolygonSpectogram(audio.inst, FlxColor.PINK, 850, 1, SPECDIRECTION.HORIZONTAL);
		//audioWave.shader = bloom;
		audioWaveInst.waveAmplitude = 75;
		audioWaveInst.thickness = 3;
		audioWaveInst.y = ClientPrefs.downScroll ? 40 : 680;
		audioWaveInst.alpha = 0;
		audioWaveInst.x = 215;
		audioWaveInst.zIndex = 0;
		audioWaveInst.camera = camHUD;
		add(audioWaveInst);
	}
}