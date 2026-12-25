import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.states.TitleState;
import funkin.scripting.ScriptedState;
import flixel.addons.transition.FlxTransitionableState;


var choosing = false;
var curSelected = 0;

//texts
var yuriText:FlxText;
var krisText:FlxText;
var difficultyText:FlxText;

//base ui image
var heart:FlxSprite;





//tweens
var heartTween:FlxTween;


//cam
var menuCam:FlxCamera;





//this is coded like complete shit but it's cuz i don't want to use for loops to make objects like this
function onLoad() {
	menuCam = new FlxCamera();
	menuCam.bgColor = null;
	FlxG.cameras.add(menuCam, false);

	persistentDraw = true;
	persistentUpdate = true;
	Paths.currentModDirectory = 'mew-mew';

	heart = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/freeplay/selector"));
	heart.antialiasing = true;
	heart.scale.set(2, 2);
	//heart.screenCenter(FlxAxes.X);
	heart.y = 600;
	heart.zIndex = 3;
	heart.antialiasing = false;
	heart.camera = menuCam;
	heart.alpha = 0;
	heart.color = FlxColor.RED;
	add(heart);

	warningText = new FlxText(0, 100);
	warningText.setFormat(Paths.font('Deltarune.ttf'), 75, FlxColor.RED, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	warningText.borderSize = 2.5;
	warningText.alpha = 0;
    warningText.zIndex = 6;
	warningText.antialiasing= false;
	add(warningText);

	infoText = new FlxText();
	infoText.setFormat(Paths.font('Deltarune.ttf'), 45, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	infoText.borderSize = 2.5;
	infoText.alpha = 0;
    infoText.zIndex = 6;
	infoText.antialiasing= false;
	add(infoText);

    yesText = new FlxText(900, 540);
	yesText.setFormat(Paths.font('Deltarune.ttf'), 50, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	yesText.borderSize = 2.5;
	yesText.alpha = 0;
    yesText.zIndex = 6;
	yesText.antialiasing= false;
	add(yesText);

    noText = new FlxText(300, 540);
	noText.setFormat(Paths.font('Deltarune.ttf'), 50, FlxColor.YELLOW, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	noText.borderSize = 2.5;
	noText.alpha = 0;
    noText.zIndex = 6;
	noText.antialiasing= false;
	add(noText);

	//text propreties
	yesText.text = "Yes";
	noText.text = "No";
	warningText.text = "Warning";
	infoText.text = "Mew4Mew is really heavy when it comes to modchart difficulty.\nIf you cannot read modcharts that swap your scroll direction\nor complex movements then it is recommended to turn them off.\n\nTurn Modcharts on?";

	infoText.screenCenter();
	warningText.screenCenter(FlxAxes.X);


	heart.x = noText.x + noText.width/2 - 10;


	for (i in[warningText, infoText, yesText, noText, heart]){
		i.camera = menuCam;
		FlxTween.tween(i, {alpha: 1}, 2, {ease: FlxEase.quartOut});
	};

	new FlxTimer().start(1, (t) -> {
		choosing = true;
	});

	FlxG.sound.play(Paths.sound('scroll reverb'));
}

function onUpdate() {
	if (choosing) {
		if (FlxG.keys.justPressed.LEFT)
			scroll(0);
		if (FlxG.keys.justPressed.RIGHT)
			scroll(1);

		if (FlxG.keys.justPressed.ENTER)
			confirm(1);
	}
}

function scroll(where){
	FlxG.sound.play(Paths.sound('scrollMenu'));


	//no
    if (where == 0){
		yesText.color = FlxColor.WHITE;
		noText.color = FlxColor.YELLOW;
		heartTween = FlxTween.tween(heart, {x: noText.x + noText.width/2 - 10}, 0.1, {ease: FlxEase.cubeOut});		
	}

	//yes
	if (where == 1){
		yesText.color = FlxColor.YELLOW;
		noText.color = FlxColor.WHITE;
		heartTween = FlxTween.tween(heart, {x: yesText.x + yesText.width/2 - 10}, 0.1, {ease: FlxEase.cubeOut});
    }

	
	curSelected = where;
}

function confirm(){
	FlxG.sound.play(Paths.sound('confirmMenu'));
	if(curSelected == 0){
		ClientPrefs.modcharts = false;
	}else{
		ClientPrefs.modcharts = true;
	}

	for (i in[warningText, infoText, yesText, noText, heart]){
		i.camera = menuCam;
		FlxTween.tween(i, {alpha: 0}, 1, {ease: FlxEase.quartOut});
	};

	new FlxTimer().start(1, (t) -> {
		ClientPrefs.flush();
		FlxG.save.data.firstTime = false;
		FlxG.switchState(() -> new TitleState());	
	});
}



