import funkin.utils.CameraUtil;


//CAMERA EFFECT BOOLS
var camDynamicZoom:Bool = false;
var bfAgain:Bool = true;
var cameraBounce:Bool = false;

var black:FlxSprite;
var blackBack:FlxSprite;

//controls if character cam follow the rotation of camGame
var followRotation:Bool;

public var characterCam:FlxCamera;



function onLoad()
{
	characterCam = new FlxCamera(0, 0, 1280, 720, 1);
	characterCam.bgColor = null;
	FlxG.cameras.insert(characterCam, FlxG.cameras.list.indexOf(camGame) + 1, false);
	followingCams.push(characterCam);
	boyfriendGroup.camera = characterCam;
	dadGroup.camera = characterCam;

	//character layering (technically not necessary here and can also be done through stage.json)
	boyfriendGroup.zIndex = 6;
	dadGroup.zIndex = 5;

	//the actual sprite that makes the camera fade in and out
	black = new FlxSprite(-142, -141).makeGraphic(bg1.width, bg1.height, FlxColor.BLACK);
	black.camera = characterCam;
	black.zIndex = 0;
	black.scrollFactor.set();
	black.scale.set(2, 2);
	add(black);

	//sprite that darkens the background
	blackBack = new FlxSprite().makeGraphic(bg1.width, bg1.height, FlxColor.BLACK);
	blackBack.camera = camGame;
	blackBack.zIndex = 2;
	add(blackBack);
	blackBack.scale.set(2, 2);
}


//boyfriend zoom in from saltson
function onBeatHit(){
	if (curBeat % 2 == 1){
		if(camDynamicZoom){
			FlxTween.tween(camGame, {zoom: defaultCamZoom + 0.05}, crotchet/1000, {ease: FlxEase.cubeIn});	
			//FlxTween.tween(camFollow, {x: getCharacterCameraPos(boyfriend).x + 50}, crotchet/1000, {ease: FlxEase.cubeIn});
		}

		if(cameraBounce){
			FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x) - 250}, crotchet/1000, {ease: FlxEase.linear});
		}
	}
	
	if (curBeat % 2 == 0){
		if(camDynamicZoom){
			FlxTween.tween(camGame, {zoom: defaultCamZoom}, crotchet/1000, {ease: FlxEase.circOut});
		}


		if(cameraBounce){
			FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x) + 250}, crotchet/1000, {ease: FlxEase.linear});
		}
	}
}


//lowest zoom we can put on the stage is 0.4
function onCreatePost(){
	for (char in boyfriendGroup.members)
    	char.ghostsEnabled = false;

	for (char in dadGroup.members)
    	char.ghostsEnabled = false;



	//for intro
	isCameraOnForcedPos = true;
	snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);
	camZooming = false;
	blackBack.alpha = 0.5;
	black.alpha = 1;

	//reveal
	modManager.queueFuncOnce(32, ()->{
		if(!ClientPrefs.flashing){
			FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});
		}else{
			black.alpha = 0;
		}
		
			
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/750, {ease: FlxEase.cubeInOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
		isCameraOnForcedPos = false;
	});

	modManager.queueFuncOnce(156, ()->{
		isCameraOnForcedPos = true;		
		FlxTween.tween(camFollow, {x: bg1.getGraphicMidpoint().x, y: bg1.getGraphicMidpoint().y}, crotchet/750, {ease: FlxEase.backInOut});		
	});

	modManager.queueFuncOnce(272, ()->{
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/1000, {ease: FlxEase.backOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});


	modManager.queueFuncOnce(278, ()->{
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/1000, {ease: FlxEase.backOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});

	modManager.queueFuncOnce(284, ()->{
		black.alpha = 1;
		blackBack.alpha = 0;	
	});


	modManager.queueFuncOnce(288, ()->{
		isCameraOnForcedPos = false;
		if(!ClientPrefs.flashing){
			FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});
		}else{
			black.alpha = 0;
		}
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.backOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});

	modManager.queueFuncOnce(416, ()->{	
		isCameraOnForcedPos = true;	
		FlxTween.tween(camFollow, {x: bg1.getGraphicMidpoint().x, y: bg1.getGraphicMidpoint().y}, crotchet/500, {ease: FlxEase.quartInOut});
		FlxTween.tween(blackBack, {alpha: 0.25}, crotchet/1000, {ease: FlxEase.linear});	
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(428, ()->{
		FlxTween.tween(camGame, {zoom: 1.5}, crotchet/750, {ease: FlxEase.cubeIn});
		FlxTween.tween(camGame, {angle: 360}, crotchet/500, {ease: FlxEase.circInOut});
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(432, ()->{
		cameraBounce = true;
		followRotation = true;
		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});


	modManager.queueFuncOnce(532, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(543, ()->{
		cameraBounce = false;
		isCameraOnForcedPos = true;
	});

	modManager.queueFuncOnce(544, ()->{
		FlxTween.tween(black, {alpha: 0}, crotchet/250, {ease: FlxEase.linear});
		defaultCamZoom = 0.4;
		FlxTween.cancelTweensOf(camFollow, ["x"]);
		snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);

		if(ClientPrefs.shaders){
			bfShadow.alpha = 0;
			dadShadow.alpha = 0;
		}
	});

	modManager.queueFuncOnce(800, ()->{
		isCameraOnForcedPos = false;
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		if(ClientPrefs.shaders){
			FlxTween.tween(bfShadow, {alpha: 0.5}, crotchet/1000, {ease: FlxEase.quartOut});
			FlxTween.tween(dadShadow, {alpha: 0.5}, crotchet/1000, {ease: FlxEase.quartOut});
		}
	});



	modManager.queueFuncOnce(912, ()->{
		isCameraOnForcedPos = true;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);	
		camGame.zoom = 1;		
		defaultCamZoom = camGame.zoom;	
	});

	modManager.queueFuncOnce(915, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);	
	});

	modManager.queueFuncOnce(918, ()->{
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);	
	});

	modManager.queueFuncOnce(921, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);	
	});

	modManager.queueFuncOnce(924, ()->{
		snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);	
		camGame.zoom = 0.5;		
		defaultCamZoom = camGame.zoom;

		FlxTween.tween(camGame, {zoom: 1.5}, crotchet/750, {ease: FlxEase.cubeIn});
		FlxTween.tween(camGame, {angle: 360}, crotchet/500, {ease: FlxEase.circInOut});
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(928, ()->{
		cameraBounce = true;
		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(1184, ()->{
		black.alpha = 1;
	});
}



function onUpdate(){
	if (followRotation){
		characterCam.angle = camGame.angle;
	}
}


function onEndSong(){
	FlxG.save.data.mixesUnlocked = true;
	FlxG.switchState(() -> new FreeplayState());
}