import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.states.FreeplayState;
import funkin.scripting.ScriptedState;
import funkin.input.Controls;
import funkin.states.options.OptionsState;
import funkin.utils.CoolUtil;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;

//menu shit
var allowInput = true;
var curSelected = 0;
var optionSelected = "";

//texts
var resumeText:FlxText;
var restartText:FlxText;
var optionsText:FlxText;
var exitText:FlxText;

//image
var deltaBack:FlxSprite;

//sound 
var scrollSFX:FlxSound;
var confirmSFX:FlxSound;

function onCreate(){
    deltaBox = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/pause/pause box"));
	deltaBox.antialiasing = false;
	deltaBox.scale.set(6, 7);
    deltaBox.screenCenter(FlxAxes.X);
	deltaBox.screenCenter(FlxAxes.Y);
	deltaBox.zIndex = 5;
	add(deltaBox);

    resumeText = new FlxText();
	resumeText.setFormat(Paths.font('Deltarune.ttf'), 42, FlxColor.YELLOW, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	resumeText.borderSize = 2.5;
	resumeText.text = "Resume";
	resumeText.screenCenter(FlxAxes.X);
	resumeText.y = 260;
	resumeText.alpha = 1;
    resumeText.zIndex = 6;
	resumeText.antialiasing= false;
	add(resumeText);

	restartText = new FlxText();
	restartText.setFormat(Paths.font('Deltarune.ttf'), 42, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	restartText.borderSize = 2.5;
	restartText.text = "Restart";
	restartText.screenCenter(FlxAxes.X);
	restartText.y = 310;
	restartText.alpha = 1;
    restartText.zIndex = 6;
	restartText.antialiasing= false;
	add(restartText);

	optionsText = new FlxText();
	optionsText.setFormat(Paths.font('Deltarune.ttf'), 42, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	optionsText.borderSize = 2.5;
	optionsText.text = "Options";
	optionsText.screenCenter(FlxAxes.X);
	optionsText.y = 360;
	optionsText.alpha = 1;
    optionsText.zIndex = 6;
	optionsText.antialiasing= false;
	add(optionsText);

    exitText = new FlxText();
	exitText.setFormat(Paths.font('Deltarune.ttf'), 42, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	exitText.borderSize = 2.5;
	exitText.text = "Exit";
   // exitText.camera = camOther;
	exitText.screenCenter(FlxAxes.X);
	exitText.y = 410;
	exitText.alpha = 1;
    exitText.zIndex = 6;
	exitText.antialiasing= false;
	add(exitText);

	for(i in[resumeText, restartText, optionsText, exitText, deltaBox]){
		i.camera = CameraUtil.lastCamera;
	}
}

function onUpdate(elapsed) {
	if (allowInput) {
		if (FlxG.keys.justPressed.UP)
			scrollButton(-1);
		if (FlxG.keys.justPressed.DOWN)
			scrollButton(1);
		if (FlxG.keys.justPressed.ENTER)
			buttonConfirm();
		if (FlxG.keys.justPressed.ESCAPE)
			close();
	}
}

function scrollButton(where){
    curSelected = curSelected + where;
	FlxG.sound.play(Paths.sound('menu/scroll'));

	if (curSelected > 3){
       	curSelected = 0;
   	}

    if (curSelected < 0){
        curSelected = 3;
    }

	if (curSelected == 0){
        resumeText.color = FlxColor.YELLOW;
        restartText.color = FlxColor.WHITE;
		optionsText.color = FlxColor.WHITE;
        exitText.color = FlxColor.WHITE;
		optionSelected = "Resume";
    }

    if (curSelected == 1){
        resumeText.color = FlxColor.WHITE;
        restartText.color = FlxColor.YELLOW;
		optionsText.color = FlxColor.WHITE;
        exitText.color = FlxColor.WHITE;
		optionSelected = "Restart";
    }

	if (curSelected == 2){
        resumeText.color = FlxColor.WHITE;
        restartText.color = FlxColor.WHITE;
		optionsText.color = FlxColor.YELLOW;
        exitText.color = FlxColor.WHITE;
		optionSelected = "Options";
    }

    if (curSelected == 3){
        resumeText.color = FlxColor.WHITE;
        restartText.color = FlxColor.WHITE;
		optionsText.color = FlxColor.WHITE;
        exitText.color = FlxColor.YELLOW;
		optionSelected = "Exit";
    }
}

function buttonConfirm() {
	FlxG.sound.play(Paths.sound('menu/select'));
	switch (curSelected) {
		//resume
		case 0:
			close();

		//restart
		case 1:
			PlayState.instance.paused = true;
			PlayState.instance.audio.volume = 0;
			FlxG.save.data.restarting = true;
			PlayState.instance.camHUD.fade(FlxColor.BLACK, 0.4);
			PlayState.instance.camGame.fade(FlxColor.BLACK, 0.5);
			PlayState.instance.camOther.fade(FlxColor.BLACK, 0.5);
			FlxTimer.wait(0.8, FlxG.resetState);

		//options
		case 2:
			PlayState.instance.camOther.fade(FlxColor.BLACK, 0.25);
			FlxTimer.wait(0.25, () -> {					
				FlxG.switchState(() -> new OptionsState());
				OptionsState.onPlayState = true;
			});
			
		//exit
		case 3:
			CoolUtil.cancelMusicFadeTween();
			FunkinSound.playMusic(Paths.music('freakyMenu'), 0.5);	
			FlxG.switchState(() -> new FreeplayState());		
	}
}