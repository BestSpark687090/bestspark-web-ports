import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.states.TitleState;
import funkin.scripting.ScriptedState;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;
import funkin.api.DiscordClient;
import funkin.audio.FunkinSound;




//menu shit
var controls = Controls.controls;
var allowInput = false;

//text
var nmvText:FlxText;


function onLoad() {
	if(FlxG.save.data.firstTime == null)
		FlxG.save.data.firstTime = true;

	checkerLoop = true;
	automatedDiscord = false;
	DiscordClient.changePresence("Entering the date room");

	mainCam = new FlxCamera();
	mainCam.bgColor = null;
	FlxG.cameras.add(mainCam, false);

	nmvText = new FlxText();
	nmvText.setFormat(Paths.font('Deltarune.ttf'), 75, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	nmvText.borderSize = 4;
	nmvText.text = "Made with NightmareVision";
	nmvText.screenCenter(FlxAxes.X);
	nmvText.screenCenter(FlxAxes.Y);
    nmvText.zIndex = 4;
	nmvText.antialiasing= false;
	nmvText.alpha = 0;
	nmvText.camera = mainCam;
	add(nmvText);

	intro();
}

function intro(){
	FlxTransitionableState.skipNextTransIn = true;
	FlxTransitionableState.skipNextTransOut = true;

	new FlxTimer().start(1, (t) -> {
		FlxG.sound.play(Paths.sound('pink/pink coin'));	
		FlxG.sound.volume = 1;
		FlxTween.color(nmvText, 0.5, FlxColor.YELLOW, FlxColor.WHITE, {ease: FlxEase.linear});
		FlxTween.num(1.05, 1, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
			nmvText.scale.set(t.value, t.value);
		}});
		
	});
	
	new FlxTimer().start(2, (t) -> {
		FlxTween.tween(nmvText, {alpha: 0}, 2, {ease: FlxEase.quartOut});
		//FlxTween.tween(nmvText, {y: 0}, 1, {ease: FlxEase.cubeIn});
	});

	new FlxTimer().start(3.5, (t) -> {
		//trace("Switch State");
		if(FlxG.save.data.firstTime){
			FlxG.switchState(()-> new ScriptedState("FirstTime"));
		}else{
			FlxG.switchState(() -> new TitleState());
		}
	});
}