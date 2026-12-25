import funkin.utils.CameraUtil;
import funkin.api.DiscordClient;


//CAMERA EFFECT BOOLS
var camDynamicZoom:Bool = false;
var bfAgain:Bool = true;
var cameraBounce:Bool = false;

var black:FlxSprite;
var blackBack:FlxSprite;

public var characterCam:FlxCamera;

function onLoad()
{
	characterCam = new FlxCamera(0, 0, 1280, 720, 1);
	characterCam.bgColor = null;
	FlxG.cameras.insert(characterCam, FlxG.cameras.list.indexOf(camGame) + 1, false);
	followingCams.push(characterCam);
	boyfriendGroup.camera = characterCam;
	dadGroup.camera = characterCam;


	if(DiscordClient.username != 'Unknown'){
		discordName = DiscordClient.username;
	}

	discordDialogue = new FlxText();
	discordDialogue.setFormat(Paths.font('Deltarune.ttf'), 35, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	discordDialogue.borderSize = 2;
	discordDialogue.letterSpacing = 1;
    discordDialogue.zIndex = 6;
	discordDialogue.antialiasing= false;
	discordDialogue.camera = camOther;

	discordDialogue.screenCenter(FlxAxes.X);
	discordDialogue.screenCenter(FlxAxes.Y);
	add(discordDialogue);


	//the actual sprite that makes the camera fade in and out
	black = new FlxSprite(-142, -141).makeGraphic(bg1.width, bg1.height, FlxColor.BLACK);
	black.zIndex = 99;
	black.scrollFactor.set();
	black.scale.set(2, 2);
	add(black);

	//sprite that darkens the background
	blackBack = new FlxSprite().makeGraphic(bg1.width, bg1.height, FlxColor.BLACK);
	blackBack.camera = camGame;
	add(blackBack);
	blackBack.zIndex = 0;
	blackBack.scale.set(2, 2);
}






//lowest zoom we can put on the stage is 0.5
function onCreatePost(){
	for (char in boyfriendGroup.members)
    	char.ghostsEnabled = false;

	for (char in dadGroup.members)
    	char.ghostsEnabled = false;

	addCharacterToList('macie', 1);


	if(!ClientPrefs.windowEffects){
		centerOne.visible = true;
		centerTwo.visible = true;
	}


	//for intro
	isCameraOnForcedPos = true;
	snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);
	camZooming = false;
	blackBack.alpha = 0.25;
	black.alpha = 1;
	camHUD.alpha = 0;
	defaultCamZoom = 0.6;
	camGame.zoom = 0.6;
	black.camera = characterCam;

	//reveal
	modManager.queueFuncOnce(16, ()->{
		FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});		
		FlxTween.tween(camHUD, {alpha: 1}, 0.5, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(272, ()->{
		FlxTween.tween(blackBack, {alpha: 0}, 0.5, {ease: FlxEase.linear});		
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		hoverTime = true;
		changeCharacter("macie", 1);
	});


	modManager.queueFuncOnce(528, ()->{
		discordDialogue.text = ("I'm having so much fun,");
		discordDialogue.screenCenter();
		black.alpha = 1;
		camHUD.alpha = 0;
	});

	modManager.queueFuncOnce(540, ()->{
		if(DiscordClient.username != 'Unknown'){
			discordDialogue.text = ("I'm having so much fun,\nwhat about you " + DiscordClient.username);
			discordDialogue.screenCenter();
		}else{
			discordDialogue.visible = false;
		}
	});

	modManager.queueFuncOnce(544, ()->{
		FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});	
		FlxTween.tween(camHUD, {alpha: 1}, 0.5, {ease: FlxEase.linear});		
		discordDialogue.visible = false;
	});

	if(!ClientPrefs.windowEffects){
		modManager.queueFuncOnce(800, ()->{
			black.alpha = 1;
			camHUD.alpha = 0;
		});

		modManager.queueFuncOnce(832, ()->{
			FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});	
			FlxTween.tween(camHUD, {alpha: 1}, 0.5, {ease: FlxEase.linear});
		});

		modManager.queueFuncOnce(1336, ()->{
			FlxTween.tween(camHUD, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		});
	
		modManager.queueFuncOnce(1344, ()->{	
			FlxTween.tween(camHUD, {alpha: 1}, crotchet/250, {ease: FlxEase.linear});
		});
	}
}

function onEndSong(){
	FlxG.save.data.vesselUnlocked = true;
	FlxG.switchState(() -> new FreeplayState());
}




