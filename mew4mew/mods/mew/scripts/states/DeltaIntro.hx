import funkin.utils.CameraUtil;
import flixel.sound.FlxSound;
import funkin.states.MainMenuState;
import funkin.scripting.ScriptedState;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;
import funkin.api.DiscordClient;


//images
var del:FlxSprite;
var ta:FlxSprite;
var rune:FlxSprite;
var heart:FlxSprite;
var deltaTrans:FlxSprite;
var starsLoop:FlxBackdrop;
var starsLoop2:FlxBackdrop;
var gradient:FlxBackdrop;
var star1:FlxSprite;
var blackFade:FlxSprite;
var allowInput:Bool;

//skit intro
var pink:FlxSprite;
var skit:FlxSprite;
var heart:FlxSprite;


function onLoad() {
	checkerLoop = true;
	automatedDiscord = false;
	allowInput = false;
	DiscordClient.changePresence("Entering the Date room");


	mainCam = new FlxCamera();
	mainCam.bgColor = null;
	FlxG.cameras.add(mainCam, false);

//-------delta intro--------//
	gradient = new FlxBackdrop(Paths.image("ui/menus/splash/gradient"), FlxAxes.XY, 0, 0);
	gradient.camera = mainCam;
	gradient.scale.set(10, 120);
	gradient.antialiasing = false;
	gradient.zIndex = 0;
	add(gradient);

	starsLoop2 = new FlxBackdrop(Paths.image("ui/menus/splash/stars loop"), FlxAxes.XY, 0, 0);
	starsLoop2.camera = mainCam;
	starsLoop2.scale.set(2, 2);
	starsLoop2.antialiasing = false;
	starsLoop2.angle = 0;
	starsLoop2.zIndex = 1;
	add(starsLoop2);

	starsLoop = new FlxBackdrop(Paths.image("ui/menus/splash/star loop big"), FlxAxes.XY, 0, 0);
	starsLoop.camera = mainCam;
	starsLoop.antialiasing = false;
	starsLoop.angle = 0;
	starsLoop.zIndex = 2;
	add(starsLoop);

	black = new FlxSprite(0 ,0).makeGraphic(130, 720, FlxColor.BLACK);
	black.camera = mainCam;
	black.zIndex = 1;
	black.alpha = 1;
	add(black);

	black2 = new FlxSprite(1150, 0).makeGraphic(1150, 720, FlxColor.BLACK);
	black2.camera = mainCam;
	black2.zIndex = 1;
	black2.alpha = 1;
	add(black2);

	deltaTrans = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/deltarune transparent"));
	deltaTrans.antialiasing = false;
	deltaTrans.scale.set(2, 2);
	deltaTrans.zIndex = 5;
	deltaTrans.screenCenter(FlxAxes.X);
	deltaTrans.screenCenter(FlxAxes.Y);
	deltaTrans.camera = mainCam;
	add(deltaTrans);

	del = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/del"));
	del.antialiasing = false;
	del.scale.set(2, 2);
	del.zIndex = 6;
	del.screenCenter(FlxAxes.X);
	del.screenCenter(FlxAxes.Y);
	del.camera = mainCam;
	add(del);

	ta = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/ta"));
	ta.antialiasing = false;
	ta.scale.set(2, 2);
	ta.zIndex = 6;
	ta.screenCenter(FlxAxes.X);
	ta.screenCenter(FlxAxes.Y);
	ta.camera = mainCam;
	add(ta);

	rune = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/rune"));
	rune.antialiasing = false;
	rune.scale.set(2, 2);
	rune.zIndex = 6;
	rune.screenCenter(FlxAxes.X);
	rune.screenCenter(FlxAxes.Y);
	rune.camera = mainCam;
	add(rune);

	deltaHeart = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/heart"));
	deltaHeart.antialiasing = false;
	deltaHeart.scale.set(2, 2);
	deltaHeart.zIndex = 7;
	deltaHeart.screenCenter(FlxAxes.X);
	deltaHeart.screenCenter(FlxAxes.Y);
	deltaHeart.camera = mainCam;
	add(deltaHeart);

	star1 = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/star"));
	star1.antialiasing = false;
	star1.scale.set(2, 2);
	star1.zIndex = 8;
	star1.screenCenter(FlxAxes.X);
	star1.screenCenter(FlxAxes.Y);
	star1.camera = mainCam;
	add(star1);

	blackFade = new FlxSprite().makeGraphic(1280, 720, FlxColor.BLACK);
	blackFade.camera = mainCam;
	blackFade.zIndex = 10;
	blackFade.alpha = 0;
	add(blackFade);

//-------skit intro--------//
	skit = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/splash/skit"));
	skit.antialiasing= true;
	skit.camera = mainCam;
	skit.scale.set(2, 2);
	skit.screenCenter(FlxAxes.X);
	skit.screenCenter(FlxAxes.Y);
	add(skit);

	pink = new FlxSprite(-100, 0);
	pink.frames = Paths.getSparrowAtlas('ui/menus/splash/Pink-Pixel');
	pink.animation.addByPrefix('idleDown', 'Pink-Pixel idleDown', 6, true);
	pink.animation.addByPrefix('idleUp', 'Pink-Pixel idleUp', 6, true);
	pink.animation.addByPrefix('idleLeft', 'Pink-Pixel idleLeft', 6, true);
	pink.animation.addByPrefix('idleRight', 'Pink-Pixel idleRight', 6, true);
	pink.animation.addByPrefix('walkDown', 'Pink-Pixel walkDown', 6, true);
	pink.animation.addByPrefix('walkLeft', 'Pink-Pixel walkLeft', 6, true);
	pink.animation.addByPrefix('walkUp', 'Pink-Pixel walkUp', 6, true);
	pink.animation.addByPrefix('walkRight', 'Pink-Pixel walkRight', 6, true);
	pink.animation.addByPrefix('laugh', 'Pink-Pixel laugh', 6, true);
	pink.animation.addByPrefix('run', 'Pink-Pixel run', 6, true);
	pink.animation.addByPrefix('kiss', 'Pink-Pixel kiss', 6, false);
	pink.animation.play('walkRight');
	pink.scale.set(3, 3);
	pink.antialiasing= false;
	pink.camera = mainCam;
	pink.screenCenter(FlxAxes.Y);
	add(pink);

	heart = new FlxSprite(520, 0).loadGraphic(Paths.image("ui/menus/splash/pink heart"));
	heart.antialiasing= false;
	heart.camera = mainCam;
	heart.scale.set(3, 3);
	heart.screenCenter(FlxAxes.Y);
	heart.y = heart.y - 20;
	add(heart);

	for(i in [del, ta, rune, gradient, deltaHeart, star1, starsLoop, starsLoop2, deltaTrans, skit, heart]){
		i.alpha = 0;
	}
	
	var randomIntro:Int = FlxG.random.int(0, 20);
	new FlxTimer().start(1, (t) -> {
		allowInput = true;
		if(randomIntro == 5){
			altIntro();
		}

		if(randomIntro != 5){
			deltaIntro();
		}	
	});
}

function onUpdate(elapsed){
	gradient.x += 5 * (elapsed * 60);
	starsLoop.x -= 0.5 * (elapsed * 60);
	starsLoop.y -= 0.5 * (elapsed * 60);
	starsLoop2.x -= 1 * (elapsed * 60);
	starsLoop2.y -= 1 * (elapsed * 60);

	if (allowInput == true){
		if (FlxG.keys.justPressed.ENTER)
			buttonConfirm();
	}
}

function deltaIntro(){
	FlxTransitionableState.skipNextTransIn = true;
	deltaTrans.alpha = 1;
	FlxG.sound.play(Paths.sound('splash'));

	new FlxTimer().start(0.25, (t) -> {
		FlxTween.tween(del, {alpha: 1}, 1, {ease: FlxEase.quartOut});	
	});
	
	new FlxTimer().start(0.85, (t) -> {
		FlxTween.tween(ta, {alpha: 1}, 1, {ease: FlxEase.quartOut});
		FlxTween.tween(deltaHeart, {alpha: 1}, 1, {ease: FlxEase.quartOut});
	});

	new FlxTimer().start(1.5, (t) -> {
		FlxTween.tween(rune, {alpha: 1}, 1, {ease: FlxEase.quartOut});
	});

	new FlxTimer().start(2.5, (t) -> {
		FlxTween.tween(gradient, {alpha: 1}, 0.25, {ease: FlxEase.quartOut});
		FlxTween.tween(starsLoop, {alpha: 1}, 0.25, {ease: FlxEase.quartOut});
		FlxTween.tween(starsLoop2, {alpha: 0.25}, 0.25, {ease: FlxEase.quartOut});	
		for (i in [del, ta, rune]){
			FlxTween.tween(i, {alpha: 0}, 2, {ease: FlxEase.quartInOut});
		}
	});

	new FlxTimer().start(6, (t) -> {
		FlxTween.tween(blackFade, {alpha: 1}, 2, {ease: FlxEase.linear});	
	});

	new FlxTimer().start(8, (t) -> {
		FunkinSound.playMusic(Paths.music('freakyMenu'), 2);
		FlxG.switchState(() -> new MainMenuState());	
	});
}

function altIntro(){
	new FlxTimer().start(1, (t) -> {
		FlxG.sound.play(Paths.sound('menu/save'));	
		FlxTween.tween(skit, {alpha: 1}, 1, {ease: FlxEase.quartOut});
	});

	new FlxTimer().start(2, (t) -> {
		FlxTween.tween(pink, {x: 480}, 3, {ease: FlxEase.linear, onComplete: ()->{
			pink.animation.play('idleRight');
		}});
	});

	new FlxTimer().start(6, (t) -> {
		pink.animation.play("kiss");
		FlxG.sound.play(Paths.sound('flowery coin'));	
		heart.alpha = 1;
		FlxTween.tween(heart, {y: heart.y - 50}, 2, {ease: FlxEase.quartOut});
		FlxTween.tween(heart, {alpha: 0}, 3, {ease: FlxEase.quartOut});
	});
	
	new FlxTimer().start(8, (t) -> {
		FunkinSound.playMusic(Paths.music('freakyMenu'), 0.5);
		FlxG.switchState(() -> new MainMenuState());	
	});
}

function buttonConfirm() {
	FunkinSound.playMusic(Paths.music('freakyMenu'), 0.5);
	FlxG.switchState(() -> new MainMenuState());
}
