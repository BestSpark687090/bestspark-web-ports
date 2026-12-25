import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.scripting.ScriptedState;
import funkin.states.MainMenuState;
import funkin.input.Controls;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;
import funkin.api.DiscordClient;
import funkin.audio.FunkinSound;
import funkin.game.shaders.BloomShaderB;
import openfl.filters.ShaderFilter;


//menu shit
var controls = Controls.controls;
var allowInput = false;
var curSelected = 0;

//texts
var enterText:FlxText;
var introText:FlxText;

//pc
var asrielPC:FlxSprite;

//date ui
var border:FlxSprite;
var borderShadow:FlxSprite;
var songBG:FlxSprite;
var checker:FlxBackdrop;

//cam
var freeplayCam:FlxCamera;

var skippedIntro = false;

var checkShader = ClientPrefs.shaders;
var bloom = new BloomShaderB();

var e = 0;



function onLoad() {
	FlxG.mouse.visible = true;
	automatedDiscord = false;
	DiscordClient.changePresence("About to turn on the Date simulation");

	mainCam = new FlxCamera();
	mainCam.bgColor = null;
	FlxG.cameras.add(mainCam, false);

	borderCam = new FlxCamera();
	borderCam.bgColor = null;
	FlxG.cameras.add(borderCam, false);

	persistentDraw = true;
	persistentUpdate = true;

	asrielPC = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/title/title_newscreen"));
	asrielPC.antialiasing = true;
	asrielPC.zIndex = 0;
	asrielPC.scale.set(0.67, 0.67);
	asrielPC.screenCenter();
	add(asrielPC);

	enterText = new FlxText();
	enterText.setFormat(Paths.font('Deltarune.ttf'), 40, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	enterText.borderSize = 0;
	enterText.letterSpacing = 1;
    enterText.zIndex = 6;
	enterText.antialiasing= false;
	enterText.text = "Press Enter";
	enterText.y = (720/2) + 10;
	enterText.x = 190;
	enterText.updateHitbox();
	add(enterText);

	blackFade = new FlxSprite().makeGraphic(1920, 1080, FlxColor.BLACK);
	blackFade.camera = mainCam;
	blackFade.zIndex = 1;
	blackFade.alpha = 1;
	blackFade.screenCenter();
	add(blackFade);

	mewBoop = new FlxSprite(1135, 157).makeGraphic(20, 20, FlxColor.BLACK);
	mewBoop.camera = mainCam;
	mewBoop.zIndex = 1;
	mewBoop.visible = false;
	mewBoop.updateHitbox();
	add(mewBoop);

	BarUp = new FlxSprite().makeGraphic(1280, 720, FlxColor.BLACK);
	BarUp.camera = borderCam;
	BarUp.scrollFactor.set();
	BarUp.zIndex = 0;
	add(BarUp);
	BarUp.alpha = 1;
	

    BarDown = new FlxSprite().makeGraphic(1280, 720, FlxColor.BLACK);
	BarDown.camera = borderCam;
	BarDown.scrollFactor.set();
	BarDown.zIndex = 0;
	add(BarDown);
	BarDown.alpha = 1;

	BarUp.y = -695;
	BarDown.y = 695;
	
	for (i in[enterText, asrielPC, blackFade]){
		i.camera = mainCam;
	}


	if(checkShader){
		if(ClientPrefs.shaderIntensity == "Heavy"){
			enterText.shader = bloom;
		}
    }
	
	enterText.alpha = 0;
	mainCam.zoom = 1.1;
	enterText.angle = 2.5;
	
	FunkinSound.playMusic(Paths.music('birds'), 0);
	FlxTween.tween(FlxG.sound.music, {volume: 2}, 0.25);
	FlxTween.tween(blackFade, {alpha: 0}, 1.5, {ease: FlxEase.sineOut});
	FlxTween.tween(mainCam, {zoom: 1}, 2, {ease: FlxEase.circOut});

	new FlxTimer().start(2, (t) -> {
		FlxTween.tween(enterText, {alpha: 1}, 1, {ease: FlxEase.quartInOut});
		FlxTween.tween(enterText, {angle: 0}, 2, {ease: FlxEase.quartOut});		
		FlxTween.tween(enterText, {x: 200}, 2, {ease: FlxEase.backOut});
	});

	new FlxTimer().start(2, (t) -> {
		allowInput = true;		
	});
	
}

function onUpdate(elapsed) {
	e += elapsed;
	enterText.y = (Math.sin(e)/0.25) + 350;

	if (allowInput) {
		if (FlxG.keys.justPressed.ENTER || FlxG.mouse.overlaps(enterText) && FlxG.mouse.justPressed){
			menuTransition();
		}

		if (FlxG.mouse.overlaps(mewBoop)){
			if (FlxG.mouse.justPressed){
				FlxG.sound.play(Paths.sound('click/click_' + FlxG.random.int(0, 6)), 0.75);
			}
		}
	}
}

function menuTransition(){
	FlxG.sound.play(Paths.sound('scroll reverb'));
	allowInput = false;
	FlxTransitionableState.skipNextTransIn = true;
	FlxTransitionableState.skipNextTransOut = true;
	enterText.color = FlxColor.YELLOW;

	FlxTween.cancelTweensOf(enterText, ["x", "alpha", "angle"]);
	FlxTween.cancelTweensOf(mainCam, ["zoom"]);
	FlxTween.cancelTweensOf(blackFade, ["alpha"]);
	
	FlxTween.tween(FlxG.sound.music, {volume: 0}, 2);
	enterText.alpha = 1;
	FlxTween.tween(enterText, {alpha: 0}, 1, {ease: FlxEase.circOut});
	FlxTween.tween(blackFade, {alpha: 1}, 1.5, {ease: FlxEase.quartInOut});
	FlxTween.tween(mainCam, {zoom: 3}, 2, {ease: FlxEase.quartInOut});
	FlxTween.num(1, 1.33, 2, {ease: FlxEase.quartOut, onUpdate: (t)->{
		enterText.scale.set(t.value, t.value);
	}});

	new FlxTimer().start(1, (t) -> {
		FlxTween.tween(mainCam, {alpha: 0}, 1.5, {ease: FlxEase.quartInOut});
	});
	
	new FlxTimer().start(2.5, (t) -> {
		FlxG.switchState(()-> new ScriptedState("DeltaIntro"));
	});
}