import flixel.math.FlxAngle;

//booleans that control what effects get turned on onBeatHit and when
var rotX:Bool = false;
var rotY:Bool = false;
var rotZ:Bool = false;
var squish:Bool = false;
var squishTwo:Bool = false;
var rotate:Bool = false;
var drunk:Bool = false;
var drunkTwo:Bool = false;
var spread:Bool = false;
var spreadTwo:Bool = false;
var mini:Bool = false;
var miniBeat:Bool = false;
var wiggle:Bool = false;
var reverseY:Bool = false;
var legacyReverseY:Bool = false;

var elapsed = 0;

	
function onCreatePost() {
	if (ClientPrefs.modcharts){
		loadModchart();
		transparencyModchart();
	}
}

function onLoad() {
	holdSubdivisions = ClientPrefs.lowQuality ? 1 : 4;

}

function loadModchart() 
{	
	modManager.queueSet(1, "opponentSwap", 0.5, -1);

	modManager.queueEase(32, 38, "tipsy", 0.2, 'backOut', -1);
	modManager.queueEase(32, 38, "opponentSwap", 0, 'quartOut', -1);

	modManager.queueSet(32, "squish", 1, -1);
	modManager.queueEase(32, 36, "squish", 0, "cubeOut", -1);




	//modManager.queueSet(31, "drunkPeriod", -0.5, -1);
	//modManager.queueSet(31, "drunkOffset", -1, -1);

	modManager.queueSet(32, "drunk", 1, -1);
	modManager.queueEase(32, 38, "drunk", 0.2, 'cubeOut', -1);


	for (s in [160, 168, 176, 184, 192, 200, 208, 216]){
		//modManager.queueSet(s, "drunk", 1, -1);
		//modManager.queueEase(s, s + 8, "drunk", 0, 'backOut', -1);
	}

	for (s in [224, 228, 232, 236, 240, 244, 248, 252, 256, 272, 278]){
		//modManager.queueSet(s, "drunk", 1, -1);
		//modManager.queueEase(s, s + 4, "drunk", 0, 'backOut', -1);
	}

	for (s in [224, 228, 232, 236, 240, 244, 248, 252, 256, 284]){
		//modManager.queueSet(s, "tipsy", 0.5, -1);
		//modManager.queueEase(s, s + 4, "tipsy", 0, 'cubeOut', -1);
	}


	modManager.queueEase(288, 292, "beat", 0.5, 'cubeOut', -1);

	modManager.queueFuncOnce(287, ()->{
		reverseY = true;
		mini = true;
	});


	modManager.queueFuncOnce(415, ()->{
		reverseY = false;
		mini = false;
	});

	modManager.queueFuncOnce(432, ()->{
		reverseY = true;
		wiggle = true;
		mini = true;
		drunkTwo = true;
		rotate = true;
	});

	modManager.queueFuncOnce(433, ()->{
		rotY = true;
	});

	modManager.queueEase(412, 416, "beat", 0, 'quartInOut', -1);
	modManager.queueEase(416, 432, "transformX", 0, 'quartInOut', -1);
	modManager.queueEase(428, 432, "opponentSwap", 0.5, 'backIn', -1);

	modManager.queueEase(432, 440, "confusion", 360, 'cubeOut', 0);
	modManager.queueEase(432, 440, "confusion", -360, 'cubeOut', 1);
	modManager.queueSet(448, "confusion", 0, -1);
	modManager.queueSet(432, "localrotateY",  (-360 * FlxAngle.TO_RAD), -1);
	modManager.queueEase(432, 436, "localrotateY", 0, 'circOut', -1);


	modManager.queueFunc(432, 543, (event, step) -> {
		elapsed += FlxG.elapsed * 2;	
		modManager.setValue("transformX", Math.sin(elapsed * 2) * -67, 0);
		modManager.setValue("transformX", Math.sin(elapsed * 2) * 67, 1);
		modManager.setValue("localrotateZ", Math.sin(elapsed * 2) * -0.1, 0);
		modManager.setValue("localrotateZ", Math.sin(elapsed * 2) * 0.1, 1);
	});

	

	modManager.queueFuncOnce(543, ()->{
		reverseY = false;
		wiggle = false;
		mini = false;
		drunkTwo = false;
		rotate = false;
		rotY = false;
	});

	modManager.queueEase(544, 552, "tipsy", 0.2, 'backOut', 1);
	modManager.queueEase(544, 552, "localrotateZ", 0, 'cubeOut', -1);
	modManager.queueEase(544, 552, "transformY",  ClientPrefs.downScroll ? 67 : -67, 'cubeOut', -1);
	modManager.queueEase(540, 548, "transformX", 0, 'cubeOut', -1);
	modManager.queueEase(540, 548, "receptorScroll", 1, 'quartInOut', 0);
	modManager.queueEase(540, 548, "sudden", 0.75, 'quartInOut', 0);
	modManager.queueEase(540, 548, "suddenOffset", 2, 'quartInOut', 0);

	modManager.queueEase(790, 800, "opponentSwap", 0, 'quartInOut', -1);
	modManager.queueEase(790, 800, "receptorScroll", 0, 'quartInOut', 0);
	modManager.queueEase(790, 800, "sudden", 0, 'quartInOut', 0);

	modManager.queueEase(800, 804, "tipsy", 0.2, 'backOut', 0);

	modManager.queueEase(544, 552, "transformX", 0, 'quartInOut', -1);

	
	
	



	for (s in [800, 808, 816, 824, 832, 840, 848, 856]){
		modManager.queueSet(s, "drunk", 1, -1);
		modManager.queueEase(s, s + 8, "drunk", 0, 'cubeOut', -1);
	}

	for (s in [864, 868, 872, 876, 880, 884, 888, 892, 896, 900, 904, 908]){
		modManager.queueSet(s, "drunk", 1, -1);
		modManager.queueEase(s, s + 4, "drunk", 0, 'backOut', -1);

		modManager.queueSet(s, "tipsy", 0.5, -1);
		modManager.queueEase(s, s + 4, "tipsy", 0, 'cubeOut', -1);
	}

	modManager.queueEase(924, 928, "opponentSwap", 0.5, 'backIn', -1);
	modManager.queueEase(924, 928, "localrotateX", ClientPrefs.downScroll ? (0 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeIn', -1);
	modManager.queueSet(924, "localrotateY",  (-360 * FlxAngle.TO_RAD), -1);
	modManager.queueEase(924, 928, "localrotateY", 0, 'circOut', -1);

	modManager.queueEase(928, 932, "localrotateX", ClientPrefs.downScroll ? (-55 * FlxAngle.TO_RAD) : (125 * FlxAngle.TO_RAD), 'backOut', -1);
	modManager.queueEase(928, 932, "sudden", 1, 'backOut', -1);
	modManager.queueEase(928, 932, "suddenOffset", 2.5, 'backOut', -1);
	modManager.queueEase(928, 932, "drunk", 0.5, 'backOut', -1);
	modManager.queueEase(928, 932, "tipsy", 0.1, 'backOut', -1);
	modManager.queueEase(928, 932, "boost", 0.05, 'backOut', -1);
	modManager.queueEase(928, 932, "spiralZ", 0.25, 'backOut', -1);
	modManager.queueEase(928, 932, "beat", 0.25, 'backOut', -1);
	//modManager.queueEase(928, 932, "transformZ", -0.45, 'backOut', -1);
	modManager.queueEase(928, 932, "confusion", 360, 'cubeOut', 0);
	modManager.queueEase(928, 932, "confusion", -360, 'cubeOut', 1);
	modManager.queueSet(932, "confusion", 0, -1);


	modManager.queueSet(1056, "localrotateY",  (-360 * FlxAngle.TO_RAD), -1);
	modManager.queueEase(1056, 1060, "localrotateY", 0, 'circOut', -1);
	modManager.queueEase(1056, 1060, "confusion", 360, 'cubeOut', 0);
	modManager.queueEase(1056, 1060, "confusion", -360, 'cubeOut', 1);
	modManager.queueSet(1060, "confusion", 0, -1);


	


	modManager.queueFuncOnce(927, ()->{
		//reverseY = true;
		//wiggle = true;
		//spread = true;
		miniBeat = true;
		//drunkTwo = true;
		rotate = true;
		//rotZ = true;
	});

	modManager.queueFuncOnce(929, ()->{
		//rotY = true;
	});
	modManager.queueFunc(928, 1184, (event, step) -> {
		elapsed += FlxG.elapsed * 2;	
		modManager.setValue("transformX", Math.sin(elapsed * 2) * -67, 0);
		modManager.setValue("transformX", Math.sin(elapsed * 2) * 67, 1);
		modManager.setValue("transformY", Math.sin(elapsed * 2) * ClientPrefs.downScroll ? -67 : 67, -1);
		modManager.setValue("localrotateZ", Math.sin(elapsed * 2) * -0.25, 0);
		modManager.setValue("localrotateZ", Math.sin(elapsed * 2) * 0.25, 1);
	});

	modManager.queueEase(1184, 1192, "opponentSwap", 0, 'backOut', -1);
	modManager.queueEase(1184, 1192, "transformX", 0, 'backOut', -1);
	modManager.queueEase(1184, 1192, "transformY", ClientPrefs.downScroll ? 67 : -67, 'quartOut', -1);
	modManager.queueEase(1184, 1192, "localrotateZ", 0, 'backOut', -1);
	modManager.queueEase(1184, 1192, "drunk", 0, 'backOut', -1);
	modManager.queueEase(1184, 1192, "localrotateX", ClientPrefs.downScroll ? (0 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'backOut', -1);
	modManager.queueEase(1184, 1188, "beat", 0, 'backOut', -1);

	modManager.queueEase(1184, 1192, "confusion", 360, 'cubeOut', 0);
	modManager.queueEase(1184, 1192, "confusion", -360, 'cubeOut', 1);
	modManager.queueSet(1192, "confusion", 0, -1);

	modManager.queueFuncOnce(1185, ()->{
		wiggle = false;
		spread = false;
		miniBeat = false;
		drunkTwo = false;
		rotate = false;
	});


	//modManager.queueEase(1052, 1060, "localrotateX", ClientPrefs.downScroll ? (35 * FlxAngle.TO_RAD) : (135 * FlxAngle.TO_RAD), 'backInOut', -1);
	
}


//things related to character selector that i cba to sneak through the actual modchart
function transparencyModchart() 
{	
	getFieldFromID(1).alpha = 0;
	getFieldFromID(1).baseAlpha = 0;

	getFieldFromID(0).alpha = 0;
	getFieldFromID(0).baseAlpha = 0;

	modManager.queueFuncOnce(1, () -> {
		if (charSelected == "spirit"){	
			modManager.queueEase(544, 552, "transform0X", -350, 'cubeOut', 1);
			modManager.queueEase(544, 552, "transform1X", -325, 'cubeOut', 1);
			modManager.queueEase(544, 552, "transform2X", 325, 'cubeOut', 1);
			modManager.queueEase(544, 552, "transform3X", 350, 'cubeOut', 1);
		}
	

		if (charSelected == "pinktes"){	
			modManager.queueEase(544, 552, "transform0X", -375, 'cubeOut', 0);
			modManager.queueEase(544, 552, "transform1X", -350, 'cubeOut', 0);
			modManager.queueEase(544, 552, "transform2X", 350, 'cubeOut', 0);
			modManager.queueEase(544, 552, "transform3X", 375, 'cubeOut', 0);
		}


		modManager.queueEase(790, 800, "transform0X", 0, 'quartInOut', -1);
		modManager.queueEase(790, 800, "transform1X", 0, 'quartInOut', -1);
		modManager.queueEase(790, 800, "transform2X", 0, 'quartInOut', -1);
		modManager.queueEase(790, 800, "transform3X", 0, 'quartInOut', -1);
		modManager.queueEase(790, 800, "opponentSwap", 0, 'quartInOut', -1);

	});

	modManager.queueFuncOnce(16, () -> {
		if (charSelected == "spirit"){
			FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/500);
			FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/500);
		
		}

		if (charSelected == "pinktes"){
			FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/500);
			FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/500);
		}
	});

	modManager.queueFuncOnce(32, () -> {
		FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/500);
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/500);

		if (ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/500);
			FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/500);
		}
	});

	modManager.queueFuncOnce(424, () -> {
		if (charSelected == "spirit"){
			FlxTween.tween(getFieldFromID(1), {alpha: 0.1}, crotchet/500);
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 0.1}, crotchet/500);
			}
		}

		if (charSelected == "pinktes"){
			FlxTween.tween(getFieldFromID(0), {alpha: 0.1}, crotchet/500);
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 0.1}, crotchet/500);
			}
		}
	});

	modManager.queueFuncOnce(434, ()->{
		if (charSelected == "spirit"){
			opponentStrums.showSustainSplashes = false;
		}

		if (charSelected == "pinktes"){
			playerStrums.showSustainSplashes = false;
		}
	});

	modManager.queueFuncOnce(544, ()->{
		playerStrums.showSustainSplashes = true;
		opponentStrums.showSustainSplashes = true;

		if (charSelected == "spirit"){	
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 0.25}, crotchet/500);
				FlxTween.tween(getFieldFromID(1), {alpha: 0.25}, crotchet/500);
			}
		}

		if (charSelected == "pinktes"){
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 0.25}, crotchet/500);
				FlxTween.tween(getFieldFromID(0), {alpha: 0.25}, crotchet/500);
			}
		}
	});
	
	modManager.queueFuncOnce(796, ()->{
		FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/500);
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/500);
		if (charSelected == "spirit"){	
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/500);
			}
		}
		if (charSelected == "pinktes"){
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/500);
			}
		}
	});

	modManager.queueFuncOnce(920, () -> {
		if (charSelected == "spirit"){
			opponentStrums.showSustainSplashes = false;
			FlxTween.tween(getFieldFromID(1), {alpha: 0.1}, crotchet/500);
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 0.1}, crotchet/500);
			}
		}

		if (charSelected == "pinktes"){
			playerStrums.showSustainSplashes = false;
			FlxTween.tween(getFieldFromID(0), {alpha: 0.1}, crotchet/500);
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 0.1}, crotchet/500);
			}
		}	
	});

	modManager.queueFuncOnce(1184, ()->{
		FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/1000);
	});
}


function onBeatHit() {
	if (ClientPrefs.modcharts){ 

		if (miniBeat){
			modManager.setValue("miniY", -0.1, -1);
			modManager.queueEase(curStep + 1, curStep + 4, "miniY", 0, 'cubeOut', -1);

			modManager.setValue("miniX", -0.1, -1);
			modManager.queueEase(curStep + 1, curStep + 4, "miniX", 0, 'cubeOut', -1);
		}




		if (curBeat % 2 == 0){
			if (rotX){
				modManager.setValue("localrotateX", 0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateX", 0, 'circOut', -1);
			}

			if (rotY){
				modManager.setValue("localrotateY", 0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateY", 0, 'circOut', -1);
			}

			if (reverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? 84 : -50, 'circOut', -1);
			}

			if (legacyReverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? -25 : 25, 'circOut', -1);
			}

			if (wiggle){
				modManager.setValue("drunk", 1, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "drunk", 0, 'cubeOut', -1);
			}

			if (rotZ){
				modManager.setValue("localrotateZ", 0.1, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", 0, 'circOut', -1);
			}

			if (squish){
				modManager.setValue("squish", 0.25, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "squish", 0, 'circOut', -1);
			}

			if (rotate){
				modManager.setValue("confusion0", -20, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "confusion0", 0, 'backOut', -1);

				modManager.setValue("confusion1", -10, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "confusion1", 0, 'backOut', -1);

				modManager.setValue("confusion2", 10, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "confusion2", 0, 'backOut', -1);

				modManager.setValue("confusion3", 20, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "confusion3", 0, 'backOut', -1);
			}

			if (drunk){
				modManager.setValue("tipsy", 1.5, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "tipsy", 0, 'backOut', -1);
			}

			if (spread){
				modManager.setValue("transform0X", -50, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "transform0X", 0, 'circOut', -1);

				modManager.setValue("transform1X", -25, -1);
				modManager.queueEase(curStep + 1, curStep + 7, "transform1X", 0, 'backOut', -1);

				modManager.setValue("transform2X", 25, -1);
				modManager.queueEase(curStep + 1, curStep + 7, "transform2X", 0, 'backOut', -1);

				modManager.setValue("transform3X", 50, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "transform3X", 0, 'circOut', -1);
			}

			if (mini){
				modManager.setValue("miniY", -0.1, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "miniY", 0, 'backOut', -1);

				modManager.setValue("miniX", -0.1, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "miniX", 0, 'backOut', -1);
			}
		}
	

		if (curBeat % 2 == 1){
			if (reverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? 67 : -67, 'circIn', -1);
			}

			if (legacyReverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", 0, 'circIn', -1);
			}

			if (rotX){
				modManager.setValue("localrotateX", 0, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateX", 0, 'circOut', -1);
			}

			if (rotY){
				modManager.setValue("localrotateY", -0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateY", 0, 'circOut', -1);
			}

			if (rotZ){
				modManager.setValue("localrotateZ", -0.1, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", 0, 'circOut', -1);
			}


			if (spreadTwo){
				modManager.setValue("transform0X", -100, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "transform0X", 0, 'backOut', -1);

				modManager.setValue("transform1X", -50, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "transform1X", 0, 'backOut', -1);

				modManager.setValue("transform2X", 50, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "transform2X", 0, 'backOut', -1);

				modManager.setValue("transform3X", 100, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "transform3X", 0, 'backOut', -1);
			}


			if (drunkTwo){
				modManager.setValue("tipsy", 1.5, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "tipsy", 0, 'backOut', -1);
			}
		}
	}
}
