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
	}
}

function onLoad() {
	holdSubdivisions = ClientPrefs.lowQuality ? 1 : 4;

}



function experimentalModchart(){
	//modManager.queueSet(1, "receptorScroll", 1, 0);
	//modManager.queueSet(1, "alternate", 1, 0);
	//modManager.queueSet(1, "sudden", 0.6, 0);
	modManager.queueFunc(1, 9999, (event, step) -> {
		//elapsed += FlxG.elapsed;	
		//modManager.setValue("localrotateZ", (elapsed * 1) * 2, -1);
		//modManager.setValue("localrotateX", (elapsed * 1) * -2, -1);
		//modManager.setValue("localrotateY", (elapsed * 1) * -2, -1);
	});
}

function loadModchart() 
{	
	modManager.queueEase(16, 22, "tipsy", 0.2, 'backOut', -1);

	//modManager.queueEase(140, 144, "localrotateZ", ClientPrefs.downScroll ? 0.2 : -0.2, 'cubeIn', 0);
	//modManager.queueEase(140, 144, "localrotateZ", ClientPrefs.downScroll ? -0.2 : 0.2, 'cubeIn', 1);

	

	modManager.queueEase(144, 152, "localrotateZ", 0, 'cubeOut', -1);
	modManager.queueEase(144, 160, "confusion", 360, 'cubeOut', -1);
	modManager.queueSet(144, "squish", 0.25, -1);
	modManager.queueEase(144, 150, "squish", 0, 'backOut', -1);


	modManager.queueEase(264, 272, "centered", 0.5, 'backIn', -1);

	//modManager.queueSet(143, "drunkPeriod", -0.5, -1);
	//modManager.queueSet(143, "drunkOffset", -1, -1);

	for (s in [158, 162, 170, 176, 180, 190, 194, 202, 208, 222, 226, 234, 240, 254, 258]){
		modManager.queueSet(s, "drunk", 1, -1);
		modManager.queueEase(s, s + 4, "drunk", 0, 'cubeOut', -1);
	}

	for (s in [156, 164, 172, 180, 188, 220, 196, 204, 212, 220, 228, 236, 244, 252, 260]){
		modManager.queueSet(s, "tipsy", 1, -1);
		modManager.queueEase(s, s + 4, "tipsy", 0, 'cubeOut', -1);
	}

	modManager.queueEase(268, 272, "beat", 0.25, 'quartInOut', -1);

	modManager.queueEase(268, 276, "localrotateZ", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeInOut', 0);
	modManager.queueEase(268, 276, "localrotateY", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'cubeInOut', 0);
	modManager.queueEase(268, 276, "localrotateZ", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'cubeInOut', 1);
	modManager.queueEase(268, 276, "localrotateY", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeInOut', 1);
	modManager.queueEase(268, 276, "transformY", ClientPrefs.downScroll ? -67 : 67, 'cubeInOut', -1);
	
	modManager.queueSet(276, "localrotateZ", 0, -1);
	modManager.queueSet(276, "localrotateY", 0, -1);
	modManager.queueSet(276, "localrotateX", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), -1);

	modManager.queueEase(384, 400, "localrotateX", 0, 'quartIn', -1);
	modManager.queueEase(384, 400, "transformY", ClientPrefs.downScroll ? 67 : -67, 'quartIn', -1);

	
	modManager.queueFuncOnce(271, ()->{
		//rotZ = true;	
	});

	modManager.queueEase(272, 280, "centered", 0, 'circOut', -1);

	modManager.queueEase(288, 294, "opponentSwap", 0.025, 'circOut', -1);

	modManager.queueEase(304, 310, "opponentSwap", 0, 'circOut', -1);

	modManager.queueEase(320, 326, "opponentSwap", 0.05, 'circOut', -1);

	modManager.queueEase(336, 342, "opponentSwap", 0, 'circOut', -1);
	
	
	modManager.queueEase(384, 388, "beat", 0, 'circOut', -1);

	modManager.queueEase(384, 400, "opponentSwap", 0.5, 'quartIn', -1);

	//modManager.queueEase(400, 404, "beat", 0.25, 'backOut', -1);

	

	modManager.queueFuncOnce(383, ()->{
		rotZ = false;	
	});

	modManager.queueFuncOnce(399, ()->{
		rotZ = true;
		//wiggle = true;
		reverseY = true;
		rotY = true;
		mini = true;
		//drunk = true;
		rotate = true;
	});

	modManager.queueEase(400, 408, "tipsy", 0, 'backOut', -1);


	modManager.queueFunc(400, 656, (event, step) -> {
		elapsed += FlxG.elapsed;	
		modManager.setValue("transformX", Math.sin(elapsed * 5) * 67, 0);
		modManager.setValue("transformX", Math.sin(elapsed * 5) * -67, 1);
	});

	modManager.queueSet(400, "confusion", 0, -1);
	modManager.queueEase(400, 408, "confusion", 360, 'cubeOut', 0);
	modManager.queueEase(400, 408, "confusion", -360, 'cubeOut', 1);
	//modManager.queueEase(400, 408, "centered", 0.25, 'cubeOut', 1);


	modManager.queueFuncOnce(655, ()->{
		reverseY = false;
	});

	modManager.queueFuncOnce(656, ()->{
		rotZ = false;
		wiggle = false;
		rotY = false;
		mini = false;
		drunk = false;
		rotate = false;
	});


	modManager.queueEase(656, 662, "opponentSwap", 0, 'cubeOut', -1);
	modManager.queueEase(656, 662, "transformX", 0, 'backOut', 0);
	modManager.queueEase(656, 662, "transformX", 0, 'backOut', 1);
	modManager.queueEase(656, 662, "transformY",  ClientPrefs.downScroll ? 67 : -67, 'backOut', -1);

	modManager.queueSet(656, "transform0X", -50, -1);
	modManager.queueEase(656, 668, "transform0X", 0, 'backOut', -1);

	modManager.queueSet(656, "transform1X", -25, -1);
	modManager.queueEase(656, 668, "transform1X", 0, 'backOut', -1);

	modManager.queueSet(656,"transform2X", 25, -1);
	modManager.queueEase(656, 668, "transform2X", 0, 'backOut', -1);

	modManager.queueSet(656, "transform3X", 50, -1);
	modManager.queueEase(656, 668, "transform3X", 0, 'backOut', -1);

	modManager.queueSet(656, "confusion", 0, -1);
	modManager.queueEase(656, 662, "confusion", 360, 'cubeOut', -1);

	modManager.queueFuncOnce(783, ()->{
		rotZ = true;	
	});

	modManager.queueSet(784, "beat", 0.25, -1);

	modManager.queueEase(904, 912, "beat", 0, 'quartInOut', -1);

	modManager.queueFuncOnce(904, ()->{
		rotZ = false;	
	});

	modManager.queueFuncOnce(927, ()->{
		rotZ = true;
		wiggle = true;
		//rotY = true;
		mini = true;
		drunkTwo = true;
		rotate = true;
		reverseY = true;
	});

	modManager.queueEase(928, 936, "opponentSwap", 0.5, 'backOut', -1);
	modManager.queueEase(928, 936, "transformX", 0, 'backOut', -1);

	modManager.queueFunc(928, 1184, (event, step) -> {
		elapsed += FlxG.elapsed;	
		modManager.setValue("transformX", Math.sin(elapsed * 5) * 67, 0);
		modManager.setValue("transformX", Math.sin(elapsed * 5) * -67, 1);
	});



	
	modManager.queueSet(928, "localrotateY",  -6.25, 0);
	modManager.queueEase(928, 932, "localrotateY", 0, 'circOut', 0);

	modManager.queueSet(928, "localrotateY",  6.25, -1);
	modManager.queueEase(928, 932, "localrotateY", 0, 'circOut', -1);

	modManager.queueFuncOnce(931, ()->{
		rotY = true;
	});

	modManager.queueEase(1052, 1060, "localrotateX", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'quartInOut', -1);



	modManager.queueFunc(1184, 1216, (event, step) -> {
		//elapsed += FlxG.elapsed;	
		//modManager.setValue("centerrotateY", 5 * elapsed);
	});

	modManager.queueFuncOnce(1183, ()->{
		reverseY = false;
	});
	modManager.queueFuncOnce(1184, ()->{
		rotZ = false;
		wiggle = false;
		rotY = false;
		mini = false;
		drunkTwo = false;
		rotate = false;
	});

	modManager.queueEase(1184, 1190, "opponentSwap", 0, 'cubeOut', -1);
	modManager.queueEase(1184, 1188, "transformX", 0, 'cubeOut', 0);
	modManager.queueEase(1184, 1188, "transformX", 0, 'cubeOut', 1);
	modManager.queueEase(1184, 1188, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeOut', -1);
	modManager.queueEase(1184, 1188, "beat", 0, 'backOut', -1);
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
