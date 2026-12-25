//CAMERA EFFECT BOOLS
var camDynamicZoom:Bool = false;
var bfAgain:Bool = true;
var cameraBounce:Bool = false;

var black:FlxSprite;
var blackBack:FlxSprite;

var e = 0;

//don't talk to me if you don't have a beat streak
var beatStreak = false;
var beatStrength = [0.015, 0.03];

function onLoad()
{
	boyfriendGroup.zIndex = 6;
	dadGroup.zIndex = 5;

	//the actual sprite that makes the camera fade in and out
	black = new FlxSprite(floor.x, floor.y).makeGraphic(floor.width, floor.height, FlxColor.BLACK);
	black.zIndex = 99;
	black.alpha = 0;


	//sprite that darkens the background
	blackBack = new FlxSprite().makeGraphic(floor.width, floor.height, FlxColor.BLACK);
	blackBack.camera = camGame;
	//blackBack.scrollFactor.set();
	blackBack.zIndex = 2;
	add(blackBack);
	blackBack.alpha = 0;
	blackBack.scale.set(2, 2);

	white = new FlxSprite().makeGraphic(floor.width, floor.height, FlxColor.WHITE);
	white.camera = camGame;
	white.zIndex = 0;
	add(white);
	white.alpha = 0;
	white.scale.set(2, 2);


	informText = new FlxText();
	//Lyric = new FlxText(595, 0);
	informText.setFormat(Paths.font('Deltarune.ttf'), 40, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	informText.borderSize = 3;
	informText.text = "You";
    informText.camera = camOther;
	informText.alpha = 0;
	informText.x = 615;
	informText.y = ClientPrefs.downScroll ? 475 : 210;
	add(informText);
	informText.zIndex = 10;
	informText.antialiasing= false;

	informArrow = new FlxSprite(0, 200).loadGraphic(Paths.image("ui/menus/universal/arrow"));
	informArrow.camera = camOther;
	informArrow.scale.set(3, 3);
	informArrow.antialiasing = false;
	informArrow.alpha = 0;
	informArrow.x = 640;
	informArrow.y = ClientPrefs.downScroll ? 525 : 202;
	informArrow.angle = ClientPrefs.downScroll ? 90 : -90;
	informArrow.zIndex = 9;
	add(informArrow);
}


//boyfriend zoom in from saltson
function onBeatHit(){
	if (curBeat % 2 == 0){
		if(camDynamicZoom){
			FlxTween.tween(camGame, {zoom: defaultCamZoom}, crotchet/1000, {ease: FlxEase.circOut});
		}


		if(cameraBounce){
			FlxTween.tween(camFollow, {x: (floor.getGraphicMidpoint().x + 250)}, crotchet/1000, {ease: FlxEase.circOut});
		}
	}

	if (curBeat % 2 == 1){
		if(camDynamicZoom){
			FlxTween.tween(camGame, {zoom: defaultCamZoom + 0.05}, crotchet/1000, {ease: FlxEase.cubeIn});	
			//FlxTween.tween(camFollow, {x: getCharacterCameraPos(boyfriend).x + 50}, crotchet/1000, {ease: FlxEase.cubeIn});
		}

		if(cameraBounce){
			FlxTween.tween(camFollow, {x: (floor.getGraphicMidpoint().x - 250)}, crotchet/1000, {ease: FlxEase.circIn});
		}
	}
}

function onUpdate(elapsed){
	e += elapsed;
	//arrowUp.x = (Math.cos(e*1)/0.5) + 630;
	if(ClientPrefs.downScroll){
		informArrow.y = (Math.sin(e*-4)/0.75) + 525;
	}else{
		informArrow.y = (Math.sin(e*-4)/0.75) + 202;
	}
	
}

//lowest zoom we can put on the stage is 0.45
function onCreatePost(){
	for (char in boyfriendGroup.members)
    	char.ghostsEnabled = false;

	for (char in dadGroup.members)
    	char.ghostsEnabled = false;

	black.camera = characterCam;
	add(black);


	//for intro
	//snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
	snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
	camZooming = false;
	blackBack.alpha = 0.5;
	black.alpha = 0;
	defaultCamZoom = 0.5;
	camGame.zoom = 0.7;

	//reveal
	modManager.queueFuncOnce(0, ()->{
		isCameraonForcedPos = true;
		FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.quartOut});	
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.expoOut});
	});

	modManager.queueFuncOnce(8, ()->{	
		FlxTween.tween(camGame, {zoom: 0.7}, crotchet/500, {ease: FlxEase.expoIn, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(16, ()->{	
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(32, ()->{	
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(40, ()->{	
		FlxTween.tween(camGame, {zoom: 0.7}, crotchet/500, {ease: FlxEase.expoIn, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(48, ()->{	
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/1000, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(56, ()->{	
		FlxTween.tween(camGame, {zoom: 1}, crotchet/500, {ease: FlxEase.expoIn});
	});

	modManager.queueFuncOnce(64, ()->{	
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.expoOut});
	});

	modManager.queueFuncOnce(72, ()->{	
		FlxTween.tween(camGame, {zoom: 0.7}, crotchet/500, {ease: FlxEase.expoIn, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(80, ()->{	
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(86, ()->{	
		FlxTween.tween(camGame, {zoom: 0.8}, crotchet/1000, {ease: FlxEase.expoIn});
	});

	modManager.queueFuncOnce(90, ()->{	
		FlxTween.tween(camGame, {zoom: 0.65}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});


	modManager.queueFuncOnce(104, ()->{	
		FlxTween.tween(camGame, {zoom: 1}, crotchet/500, {ease: FlxEase.expoIn});
	});

	modManager.queueFuncOnce(112, ()->{	
		camGame.zoom = 0.8;
		defaultCamZoom = 0.8;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
	});

	modManager.queueFuncOnce(116, ()->{	
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
	});

	modManager.queueFuncOnce(120, ()->{
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;
		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		FlxTween.tween(camGame, {zoom: 1.25}, crotchet/500, {ease: FlxEase.expoIn});
	});

	modManager.queueFuncOnce(128, ()->{
		isCameraOnForcedPos = false;
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/750, {ease: FlxEase.linear});
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
		beatStreak = true;
	});


	modManager.queueFuncOnce(240, ()->{
		//isCameraOnForcedPos = true;
		//FlxTween.tween(camFollow, {x: floor.getGraphicMidpoint().x, y: floor.getGraphicMidpoint().y}, crotchet/1000, {ease: FlxEase.expoIn});
	});

	modManager.queueFuncOnce(248, ()->{
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.expoOut});
	});

	modManager.queueFuncOnce(256, ()->{
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(272, ()->{
		isCameraOnForcedPos = false;
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.expoOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});


	modManager.queueFuncOnce(360, ()->{
		snapCamToPos(getCharacterCameraPos(Maddie).x, getCharacterCameraPos(Maddie).y, true);
		camGame.zoom = 0.65;
		defaultCamZoom = 0.65;
	});

	modManager.queueFuncOnce(368, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
		camGame.zoom = 0.5;
		defaultCamZoom = 0.5;
		beatStreak = false;
	});


	for(i in[368, 372, 376, 380]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.05}, crotchet/1000, {ease: FlxEase.quartOut});
		});
	}

	modManager.queueFuncOnce(376, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(384, ()->{
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;
		if(ClientPrefs.shaders){
			blackBack.alpha = 1;
		}else{
			white.alpha = 1;
			for (s in[bfShadow, dadShadow]){
		 		s.alpha = 0;
			}
		}
		
		boyfriend.color = FlxColor.BLACK;
		dad.color = FlxColor.BLACK;
		Maddie.color = FlxColor.BLACK;

		getFieldFromID(2).alpha = 0;

		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		FlxTween.tween(black, {alpha: 0}, crotchet/250, {ease: FlxEase.linear});

		
	});

	modManager.queueFuncOnce(447, ()->{
		cameraSpeed = 1;
	});

	modManager.queueFuncOnce(448, ()->{
		isCameraOnForcedPos = false;
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/250, {ease: FlxEase.linear});
		FlxTween.tween(white, {alpha: 0}, crotchet/250, {ease: FlxEase.linear});

		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		for (i in [boyfriend, dad, Maddie]){
			FlxTween.color(i, crotchet/1000, FlxColor.BLACK, FlxColor.WHITE, {ease: FlxEase.linear});
		};

		for (s in[bfShadow, dadShadow]){
		 	FlxTween.tween(s, {alpha: 0.5}, crotchet/500, {ease: FlxEase.cubeOut});
		}
		FlxTween.tween(getFieldFromID(2), {alpha: 0.75}, crotchet/1000);
	});

	modManager.queueFuncOnce(484, ()->{
		isCameraOnForcedPos = true;
		FlxTween.tween(getFieldFromID(0), {baseAlpha: 0}, crotchet/250);
		FlxTween.tween(getFieldFromID(0), {alpha: 0}, crotchet/250);

		FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/250);
	});



	modManager.queueFuncOnce(496, ()->{
		FlxTween.tween(getFieldFromID(2), {alpha: 0}, crotchet/1000);

		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(0).playerControls = false;
			getFieldFromID(0).autoPlayed = true;
			getFieldFromID(0).noteSplashes = false;
			playerStrums.showSustainSplashes = false;
		}

		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/1000, {ease: FlxEase.quartOut});
		FlxTween.tween(informText, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(512, ()->{

		beatStreak = true;
		beatStrength = [0.030, 0.06];
		
		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(1).playerControls = true;
			getFieldFromID(1).autoPlayed = false;
			getFieldFromID(1).noteSplashes = true;
		}

		getFieldFromID(2).singers = [];
		getFieldFromID(1).singers = [dad, dadShadow, Maddie];
		maddieChorus = true;
		FlxTween.tween(informText, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		if(!ClientPrefs.lowQuality){
			FlxTween.tween(audioWaveInst, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
		}

		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	for(i in[480, 484, 488, 492]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.075}, crotchet/1000, {ease: FlxEase.quartOut});
		});
	}




	modManager.queueFuncOnce(575, ()->{
		getFieldFromID(1).singers = [Maddie];
	});

	modManager.queueFuncOnce(576, ()->{
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(591, ()->{
		getFieldFromID(1).singers = [dad];
		maddieChorus = false;
	});

	modManager.queueFuncOnce(592, ()->{
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(606, ()->{
		getFieldFromID(1).singers = [dad, dadShadow, Maddie];
		beatStreak = false;
		maddieChorus = true;
	});

	modManager.queueFuncOnce(608, ()->{
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(612, ()->{	
		camGame.zoom = 0.8;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/750, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(620, ()->{	
		camGame.zoom = 0.8;
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/750, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(628, ()->{	
		camGame.zoom = 0.8;
		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/750, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(639, ()->{	
		beatStreak = true;
	});

	modManager.queueFuncOnce(763, ()->{
		getFieldFromID(1).singers = [Maddie];
		
	});

	modManager.queueFuncOnce(764, ()->{
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});


	modManager.queueFuncOnce(733, ()->{
		getFieldFromID(1).singers = [dad, dadShadow];
		maddieChorus = false;
		beatStrength = [0.015, 0.03];
	});

	modManager.queueFuncOnce(763, ()->{
		getFieldFromID(1).singers = [Maddie];
		maddieChorus = true;
	});
	


	modManager.queueFuncOnce(796, ()->{
		getFieldFromID(1).singers = [dad, dadShadow, Maddie];
	});

	modManager.queueFuncOnce(800, ()->{
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		beatStrength = [0.030, 0.06];
	});

	if (!ClientPrefs.modcharts){
		for (f in [0, 1]){
			modManager.queueEase(496, 502, "opponentSwap", 0.5, 'cubeOut', f);
			modManager.queueEase(848, 864, "opponentSwap", 0, 'cubeInOut', f);
			modManager.queueEase(1616, 1624, "opponentSwap", 0.5, 'cubeOut', f);
			modManager.queueEase(2000, 2016, "opponentSwap", 0, 'cubeOut', f);
		}
	}

	modManager.queueFuncOnce(832, ()->{
		beatStreak = false;
		camGame.zoom = 0.8;
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/500, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(840, ()->{	
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
		FlxTween.tween(camGame, {zoom: 0.8}, crotchet/500, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(848, ()->{
		camGame.zoom = 0.45;
		FlxTween.tween(getFieldFromID(2), {alpha: 1}, crotchet/500);

		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(1).playerControls = false;
			getFieldFromID(1).autoPlayed = true;
			getFieldFromID(1).noteSplashes = false;
		}
		
		informText.x = 842;
		informArrow.x = 870;

		FlxTween.tween(informText, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});

		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);

		FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/250);
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/250);

		if (!ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(1), {baseAlpha: 0}, crotchet/250);
		}
	});

	for(i in[848, 852, 856, 860]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.075}, crotchet/1000, {ease: FlxEase.quartOut});
		});
	}

	modManager.queueFuncOnce(864, ()->{
		isCameraOnForcedPos = false;
		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(0).playerControls = true;
			getFieldFromID(0).autoPlayed = false;
			getFieldFromID(0).noteSplashes = true;
			playerStrums.showSustainSplashes = true;
		}

		getFieldFromID(2).singers = [Maddie];
		getFieldFromID(1).singers = [dad, dadShadow];
		maddieChorus = false;

		if(!ClientPrefs.lowQuality){
			FlxTween.tween(audioWaveInst, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		}

		
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/1000, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		FlxTween.tween(informText, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
	});


	modManager.queueFuncOnce(912, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/250, {ease: FlxEase.linear});
		FlxTween.tween(camGame, {zoom: 0.8}, crotchet/250, {ease: FlxEase.quartIn});
	});

	modManager.queueFuncOnce(928, ()->{
		white.alpha = 1;
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;

		for (s in[bfShadow, dadShadow]){
		 	s.alpha = 0;
		}
		
		boyfriend.color = FlxColor.BLACK;
		dad.color = FlxColor.BLACK;
		Maddie.color = FlxColor.BLACK;

		getFieldFromID(2).alpha = 0;

		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);

		FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(960, ()->{
		isCameraOnForcedPos = false;
		for (s in[bfShadow, dadShadow]){
		 	FlxTween.tween(s, {alpha: 0.5}, crotchet/500, {ease: FlxEase.cubeOut});
		}
		FlxTween.tween(white, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		FlxTween.tween(getFieldFromID(2), {alpha: 1}, crotchet/500, {ease: FlxEase.linear});

		for (i in [boyfriend, dad, Maddie]){
			FlxTween.color(i, crotchet/1000, FlxColor.BLACK, FlxColor.WHITE, {ease: FlxEase.linear});
		};

		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(1012, ()->{
		isCameraOnForcedPos = true;
		FlxTween.tween(camFollow, {x: floor.getGraphicMidpoint().x, y: floor.getGraphicMidpoint().y}, crotchet/1000, {ease: FlxEase.cubeInOut});

		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/500, {ease: FlxEase.cubeInOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(1024, ()->{
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(1040, ()->{
		isCameraOnForcedPos = false;
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(1048, ()->{
		FlxTween.tween(camGame, {zoom: 0.75}, crotchet/500, {ease: FlxEase.cubeIn});
		if(!ClientPrefs.flashing){
			FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
		}	
		
	});

	modManager.queueFuncOnce(1056, ()->{
		boyfriend.color = FlxColor.BLACK;
		dad.color = FlxColor.BLACK;
		Maddie.color = FlxColor.BLACK;
		white.alpha = 1;

		for (s in[bfShadow, dadShadow]){
		 	s.alpha = 0;
		}		

		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;
		FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});

		if(!ClientPrefs.flashing){
			FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		}
	});

	modManager.queueFuncOnce(1088, ()->{
		for (i in [boyfriend, dad, Maddie]){
			FlxTween.color(i, crotchet/1000, FlxColor.BLACK, FlxColor.WHITE, {ease: FlxEase.linear});
		};

		for (s in[bfShadow, dadShadow]){
		 	FlxTween.tween(s, {alpha: 0.5}, crotchet/500, {ease: FlxEase.cubeOut});
		}
		isCameraOnForcedPos = false;
		FlxTween.tween(white, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	for(i in[1168, 1172, 1176, 1180]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.05}, crotchet/1000, {ease: FlxEase.quartOut});
		});
	}

	modManager.queueFuncOnce(1176, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
	});


	modManager.queueFuncOnce(1184, ()->{
		boyfriend.color = FlxColor.BLACK;
		dad.color = FlxColor.BLACK;
		Maddie.color = FlxColor.BLACK;

		
		if(ClientPrefs.shaders){
			blackBack.alpha = 1;
		}else{
			white.alpha = 1;
			for (s in[bfShadow, dadShadow]){
		 		s.alpha = 0;
			}
		}

		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;
		FlxTween.tween(black, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(1248, ()->{
		for (i in [boyfriend, dad, Maddie]){
			FlxTween.color(i, crotchet/1000, FlxColor.BLACK, FlxColor.WHITE, {ease: FlxEase.linear});
		};
		isCameraOnForcedPos = false;
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		FlxTween.tween(white, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		for (s in[bfShadow, dadShadow]){
		 	FlxTween.tween(s, {alpha: 0.5}, crotchet/500, {ease: FlxEase.linear});
		}
	});


	for(i in[1280, 1284, 1288, 1292]){
		modManager.queueFuncOnce(i, ()->{
			camGame.zoom = 0.55;
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.1}, crotchet/1250, {ease: FlxEase.quartOut});
		});
	}

	modManager.queueFuncOnce(1280, ()->{
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
	});

	modManager.queueFuncOnce(1284, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
	});

	modManager.queueFuncOnce(1288, ()->{
		snapCamToPos(getCharacterCameraPos(Maddie).x, getCharacterCameraPos(Maddie).y, true);
	});

	modManager.queueFuncOnce(1292, ()->{
		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
	});

	modManager.queueFuncOnce(1296, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
		FlxTween.tween(getFieldFromID(2), {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(1304, ()->{
		for (i in[0,1,2]){
			FlxTween.tween(getFieldFromID(i), {baseAlpha: 0}, crotchet/500);
			FlxTween.tween(getFieldFromID(i), {alpha: 0}, crotchet/500);
		}
	});

	modManager.queueFuncOnce(1312, ()->{
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;
		FlxTween.tween(black, {alpha: 0}, crotchet/250, {ease: FlxEase.linear});
		FlxTween.tween(getFieldFromID(2), {alpha: 0.75}, crotchet/250);
	});

	modManager.queueFuncOnce(1372, ()->{
		if(ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/500);
		}
		
		FlxTween.tween(getFieldFromID(1), {alpha: ClientPrefs.modcharts ? 0.5 : 1}, crotchet/500);
	});

	modManager.queueFuncOnce(1432, ()->{
		FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/500);	
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/500);
	});


	for(i in[1440, 1504, 1536, 1568, 1600]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.01}, crotchet/250, {ease: FlxEase.quartOut, onComplete: ()->{
				defaultCamZoom = camGame.zoom;
			}});
		});
	}


	modManager.queueFuncOnce(1616, ()->{
		camGame.zoom = 1;
		defaultCamZoom = 1;

		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);

		FlxTween.tween(getFieldFromID(0), {baseAlpha: 0}, crotchet/1000);
		FlxTween.tween(getFieldFromID(0), {alpha: 0}, crotchet/1000);

		FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/1000);

		FlxTween.tween(getFieldFromID(2), {alpha: 0}, crotchet/500);
	});

	modManager.queueFuncOnce(1629, ()->{
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(0).playerControls = false;
			getFieldFromID(0).autoPlayed = true;
			getFieldFromID(0).noteSplashes = false;
			getFieldFromID(0).showSustainSplashes = false;
		}
	});

	//to whoever did the Mew Mew "Hey" animation (you know who you are)
	//you are responsible for ruining my shadow system and making me do all this just for 1 anim
	modManager.queueFuncOnce(1632, ()->{
		informArrow.x = 640;
		informText.x = 615;
		FlxTween.tween(informText, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});

		dad.animation.play('hey');
		Maddie.animation.play('hey');
		dadShadow.animation.play("hey");

		dad.x += 200;
		dad.y += 200;

		stupid = false;

		dadShadow.y = dad.y + 350;
		dadShadow.x = dad.x - 425;
	});


	modManager.queueFuncOnce(1638, ()->{
		dad.animation.play('idle');
		Maddie.animation.play('idle');
		dadShadow.animation.play("idle");

		dad.x -= 200;
		dad.y -= 200;

		stupid = true;

		dadShadow.y = dad.y;
		dadShadow.x = dad.x;
	});


	

	modManager.queueFuncOnce(1640, ()->{
		getFieldFromID(2).singers = [];
		getFieldFromID(1).singers = [Maddie];
		maddieChorus = true;
	});

	modManager.queueFuncOnce(1648, ()->{
		beatStreak = true;
		beatStrength = [0.030, 0.06];
		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(1).noteSplashes = true;
			getFieldFromID(1).playerControls = true;
			getFieldFromID(1).isPlayer = true;
			getFieldFromID(1).autoPlayed = false;
		}

		if(!ClientPrefs.lowQuality){
			FlxTween.tween(audioWaveInst, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
		}

		FlxTween.tween(informText, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(1709, ()->{
		getFieldFromID(1).singers = [dad, dadShadow, Maddie];
		maddieChorus = true;
	});

	modManager.queueFuncOnce(1743, ()->{
		beatStreak = false;
		maddieChorus = true;
	});

	modManager.queueFuncOnce(1748, ()->{	
		camGame.zoom = 0.8;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/750, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(1756, ()->{
		camGame.zoom = 0.8;
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/750, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(1764, ()->{	
		camGame.zoom = 0.8;
		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/750, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(1775, ()->{
		beatStreak = true;
	});

	modManager.queueFuncOnce(1869, ()->{
		getFieldFromID(1).singers = [Maddie];
		maddieChorus = true;
	});

	modManager.queueFuncOnce(1900, ()->{
		getFieldFromID(1).singers = [dad, dadShadow];
		beatStrength = [0.015, 0.03];
		maddieChorus = false;
	});

	modManager.queueFuncOnce(1932, ()->{
		getFieldFromID(1).singers = [dad, dadShadow, Maddie];
		beatStrength = [0.030, 0.06];
		maddieChorus = true;
	});

	modManager.queueFuncOnce(1968, ()->{
		beatStreak = false;
		camGame.zoom = 0.8;
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/500, {ease: FlxEase.cubeOut});
	});

	modManager.queueFuncOnce(1976, ()->{	
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);
		FlxTween.tween(camGame, {zoom: 0.8}, crotchet/500, {ease: FlxEase.cubeOut});
	});

	for(i in[1984, 1988, 1992, 1996]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.tween(camGame, {zoom: camGame.zoom + 0.075}, crotchet/1000, {ease: FlxEase.quartOut});
		});
	}

	modManager.queueFuncOnce(1984, ()->{
		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(1).noteSplashes = false;
			getFieldFromID(1).playerControls = false;
			getFieldFromID(1).isPlayer = false;
			getFieldFromID(1).autoPlayed = true;
		}

		informText.x = 842;
		informArrow.x = 870;
	
		snapCamToPos(floor.getGraphicMidpoint().x, floor.getGraphicMidpoint().y, true);
		camGame.zoom = 0.45;
		defaultCamZoom = 0.45;

		FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/250);
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/250);

		if (!ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(1), {baseAlpha: 0}, crotchet/250);
		}
	});

	modManager.queueFuncOnce(2000, ()->{
		isCameraOnForcedPos = false;
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/750, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		FlxTween.tween(getFieldFromID(2), {alpha: 1}, crotchet/500);
	});

	modManager.queueFuncOnce(2008, ()->{
		FlxTween.tween(informText, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
	});


	modManager.queueFuncOnce(2024, ()->{
		if(!ClientPrefs.getGameplaySetting('botplay', false)){
			getFieldFromID(0).playerControls = true;
			getFieldFromID(0).autoPlayed = false;
			getFieldFromID(0).noteSplashes = true;
			getFieldFromID(0).isPlayer = true;
			getFieldFromID(0).showSustainSplashes = true;
		}

		FlxTween.tween(informText, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		FlxTween.tween(informArrow, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		if(!ClientPrefs.lowQuality){
			FlxTween.tween(audioWaveInst, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		}
	});


	modManager.queueFuncOnce(2152, ()->{
		FlxTween.tween(camHUD, {alpha: 0}, crotchet/500, {ease: FlxEase.linear});
		isCameraOnForcedPos = true;
		FlxTween.tween(camFollow, {x: floor.getGraphicMidpoint().x, y: floor.getGraphicMidpoint().y}, crotchet/500, {ease: FlxEase.cubeInOut});
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/250, {ease: FlxEase.quartInOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});

	modManager.queueFuncOnce(2216, ()->{
		camGame.alpha = 0;
		characterCam.alpha = 0;
	});
}

function onBeatHit(){
	if(beatStreak){
		triggerEventNote("Add Camera Zoom", beatStrength[0], beatStrength[1]);
	}
}