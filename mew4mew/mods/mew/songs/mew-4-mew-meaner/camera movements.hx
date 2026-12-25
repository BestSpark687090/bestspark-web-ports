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


//lol
function numericForInterval(start, end, interval, func) {
	var index = start;
	while (index < end) {
		func(index);
		index += interval;
	}
}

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
			FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x) - 250, y: (bg1.getGraphicMidpoint().y)}, crotchet/1000, {ease: FlxEase.linear});
		}
	}
	
	if (curBeat % 2 == 0){
		if(camDynamicZoom){
			FlxTween.tween(camGame, {zoom: defaultCamZoom}, crotchet/1000, {ease: FlxEase.circOut});
		}


		if(cameraBounce){
			FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x) + 250, y: (bg1.getGraphicMidpoint().y)}, crotchet/1000, {ease: FlxEase.linear});
		}
	}
}


//lowest zoom we can put on the stage is 0.35
function onCreatePost(){
	for (char in boyfriendGroup.members)
    	char.ghostsEnabled = false;

	for (char in dadGroup.members)
    	char.ghostsEnabled = false;



	//for intro
	isCameraOnForcedPos = true;
	snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);
	//snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
	camZooming = false;
	blackBack.alpha = 0.5;
	black.alpha = 1;
	defaultCamZoom = 0.35;
	camGame.zoom = 0.35;


	modManager.queueFuncOnce(32, ()->{
		if(!ClientPrefs.flashing){
			FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});
		}else{
			black.alpha = 0;
		}
		
		isCameraOnForcedPos = false;
			
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/750, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});	
	});

	modManager.queueFuncOnce(152, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(160, ()->{
		FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});

		if(ClientPrefs.shaders){
			blackBack.alpha = 1;
			boyfriend.color = FlxColor.BLACK;
			dad.color = FlxColor.BLACK;
		}
		defaultCamZoom = 0.35;
		camGame.zoom = 0.35;
		snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);
	});

	numericForInterval(160, 223, 16, (step) -> {
		modManager.queueFuncOnce(step, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.01}, crotchet/250, {ease: FlxEase.cubeOut});
		});
	});

	numericForInterval(224, 255, 8, (step) -> {
		modManager.queueFuncOnce(step, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.01}, crotchet/500, {ease: FlxEase.cubeOut});
		});
	});

	numericForInterval(256, 271, 4, (step) -> {
		modManager.queueFuncOnce(step, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.01}, crotchet/1000, {ease: FlxEase.cubeOut});
		});
	});

	modManager.queueFuncOnce(272, ()->{
		defaultCamZoom = camGame.zoom;
	});

	modManager.queueFuncOnce(288, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/250, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(320, ()->{
		FlxTween.tween(black, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});

		isCameraOnForcedPos = false;
			
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});	
	});

	modManager.queueFuncOnce(432, ()->{	
		isCameraOnForcedPos = true;	
		FlxTween.tween(camFollow, {x: bg1.getGraphicMidpoint().x, y: bg1.getGraphicMidpoint().y}, crotchet/500, {ease: FlxEase.quartInOut});
		FlxTween.tween(blackBack, {alpha: 0.25}, crotchet/1000, {ease: FlxEase.linear});	
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(444, ()->{
		FlxTween.tween(camGame, {zoom: 1.5}, crotchet/1000, {ease: FlxEase.cubeIn});
		FlxTween.tween(camGame, {angle: 360}, crotchet/500, {ease: FlxEase.circInOut});
	});

	modManager.queueFuncOnce(448, ()->{
		cameraBounce = true;
		followRotation = true;
		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
	});

	//stupid
	modManager.queueFuncOnce(569, ()->{
		cameraBounce = false;
	});

	modManager.queueFuncOnce(572, ()->{
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/1000, {ease: FlxEase.backIn, onComplete: ()->{
			
			if(!ClientPrefs.lowQuality){
				bg1.visible = false;
				schoolDay.visible = true;
				snapCamToPos(schoolDay.getGraphicMidpoint().x, schoolDay.getGraphicMidpoint().y, true);
			}else{
				snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);
			}
		}});

		FlxTween.tween(black, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(576, ()->{
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
		
		FlxTween.tween(black, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(824, ()->{
		black.alpha = 1;
	});

	modManager.queueFuncOnce(832, ()->{
		FlxTween.tween(black, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});

		isCameraOnForcedPos = false;

		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(944, ()->{
		black.alpha = 1;

		isCameraOnForcedPos = true;
		cameraBounce = true;
	});

	modManager.queueFuncOnce(960, ()->{
		FlxTween.tween(black, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});

		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		if(!ClientPrefs.lowQuality){
			bg1.visible = true;
			schoolDay.visible = false;
		}
	});

	modManager.queueFuncOnce(1072, ()->{
		isCameraOnForcedPos = false;
		cameraBounce = false;

		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(1080, ()->{
		FlxTween.tween(camGame, {zoom: 0.75}, crotchet/500, {ease: FlxEase.cubeIn});
	});

	modManager.queueFuncOnce(1088, ()->{
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(1200, ()->{
		black.alpha = 1;
	});

	modManager.queueFuncOnce(1206, ()->{
		snapCamToPos(bg1.getGraphicMidpoint().x, bg1.getGraphicMidpoint().y, true);
	});

	modManager.queueFuncOnce(1215, ()->{
		isCameraOnForcedPos = true;
		cameraBounce = true;
	});

	modManager.queueFuncOnce(1216, ()->{
		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		if(!ClientPrefs.flashing){
			FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});
		}else{
			black.alpha = 0;
		}
	});

	modManager.queueFuncOnce(1336, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(1343, ()->{
		cameraBounce = false;
		isCameraOnForcedPos = false;
	});

	modManager.queueFuncOnce(1344, ()->{
		FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		if(ClientPrefs.shaders){
			blackBack.alpha = 1;
			boyfriend.color = FlxColor.BLACK;
			dad.color = FlxColor.BLACK;
		}
	});

	modManager.queueFuncOnce(1600, ()->{
		black.alpha = 1;
	});
}

function onUpdate(){
	if (followRotation){
		characterCam.angle = camGame.angle;
	}
}