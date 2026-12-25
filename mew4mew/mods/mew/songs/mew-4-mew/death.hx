//thank you D Sides, very cool


var gamoverLine:FlxSound;

function deathAnimStart() {
	FlxTween.tween(FlxG.sound.music, {volume: 0.2}, 0.25);
	FlxTimer.wait(0.25, () -> {
		gamoverLine = FlxG.sound.play(Paths.sound('gameoverlines/mew_gameover_' + FlxG.random.int(1, 13)));
		gamoverLine.play();
		gamoverLine.onComplete = FlxTween.tween(FlxG.sound.music, {volume: 1}, 0.25);
	});
}

function onGameOverCancel()
{
	if(gamoverLine != null)
		gamoverLine.stop();
	
	FlxTween.cancelTweensOf(FlxG.sound.music);
	FlxG.sound.music.volume = 1;
}