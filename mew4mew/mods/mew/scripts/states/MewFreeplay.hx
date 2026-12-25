import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.backend.Difficulty;
import funkin.states.MainMenuState;
import funkin.states.FreeplayState;
import funkin.scripting.ScriptedState;
import funkin.scripting.ScriptedSubstate;
import funkin.states.substates.GameplayChangersSubstate;
import funkin.states.PlayState;
import funkin.input.Controls;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;
import funkin.api.DiscordClient;
import funkin.audio.FunkinSound;
import funkin.backend.Conductor;



//menu shit
var controls = Controls.controls;
var choosingSongs = false;
var choosingMix = false;
var readingMix = false;
var songID = 0;
var mixID = 1;
var songSelected = "mew-4-mew";
var mixSelected = ["Legacy Mix", "Regular", "Meaner Mix"];
var mixes = ["legacy", "regular", "meaner"];
var black:FlxSprite;
var blackFade:FlxSprite;

//texts
var yuriText:FlxText;
var krisText:FlxText;
var difficultyText:FlxText;

//base ui images
var border:FlxSprite;
var house:FlxSprite;
var heart:FlxSprite;
var arrowUp:FlxSprite;
var arrowDown:FlxSprite;
var checker:FlxBackdrop;

//song backgrounds
var songBG:FlxSprite;


//song related arrays
var songs = ['Mew4Mew', 'Cutie Mew Mew Magic'];
var songNames = ['mew-4-mew', 'cutie-mewmew-magic'];
var songImage = ["School", "Cutie", "Vessel"];



//icons
var iconLeft:FlxSprite;
var iconRight:FlxSprite;
var iconImages = ["pinktes", "spirit", "BF", "face"];


//tweens
var heartTween:FlxTween;
var bgTween:FlxTween;
var iconTween:FlxTween;
var iconTweenLeft:FlxTween;
var iconTweenRight:FlxTween;
var checkerLoop:Bool;
var arrowTweenUp:FlxTween;
var arrowTweenDown:FlxTween;


//cam
var menuCam:FlxCamera;

var e = 0;


var vesselCounter = 0;





//this is coded like complete shit but it's cuz i don't want to use for loops to make objects like this
function onLoad() {
	if(FlxG.save.data.mixesUnlocked == null)
		FlxG.save.data.mixesUnlocked = false;

	if(FlxG.save.data.mixesInformed == null)
		FlxG.save.data.mixesInformed = false;

	if(FlxG.save.data.vesselUnlocked == null)
		FlxG.save.data.vesselUnlocked = false;


	checkerLoop = true;
	automatedDiscord = false;
	DiscordClient.changePresence("Choosing the Date scenario");

	menuCam = new FlxCamera();
	menuCam.bgColor = FlxColor.WHITE;
	FlxG.cameras.add(menuCam, false);

	persistentDraw = true;
	persistentUpdate = true;
	Paths.currentModDirectory = 'mew-mew';
	Difficulty.difficulties = ['Hard'];



//-------base ui images-------//
	checker = new FlxBackdrop(Paths.image("ui/menus/universal/gridPink"), FlxAxes.XY, 0, 0);
	checker.camera = menuCam;
	checker.scale.set(3, 3);
	checker.antialiasing = false;
	//checker.color = FlxColor.PINK;
	checker.alpha = 0.75;
	checker.angle = 0;
	checker.zIndex = 0;
	add(checker);

	iconLeft = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/freeplay/icon/pinktes"));
	iconLeft.camera = menuCam;
	//iconLeft.scale.set(3, 3);
	iconLeft.antialiasing = true;
	iconLeft.x = -300;
	iconLeft.y = 200;
	iconLeft.alpha = 1;
	iconLeft.angle = 0;
	iconLeft.zIndex = 0;
	add(iconLeft);

	iconRight = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/freeplay/icon/spirit"));
	iconRight.camera = menuCam;
	//iconRight.scale.set(-1, 1);
	iconRight.flipX = true;
	iconRight.antialiasing = true;
	iconRight.x = 1250;
	iconRight.y = 200;
	iconRight.alpha = 1;
	iconRight.angle = 0;
	iconRight.zIndex = 0;
	add(iconRight);

	black = new FlxSprite().makeGraphic(650, 500, FlxColor.BLACK);
	black.camera = menuCam;
	//black.scrollFactor.set();
	black.zIndex = 0;
	black.x = 310;
	black.y = 60;
	add(black);
	black.alpha = 1;

	borderShadow = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/universal/borderBlack"));
	borderShadow.antialiasing = false;
    borderShadow.camera = menuCam;
	borderShadow.scale.set(3, 3);
	borderShadow.x = 487;
	borderShadow.screenCenter(FlxAxes.Y);
	//borderShadow.y = 252;
	borderShadow.zIndex = 0;
	borderShadow.color = FlxColor.BLACK;
	borderShadow.alpha = 0.5;
	add(borderShadow);

	songBG = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/freeplay/songBg/School"));
	songBG.antialiasing = false;
    songBG.camera = menuCam;
	songBG.scale.set(0.75, 0.75);
    songBG.x = 214;
	songBG.y = 4;
	songBG.zIndex = 1;
	songBG.alpha = 1;
	//songBG.color = FlxColor.BLACK;
	add(songBG);

	border = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/universal/borderBlack"));
	border.antialiasing = false;
    border.camera = menuCam;
	border.scale.set(3, 3);
    border.screenCenter(FlxAxes.X);
	border.screenCenter(FlxAxes.Y);
	border.zIndex = 2;
	add(border);

//-------text + heart selector-------//
	heart = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/freeplay/selector"));
	heart.antialiasing = true;
	heart.scale.set(2, 2);
	//heart.screenCenter(FlxAxes.X);
	heart.y = 600;
	heart.zIndex = 3;
	heart.antialiasing = false;
	heart.camera = menuCam;
	heart.alpha = 0;
	add(heart);

    yuriText = new FlxText();
	yuriText.setFormat(Paths.font('Deltarune.ttf'), 37, FlxColor.YELLOW, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	yuriText.borderSize = 2.5;
	yuriText.x = 225;
	yuriText.y = 540;
	yuriText.alpha = 0;
    yuriText.zIndex = 6;
	yuriText.antialiasing= false;
	add(yuriText);

    krisText = new FlxText();
	krisText.setFormat(Paths.font('Deltarune.ttf'), 37, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	krisText.borderSize = 2.5;
	krisText.x = 750;
	krisText.y = 540;
	krisText.alpha = 0;
    krisText.zIndex = 6;
	krisText.antialiasing= false;
	add(krisText);

	vesselText = new FlxText();
	vesselText.setFormat(Paths.font('Deltarune.ttf'), 37, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	vesselText.borderSize = 2.5;
	vesselText.x = 925;
	vesselText.y = 540;
	vesselText.alpha = 0;
    vesselText.zIndex = 6;
	vesselText.antialiasing= false;
	add(vesselText);



	blackFade = new FlxSprite().makeGraphic(1280, 720, FlxColor.BLACK);
	blackFade.camera = menuCam;
	//black.scrollFactor.set();
	blackFade.zIndex = 8;
	add(blackFade);
	blackFade.alpha = 0;

	arrowUp = new FlxSprite(0, 150).loadGraphic(Paths.image("ui/menus/universal/arrow"));
	arrowUp.camera = menuCam;
	arrowUp.scale.set(4, 4);
	arrowUp.antialiasing = false;
	arrowUp.alpha = 0;
	arrowUp.screenCenter(FlxAxes.X);
	arrowUp.angle = -90;
	arrowUp.zIndex = 9;
	add(arrowUp);

	arrowDown = new FlxSprite(0, 350).loadGraphic(Paths.image("ui/menus/universal/arrow"));
	arrowDown.camera = menuCam;
	arrowDown.scale.set(4, 4);
	arrowDown.antialiasing = false;
	arrowDown.alpha = 0;
	arrowDown.screenCenter(FlxAxes.X);
	arrowDown.angle = 90;
	arrowDown.zIndex = 9;
	add(arrowDown);

	difficultyText = new FlxText(560, 225);
	difficultyText.setFormat(Paths.font('Deltarune.ttf'), 45, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	difficultyText.borderSize = 3;
	difficultyText.alpha = 0;
    difficultyText.zIndex = 10;
	difficultyText.antialiasing= false;
	add(difficultyText);

	informText = new FlxText(0, 0);
	informText.setFormat(Paths.font('Deltarune.ttf'), 40, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	informText.borderSize = 3;
	informText.alpha = 0;
    informText.zIndex = 10;
	informText.text = "You have unlocked alternative Mew4Mew Mixes!\n\nSelect Mew4Mew to play a mix of your choosing and enjoy\ndifferent versions of the same song.";
	informText.screenCenter();
	informText.antialiasing= false;
	add(informText);



	//text propreties
	yuriText.text = songs[0];
	krisText.text = songs[1];
	difficultyText.text = mixSelected[mixID];
	difficultyText.screenCenter(FlxAxes.X);
	yuriText.camera = menuCam;
	krisText.camera = menuCam;
	vesselText.camera = menuCam;
	difficultyText.camera = menuCam;
	informText.camera = menuCam;

	if (FlxG.save.data.vesselUnlocked){
		songs.push('Suki');
		songNames.push('Suki');
		songImage.push('Vessel');
		vesselText.text = songs[2];
		krisText.x = 500;

		FlxTween.tween(vesselText, {alpha: 1}, 0.5, {ease: FlxEase.quartOut});
	}else{
		vesselText.text = "???";
		vesselText.screenCenter(FlxAxes.X);
		vesselText.alpha = 0;
	}

	heart.x = yuriText.x + yuriText.width/2;

	iconTweenLeft=FlxTween.tween(iconLeft, {x: 0}, 0.75, {ease: FlxEase.quartOut});
	iconTweenRight=FlxTween.tween(iconRight, {x: 950}, 0.75, {ease: FlxEase.quartOut});

	bgTween = FlxTween.color(songBG, 0.25, FlxColor.BLACK, 0xFFFFFFFF, {ease: FlxEase.linear});

	for (i in[yuriText, krisText, heart]){
		FlxTween.tween(i, {alpha: 1}, 0.5, {ease: FlxEase.quartOut});
	};

	Conductor.bpm = 125;
	onBeatHit();

	FlxTween.tween(FlxG.sound.music, {pitch: 1}, 0.1);
	FlxTween.tween(FlxG.sound.music, {volume: 0.5}, 0.1);

	if(!FlxG.save.data.mixesInformed && FlxG.save.data.mixesUnlocked){
		readingMix = true;
		choosingSongs = false;
		FlxG.save.data.mixesInformed = true;
		choosingMix = false;
		FlxTween.tween(informText, {alpha: 1}, 0.75, {ease: FlxEase.quartOut});
		FlxTween.tween(blackFade, {alpha: 0.5}, 0.75, {ease: FlxEase.quartOut});
		
		
	}else{
		new FlxTimer().start(0.25, (t) -> {
			choosingSongs = true;
		});
	}
}

function onUpdate(elapsed) {
	e += elapsed;
	//arrowUp.x = (Math.cos(e*1)/0.5) + 630;
	arrowUp.y = (Math.sin(e*1)/1) + 170;
	//arrowDown.x = (Math.cos(e*1)/-0.5) + 630;
	arrowDown.y = (Math.sin(e*1)/-1) + 320;
	//difficultyText.angle = (Math.sin(e*1)/-1) + 0;

	//even though it's an flx backdrop we do this check in order to stop it from snapping to place upon state switch
	if (checkerLoop){
		checker.x += 0.5 * (elapsed * 60);
		checker.y += 0.5 * (elapsed * 30);
	}

	if (checker.x > 150){
		checker.x = 0;
	}

	if (checker.y > 150){
		checker.y = 0;
	}

	if (choosingSongs) {
		if (FlxG.keys.justPressed.LEFT)
			scrollSong(-1);
		if (FlxG.keys.justPressed.RIGHT)
			scrollSong(1);
		if (FlxG.keys.justPressed.ENTER)
			buttonConfirm();			
		if (FlxG.keys.justPressed.ESCAPE || FlxG.keys.justPressed.BACKSPACE)
			goMain();
		if (FlxG.keys.justPressed.CONTROL){
			persistentUpdate = false;
			choosingSongs = false;
			menuCam.alpha = 0.1;
			menuCam.bgColor = FlxColor.BLACK;
			openSubState(new GameplayChangersSubstate());
		}

		if (FlxG.keys.justPressed.ONE){
			if (ClientPrefs.inDevMode){
				FlxG.save.data.vesselUnlocked = true;
				FlxG.save.data.mixesUnlocked = true;
				FlxG.save.data.mixesInformed = true;
				trace("Vessel + mixes unlocked");
			}
		}

		if (FlxG.keys.justPressed.TWO){
			if (ClientPrefs.inDevMode){
				FlxG.save.data.vesselUnlocked = false;
				FlxG.save.data.mixesUnlocked = false;
				FlxG.save.data.mixesInformed = false;
				trace("Vessel + mixes locked");
			}
		}
	}

	

	if (choosingMix) {
		if (FlxG.keys.justPressed.DOWN)
			scrollMix(-1);
		if (FlxG.keys.justPressed.UP)
			scrollMix(1);
		if (FlxG.keys.justPressed.ENTER)
			buttonConfirm();
		if (FlxG.keys.justPressed.ESCAPE || FlxG.keys.justPressed.BACKSPACE)
			cancelYuri();
	}

	if (readingMix) {
		if (FlxG.keys.justPressed.ENTER)
			cancelYuri();
	}

	if (FlxG.sound.music != null)
   		Conductor.songPosition = FlxG.sound.music.time;
}

function scrollSong(where){
    songID = songID + where;
	FlxG.sound.play(Paths.sound('scrollMenu'));
	
	if (bgTween != null){
		bgTween.cancel();
	}

	if (songID > songs.length - 1){
       	songID = 0;
   	}

    if (songID < 0){
        songID = songs.length - 1;
    }

	//mew4mew
	if (songID == 0){
        yuriText.color = FlxColor.YELLOW;
        krisText.color = FlxColor.WHITE;
		vesselText.color = FlxColor.WHITE;

		heartTween = FlxTween.tween(heart, {x: yuriText.x + yuriText.width/2 - 10}, 0.1, {ease: FlxEase.cubeOut});

		iconLeft.visible = true;
		iconRight.visible = true;

		iconLeft.loadGraphic(Paths.image('ui/menus/freeplay/icon/' + iconImages[0]));
		iconRight.loadGraphic(Paths.image('ui/menus/freeplay/icon/' + iconImages[1]));
    }

	//cutie mew mew magic
    if (songID == 1){
        yuriText.color = FlxColor.WHITE;
        krisText.color = FlxColor.YELLOW;
		vesselText.color = FlxColor.WHITE;

		heartTween = FlxTween.tween(heart, {x: krisText.x + krisText.width/2}, 0.1, {ease: FlxEase.cubeOut});

		iconLeft.visible = true;
		iconRight.visible = true;
		
		iconLeft.loadGraphic(Paths.image('ui/menus/freeplay/icon/' + iconImages[0]));
		iconRight.loadGraphic(Paths.image('ui/menus/freeplay/icon/' + iconImages[2]));
	}

	//vessel
	if (songID == 2){
        yuriText.color = FlxColor.WHITE;
        krisText.color = FlxColor.WHITE;
		vesselText.color = FlxColor.YELLOW;

		heartTween = FlxTween.tween(heart, {x: vesselText.x + vesselText.width/2}, 0.1, {ease: FlxEase.cubeOut});
		
		iconLeft.visible = false;
		iconRight.visible = false;
	}

	bgTween = FlxTween.color(songBG, 0.25, 0xFF6A6A6A, 0xFFFFFFFF, {ease: FlxEase.linear});
	songBG.loadGraphic(Paths.image('ui/menus/freeplay/songBg/' + songImage[songID]));
	songSelected = songNames[songID];
	//trace(songNames[songID]);


	vesselCounter += 1;

	if (vesselCounter == 50){
		if(FlxG.save.data.vesselUnlocked == false){
			allowInput = false;
			choosingSongs = false;
			choosingMix = false;
			sukiIntro();
		}
	}
}

function scrollMix(where){
    mixID = mixID + where;
	FlxG.sound.play(Paths.sound('scrollMenu'));

	if(arrowTweenUp != null){
		arrowTweenUp.cancel();
	}

	if(arrowTweenDown != null){
		arrowTweenDown.cancel();
	}

	if(where == -1){
		arrowTweenDown = FlxTween.num(4.5, 4, 0.5, {ease: FlxEase.cubeOut, onUpdate: (t)->{
			arrowDown.scale.set(t.value, t.value);		
		}});
	}

	if(where == 1){
		arrowTweenUp = FlxTween.num(4.5, 4, 0.5, {ease: FlxEase.cubeOut, onUpdate: (t)->{
			arrowUp.scale.set(t.value, t.value);		
		}});
	}

	if (mixID > 2){
       	mixID = 0;
   	}

    if (mixID < 0){
        mixID = 2;
    }

	difficultyText.text = mixSelected[mixID];
	difficultyText.screenCenter(FlxAxes.X);
}

function goMain(){
	choosingSongs = false;
	checkerLoop = false;
	FlxTransitionableState.skipNextTransIn = true;
	FlxTransitionableState.skipNextTransOut = true;
	FlxG.sound.play(Paths.sound('confirmMenu'));
	
	FlxTween.tween(checker, {x: 0, y: 0}, 1, {ease: FlxEase.cubeInOut});
	bgTween = FlxTween.color(songBG, 0.5, 0xFFFFFFFF, FlxColor.BLACK, {ease: FlxEase.linear});
	iconTweenLeft=FlxTween.tween(iconLeft, {x: -300}, 0.75, {ease: FlxEase.backIn});
	iconTweenRight=FlxTween.tween(iconRight, {x: 1250}, 0.75, {ease: FlxEase.backIn});

	for (i in [songBG, border, borderShadow, black]){
		FlxTween.tween(i, {y: i.y + 150}, 1, {ease: FlxEase.cubeInOut});
	}

	for (i in [yuriText, krisText, vesselText, heart]){
		FlxTween.tween(i, {alpha: 0}, 0.25, {ease: FlxEase.linear});
	}

	new FlxTimer().start(0.5, (t) -> {
		FlxTween.tween(menuCam, {zoom: 1.5}, 1, {ease: FlxEase.cubeInOut});
	});

	new FlxTimer().start(1.05, (t) -> {
		songBG.loadGraphic(Paths.image('ui/menus/freeplay/songBg/house'));
		songBG.x = 550;
		songBG.y = 350;
		songBG.scale.set(3, 3);
		bgTween = FlxTween.color(songBG, 0.5, FlxColor.BLACK, 0xFFFFFFFF, {ease: FlxEase.linear});		
	});

	new FlxTimer().start(1.5, (t) -> {
		FlxG.switchState(() -> new MainMenuState());		
	});
}

function buttonConfirm() {
	FlxG.sound.play(Paths.sound('scrollMenu'));
	new FlxTimer().start(0.1, (t) -> {
	if(songID == 0 && FlxG.save.data.mixesUnlocked){
		showMixes();
	}else{
		loadSong();
	}			
	});
}

function showMixes(){
	if(choosingMix){
		loadSong();
		choosingMix = false;
		choosingSongs = false;
	}

	choosingSongs = false;
	choosingMix = true;

	FlxTween.tween(blackFade, {alpha: 0.5}, 0.25, {ease: FlxEase.quartOut});
	FlxTween.tween(arrowDown, {alpha: 1}, 0.25, {ease: FlxEase.quartOut});
	FlxTween.tween(arrowUp, {alpha: 1}, 0.25, {ease: FlxEase.quartOut});
	FlxTween.tween(difficultyText, {alpha: 1}, 0.25, {ease: FlxEase.quartOut});
}

function cancelYuri(){
	choosingSongs = true;
	choosingMix = false;

	for (i in[blackFade, arrowDown, arrowUp, difficultyText, informText]){
		FlxTween.tween(i, {alpha: 0}, 0.25, {ease: FlxEase.quartOut});
	}

	readingMix = false;
}

function loadSong(){
	choosingMix = false;
	choosingSongs = false;
	FlxTween.tween(menuCam, {zoom: 1.1}, 0.5, {ease: FlxEase.quartOut});
	iconLeft.angle = 20;
	iconRight.angle = -20;
	FlxTween.tween(iconLeft, {angle: 0}, 0.5, {ease: FlxEase.quartOut});
	FlxTween.tween(iconRight, {angle: 0}, 0.5, {ease: FlxEase.quartOut});

	if(songID != 0){
		PlayState.prepareForSong(songNames[songID], "hard", false);
		PlayState.isStoryMode = false;
	}else{
		if (mixID != 1){
			PlayState.prepareForSong(songNames[0] + "-" + mixes[mixID], "hard", false);
			PlayState.isStoryMode = false;
		}else{
			PlayState.prepareForSong(songNames[songID], "hard", false);
			PlayState.isStoryMode = false;
		}
	}

	new FlxTimer().start(0.5, (t) -> {
		FlxG.switchState(() -> {new PlayState();}, true);		
	});
}

function onBeatHit(){	
	if (curBeat % 2 == 0){
 		iconTween = FlxTween.num(1.1, 1, crotchet/1000, {ease: FlxEase.backOut, onUpdate: (t)->{
			//iconLeft.scale.set(t.value, t.value);
 			//iconRight.scale.set(t.value, t.value);	
 		}});
 	}
}


function onCloseSubState() {
	choosingSongs = true;
	menuCam.bgColor = FlxColor.WHITE;
	menuCam.alpha = 1;
}


function sukiIntro(){

	for (i in[krisText, yuriText, iconLeft, iconRight, difficultyText, border, borderShadow, arrowUp, arrowDown, songBG, black, checker]){
		i.visible = false;
	}

	menuCam.bgColor = FlxColor.BLACK;

	FlxTween.tween(FlxG.sound.music, {pitch: 0.1}, 1);
	FlxTween.tween(FlxG.sound.music, {volume: 0}, 1);


	new FlxTimer().start(1, (t) -> {
		FlxTween.tween(heart, {x: vesselText.x + vesselText.width/2 - 10}, 2, {ease: FlxEase.quintInOut, onComplete: ()->{
			vesselText.color = FlxColor.YELLOW;
			vesselText.alpha = 1;
			FlxG.sound.play(Paths.sound('creepy'));
		}});

		PlayState.prepareForSong("suki", "hard", false);
		PlayState.isStoryMode = false;
	});

	new FlxTimer().start(5, (t) -> {
		FlxG.switchState(() -> {new PlayState();}, true);	
	});



}
