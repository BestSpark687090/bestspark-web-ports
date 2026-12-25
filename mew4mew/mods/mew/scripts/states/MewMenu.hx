import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.states.FreeplayState;
import funkin.states.editors.MasterEditorMenu;
import funkin.states.options.CreditsState;
import funkin.states.options.OptionsState;
import funkin.scripting.ScriptedState;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;
import funkin.api.DiscordClient;
import funkin.audio.FunkinSound;

typedef DialogueData = {
	subtitle:String,
	image:String,
	delay:Int,
	explode:Bool
}


//menu shit
var allowInput = false;
var curSelected = 0;
var optionSelected = "Freeplay";

//texts
var freeplayText:FlxText;
var optionText:FlxText;
var creditsText:FlxText;

//images
var border:FlxSprite;
var borderShadow:FlxSprite;
var songBG:FlxSprite;
var checker:FlxBackdrop;
var dateGradient:FlxSprite;
var pink:FlxSprite;
var logo:FlxSprite;

//menu options
var selections = ['Freeplay', 'Options', 'Credits',];

//cam
var freeplayCam:FlxCamera;
var mainCam:FlxCamera;

var checkerLoop:Bool;

var textTween:FlxTween;


var pinkVariations = ["pink casual", "pink stunlock", "pink annoyed"];
var pinkVoice = FlxSound;
var subtitle = FlxText;
var clickCounter = 0;
var pinkClickable = true;

var mewDialogue:Array<DialogueData> = [
	{
		subtitle: "empty thing idgaf",
		image: "stunlock",
		delay: 2,
		explode: false
	},


	{
		subtitle: "Hey! What gives?",
		image: "stunlock",
		delay: 2,
		explode: false
	},

	{
		subtitle: "Surely you have better things to click on Mew.",
		image: "casual",
		delay: 2.5,
		explode: false
	},

	{
		subtitle: "Hah! You think you are real funny...",
		image: "annoyed",
		delay: 2.75,
		explode: false
	},

	{
		subtitle: "Ok you can stop now it's getting annoying.",
		image: "annoyed",
		delay: 3,
		explode: false
	},

	{
		subtitle: "If you do this one more time, I'll... I'll explode!",
		image: "stunlock",
		delay: 4,
		explode: false
	},

	{
		subtitle: "AAAHHHHH!!!",
		image: "casual",
		delay: 5,
		explode: true
	},

];



var pinkDialogues = ["lol unused space", "Hey! What gives?", "Surely you have better things to click on Mew.", "Hah! You think you are real funny...", "Ok you can stop now it's getting annoying.", "If you do this one more time, I'll... I'll explode!", "AAAHHHHH!!!"];
var pinkSpeak =["bro", "pink stunlock", "pink casual", "pink annoyed", "pink stunlock", "pink stunlock"]; //this is so stupid

var e = 0;


function onLoad() {
	FlxG.mouse.visible = true;
	checkerLoop = true;
	automatedDiscord = false;
	persistentDraw = true;
	persistentUpdate = true;
	DiscordClient.changePresence("Choosing a Date");

	freeplayCam = new FlxCamera();
	freeplayCam.bgColor = FlxColor.WHITE;
	FlxG.cameras.add(freeplayCam, false);

	mainCam = new FlxCamera();
	mainCam.bgColor = null;
	FlxG.cameras.add(mainCam, false);

//---------MAKING IMAGES---------------//
	checker = new FlxBackdrop(Paths.image("ui/menus/universal/gridPink"), FlxAxes.XY, 0, 0);
	checker.scale.set(3, 3);
	checker.antialiasing = false;
	checker.alpha = 0.75;
	checker.zIndex = 0;
	add(checker);

	borderShadow = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/universal/borderBlack"));
	borderShadow.antialiasing = false;
	borderShadow.scale.set(3, 3);
	borderShadow.x = 487;
	borderShadow.screenCenter(FlxAxes.Y);
	borderShadow.zIndex = 0;
	borderShadow.color = FlxColor.BLACK;
	borderShadow.alpha = 0.5;
	add(borderShadow);

	songBG = new FlxSprite(550, 200).loadGraphic(Paths.image("ui/menus/freeplay/songBg/House"));
	songBG.antialiasing = false;
	songBG.scale.set(3, 3);
	songBG.zIndex = 1;
	songBG.alpha = 1;
	add(songBG);

	//lol i don't remember the name of the image
	pink = new FlxSprite(545, 180).loadGraphic(Paths.image("ui/menus/main/Pink/" + pinkVariations[0]));
	pink.antialiasing = true;
	pink.scale.set(0.25, 0.25);
	pink.updateHitbox();
	pink.zIndex = 2;
	add(pink);

	explosion = new FlxSprite(pink.x + 150, pink.y + 250);
	explosion.frames = Paths.getSparrowAtlas('ui/menus/main/explosion');
	explosion.animation.addByPrefix('Idle', 'explosion Idle', 16, false);
	explosion.animation.play('Idle');
	explosion.scale.set(6, 7);
	explosion.antialiasing= false;
	explosion.visible = false;
	add(explosion);

	logo = new FlxSprite(-340, -200).loadGraphic(Paths.image("ui/menus/main/logo"));
	logo.antialiasing = true;
	logo.scale.set(0.15, 0.15);
	logo.alpha = 0;
	logo.zIndex = 2;
	add(logo);

	dateGradient = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/main/gradient"));
	dateGradient.antialiasing = false;
	dateGradient.scale.set(40, 15);
    dateGradient.x = 621;
	dateGradient.zIndex = 3;
	dateGradient.alpha = 0.5;
	add(dateGradient);

	border = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/universal/borderBlack"));
	border.antialiasing = false;
	border.scale.set(3, 3);
    border.screenCenter(FlxAxes.X);
	border.screenCenter(FlxAxes.Y);
	border.zIndex = 4;
	add(border);

//---------MAKING TEXT---------------//
    freeplayText = new FlxText();
	freeplayText.setFormat(Paths.font('Deltarune.ttf'), 65, FlxColor.YELLOW, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	freeplayText.borderSize = 4;
	freeplayText.x = 580;
	freeplayText.y = 260;
    freeplayText.zIndex = 6;
	freeplayText.antialiasing= false;
	add(freeplayText);

    optionsText = new FlxText();
	optionsText.setFormat(Paths.font('Deltarune.ttf'), 65, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	optionsText.borderSize = 4;
	optionsText.x = 580;
	optionsText.y = 800;
    optionsText.zIndex = 6;
	optionsText.antialiasing= false;
	add(optionsText);

	creditsText = new FlxText();
	creditsText.setFormat(Paths.font('Deltarune.ttf'), 65, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	creditsText.borderSize = 4;
	creditsText.x = 580;
	creditsText.y = 540;
    creditsText.zIndex = 6;
	creditsText.antialiasing= false;
	add(creditsText);

	subtitle = new FlxText();
	subtitle.setFormat(Paths.font('Deltarune.ttf'), 40, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	subtitle.borderSize = 3;
	subtitle.y = 50;
    subtitle.zIndex = 6;
	subtitle.antialiasing= false;
	subtitle.alpha = 0;
	subtitle.screenCenter(FlxAxes.X);
	subtitle.updateHitbox();
	add(subtitle);

	

	//setting text
	freeplayText.text = selections[0];
	optionsText.text = selections[1];
	creditsText.text = selections[2];

	//setting text pos
	freeplayText.x = 200;
	optionsText.x = freeplayText.x + 25;
	creditsText.x = freeplayText.x + 25 * 2;

	freeplayText.y = 500;
	optionsText.y = 500;
	creditsText.y = 500;

	freeplayText.alpha = 0;
	optionsText.alpha = 0;
	creditsText.alpha = 0;
	
	//cameras
	freeplayText.camera = mainCam;
	optionsText.camera = mainCam;
	creditsText.camera = mainCam;
	subtitle.camera = mainCam;

	pink.camera = freeplayCam;
	explosion.camera = freeplayCam;
	dateGradient.camera = freeplayCam;
	checker.camera = freeplayCam;
	borderShadow.camera = freeplayCam;
	songBG.camera = freeplayCam;
	border.camera = freeplayCam;
	logo.camera = freeplayCam;

	
	
	
	//idk bruh
	freeplayCam.zoom = 1.5;
	pink.y = pink.y + 320;
	dateGradient.y = 600;
		
	//lots of things happening for 0.75 sec
	FlxTween.tween(freeplayText, {y: 400}, 0.65, {ease: FlxEase.quartOut});
	FlxTween.tween(creditsText, {y: 600}, 0.65, {ease: FlxEase.quartOut});
	FlxTween.tween(pink, {y: 267}, 0.75, {ease: FlxEase.quartOut, onComplete: ()->{
		pink.updateHitbox();
	}});
	FlxTween.tween(dateGradient, {y: 460}, 0.75, {ease: FlxEase.quartOut});
	
	for (i in [songBG, border, borderShadow]){
		i.y += 150;
	}

	for (i in [freeplayText, creditsText, optionsText, logo]){
		textTween=FlxTween.tween(i, {alpha: 1}, 0.5, {ease: FlxEase.linear});
	}

	new FlxTimer().start(0.5, (t) -> {
		allowInput = true;		
	});
}

function onUpdate(elapsed) {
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

	if (allowInput) {
		if (FlxG.keys.justPressed.UP)
			scrollButton(-1);
		if (FlxG.keys.justPressed.DOWN)
			scrollButton(1);
		if (FlxG.keys.justPressed.ENTER)
			buttonConfirm();
		if (FlxG.keys.justPressed.ESCAPE || FlxG.keys.justPressed.BACKSPACE){
			
		}

		if (FlxG.keys.justPressed.SEVEN){
			allowInput = false;
			FlxG.switchState(MasterEditorMenu);
		}
		
		if (FlxG.mouse.overlaps(pink)){
			if (FlxG.mouse.justPressed){
				if(pinkClickable){
					pinkClick();
				}
			}
		}
	}
}




function scrollButton(where){
    curSelected = curSelected + where;
	FlxG.sound.play(Paths.sound('menu/scroll'));
		
	if (curSelected > 2){
       	curSelected = 0;
   	}

    if (curSelected < 0){
        curSelected = 2;
    }

	if (curSelected == 0){
        freeplayText.color = FlxColor.YELLOW;
        optionsText.color = FlxColor.WHITE;
		creditsText.color = FlxColor.WHITE;
		optionSelected = selections[curSelected];
    }

    if (curSelected == 1){
        freeplayText.color = FlxColor.WHITE;
        optionsText.color = FlxColor.YELLOW;
		creditsText.color = FlxColor.WHITE;
		optionSelected = selections[curSelected];
    }

	if (curSelected == 2){
        freeplayText.color = FlxColor.WHITE;
        optionsText.color = FlxColor.WHITE;
		creditsText.color = FlxColor.YELLOW;
		optionSelected = selections[curSelected];
    }

	//trace(curSelected);
	//trace(optionSelected);
}





//absolute bullshit going on here
function buttonConfirm() {
	allowInput = false;
	checkerLoop = false;
	FlxG.sound.play(Paths.sound('menu/select'));
	
	switch (curSelected) {
		case 0:
			freeplayTransition();
		case 1:
			optionsTransition();
		case 2:
			creditsTransition();			
	}
}







function freeplayTransition(){
	pink.loadGraphic(Paths.image('ui/menus/main/Pink/pink nya hd'));
	FlxTransitionableState.skipNextTransIn = true;
	FlxTransitionableState.skipNextTransOut = true;

	FlxTween.tween(logo, {alpha: 0}, 0.2, {ease: FlxEase.linear});

	bgTween = FlxTween.color(songBG, 1, FlxColor.WHITE, FlxColor.BLACK, {ease: FlxEase.linear});
	FlxTween.tween(checker, {x: 0, y: 0}, 1, {ease: FlxEase.cubeInOut});
	
	FlxTween.tween(dateGradient, {y: dateGradient.y + 200}, 0.5, {ease: FlxEase.cubeIn, onComplete: ()->{
		dateGradient.visible = false;
	}});

	FlxTween.num(0.3, 0.25, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
		pink.scale.set(t.value, 0.25);		
	}});

	if(textTween != null){
		textTween.cancel();
	}

	for (i in [freeplayText, optionsText, creditsText]){
		textTween=FlxTween.tween(i, {alpha: 0}, 0.2, {ease: FlxEase.circOut});
	}

	FlxTween.tween(pink, {y: pink.y + 320}, 0.5, {ease: FlxEase.backIn, onComplete: ()->{
		pink.visible = false;
	}});

	FlxTween.num(1, 1.1, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
		freeplayText.scale.set(t.value, t.value);
	}});

	FlxTween.tween(freeplayCam, {zoom: 1}, 1, {ease: FlxEase.cubeInOut});

	new FlxTimer().start(0.5, (t) -> {
		for (i in [songBG, border, borderShadow]){
			FlxTween.tween(i, {y: i.y - 150}, 1, {ease: FlxEase.backInOut});
		}		
	});
	
	new FlxTimer().start(1.5, (t) -> {
		FlxG.switchState(() -> new FreeplayState());		
	});
}



function optionsTransition(){
	OptionsState.onPlayState = false;
	pink.loadGraphic(Paths.image('ui/menus/main/Pink/pink nya hd'));
	FlxTransitionableState.skipNextTransIn = false;
	FlxTransitionableState.skipNextTransOut = false;

	FlxTween.tween(checker, {x: 0, y: 0}, 1, {ease: FlxEase.cubeInOut});

	FlxTween.tween(logo, {alpha: 0}, 0.2, {ease: FlxEase.linear});

	FlxTween.tween(pink, {y: pink.y + 320}, 0.5, {ease: FlxEase.backIn, onComplete: ()->{
		pink.visible = false;
	}});

	FlxTween.num(0.3, 0.25, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
		pink.scale.set(t.value, 0.25);		
	}});

	FlxTween.tween(dateGradient, {y: dateGradient.y + 200}, 0.5, {ease: FlxEase.cubeIn, onComplete: ()->{
		dateGradient.visible = false;
	}});
	
	if(textTween != null){
		textTween.cancel();
	}

	for (i in [freeplayText, optionsText, creditsText]){
		textTween=FlxTween.tween(i, {alpha: 0}, 0.2, {ease: FlxEase.circOut});
	}

	FlxTween.color(songBG, 1, FlxColor.WHITE, FlxColor.BLACK, {ease: FlxEase.linear});

	FlxTween.num(1, 1.1, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
		optionsText.scale.set(t.value, t.value);
	}});

	FlxTween.tween(freeplayCam, {zoom: 2.05}, 1, {ease: FlxEase.cubeInOut});
	for (i in [songBG, border, borderShadow]){
			FlxTween.tween(i, {y: i.y - 27, x: i.x + 6.5}, 1, {ease: FlxEase.cubeInOut});
		}

	
	
	new FlxTimer().start(1, (t) -> {
		FlxG.switchState(() -> new OptionsState());		
	});
}

function creditsTransition(){
	pink.loadGraphic(Paths.image('ui/menus/main/Pink/pink nya hd'));
	FlxTransitionableState.skipNextTransIn = true;
	FlxTransitionableState.skipNextTransOut = true;

	FlxTween.tween(checker, {x: 0, y: 0}, 1, {ease: FlxEase.cubeInOut});

	FlxTween.tween(dateGradient, {y: dateGradient.y + 200}, 0.5, {ease: FlxEase.cubeIn, onComplete: ()->{
		dateGradient.visible = false;
	}});

	FlxTween.tween(logo, {alpha: 0}, 0.2, {ease: FlxEase.linear});

	if(textTween != null){
		textTween.cancel();
	}

	for (i in [freeplayText, optionsText, creditsText]){
		textTween=FlxTween.tween(i, {alpha: 0}, 0.2, {ease: FlxEase.circOut});
	}

	FlxTween.tween(pink, {y: pink.y + 320}, 0.5, {ease: FlxEase.backIn, onComplete: ()->{
		pink.visible = false;
	}});

	FlxTween.num(0.3, 0.25, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
		pink.scale.set(t.value, 0.25);		
	}});

	FlxTween.num(1, 1.1, 0.5, {ease: FlxEase.backOut, onUpdate: (t)->{
		creditsText.scale.set(t.value, t.value);
	}});

	FlxTween.tween(freeplayCam, {zoom: 1}, 1, {ease: FlxEase.cubeInOut});

	new FlxTimer().start(0.5, (t) -> {
		for (i in [songBG, border, borderShadow]){
			FlxTween.tween(i, {y: i.y - 150}, 1, {ease: FlxEase.backInOut});
		}		
	});
	
	new FlxTimer().start(1.5, (t) -> {
		FlxG.switchState(() -> new CreditsState());		
	});
}


function goBack(){
	allowInput = false;
	FlxTransitionableState.skipNextTransIn = false;
	FlxTransitionableState.skipNextTransOut = true;
	FlxG.switchState(() -> new TitleState());
}



function pinkClick(){
	allowInput = false;
	pinkClickable = false;
	clickCounter += 1;



	subtitle.text = mewDialogue[clickCounter].subtitle;
	subtitle.screenCenter(FlxAxes.X);
	FlxTween.tween(subtitle, {alpha: 1}, 0.1);

	FlxTween.tween(FlxG.sound.music, {volume: 0.25}, 0.25);

	pinkVoice = FlxG.sound.play(Paths.sound('menu lines/line ' + clickCounter));
	pinkVoice.play();
	pink.loadGraphic(Paths.image('ui/menus/main/Pink/pink ' + mewDialogue[clickCounter].image));

	if(!mewDialogue[clickCounter].explode){
		new FlxTimer().start(mewDialogue[clickCounter].delay, (t) -> {
			pinkClear();		
		});
	}else{
		pinkClear();
	}
	//trace(clickCounter);
}


function pinkClear(){
	if(clickCounter >= 6){
		pinkClickable = false;
		explosion.animation.play("Idle");
		explosion.visible = true;
		pink.visible = false;
		FlxG.sound.play(Paths.sound('explosion'));

		FlxTimer.wait(1, () -> {
			explosion.visible = false;
		});

		FlxTimer.wait(3.1, () -> {
			subtitle.text = "(I added that for fun I don't care)";
			subtitle.screenCenter(FlxAxes.X);
		});

		new FlxTimer().start(mewDialogue[clickCounter].delay, (t) -> {
			FlxTween.tween(subtitle, {alpha: 0}, 0.25);

			FlxTween.tween(FlxG.sound.music, {volume: 1}, 0.25, {onComplete: ()->{
				if(clickCounter < 6){
					pinkClickable = true;
				}
			}});	
		});
		
	}else{
		pink.loadGraphic(Paths.image('ui/menus/main/Pink/pink casual'));
	}

	allowInput = true;

	if(!mewDialogue[clickCounter].explode){
		FlxTween.tween(subtitle, {alpha: 0}, 0.25);

		FlxTween.tween(FlxG.sound.music, {volume: 1}, 0.25, {onComplete: ()->{
			if(clickCounter < 6){
				pinkClickable = true;
			}
		}});
	}
}


