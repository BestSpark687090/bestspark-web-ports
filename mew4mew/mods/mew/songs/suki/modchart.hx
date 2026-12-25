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

	essentialModchart();
}


//"v-slice sustains" break if you have less than 2 subdivisions so idk
function onLoad() {
	holdSubdivisions = ClientPrefs.lowQuality ? 1 : 4;
}

function essentialModchart(){
	modManager.setValue("opponentSwap", 0.5, -1);

	modManager.queueSet(1, "transformY", 0, -1);
	modManager.queueSet(1, "transformZ", 0, -1);

	opponentStrums.baseAlpha = 0;
	opponentStrums.alpha = 0;
	opponentStrums.showSustainSplashes = false;
}

function loadModchart() 
{	
	modManager.setValue("spiralX", 1, -1);
	
	if(ClientPrefs.scrollChanges){
		modManager.setValue("boost", 0.75, -1);
	}

	modManager.setValue("spiralXPeriod", -0.5, -1);
	modManager.queueSet(1, "opponentSwap", 0.5, -1);
	modManager.queueSet(1, "transformY", 0, -1);
	modManager.queueSet(1, "transformZ", 0, -1);
	modManager.setValue("drunkPeriod", -1, -1);

	

	//modManager.queueEase(924, 928, "localrotateX", ClientPrefs.downScroll ? (0 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeIn', -1);


	for (i in[48, 80, 112, 144, 176, 208, 240]){
		modManager.queueFuncOnce(i, ()->{
			modManager.queueSet(i, "transformX", -100, -1);
			modManager.queueEase(i, i + 16, "transformX", 0, 'quartOut', -1);
		});
	}

	for (i in[32, 64, 96, 128, 160, 192, 224, 256]){
		modManager.queueFuncOnce(i, ()->{
			modManager.queueSet(i, "transformX", 100, -1);
			modManager.queueEase(i, i + 16, "transformX", 0, 'quartOut', -1);
		});
	}

	
	modManager.queueEase(272, 278, "drunk", 0.5, 'backOut', -1);
	modManager.queueEase(272, 278, "boost", 0, 'quartOut', -1);
	
	//modManager.queueEase(272, 278, "spiralX", 0, 'quartOut', -1);

	for (i in[272, 400]){	
		modManager.queueEase(i, i + 12, "confusion", 360, 'quartOut', -1);
		modManager.queueSet(i + 12, "confusion", 0, -1);

		modManager.queueSet(i, "tipsy", 1.5, -1);
		modManager.queueEase(i, i + 12, "tipsy", 0.25, 'quartOut', -1);



		modManager.queueSet(i, "transform0X", -50, -1);
		modManager.queueEase(i, i + 12, "transform0X", 0, 'circOut', -1);

		modManager.queueSet(i, "transform1X", -25, -1);
		modManager.queueEase(i, i + 12, "transform1X", 0, 'backOut', -1);

		modManager.queueSet(i, "transform2X", 25, -1);
		modManager.queueEase(i, i + 12, "transform2X", 0, 'backOut', -1);

		modManager.queueSet(i, "transform3X", 50, -1);
		modManager.queueEase(i, i + 12, "transform3X", 0, 'circOut', -1);		
	}

	//modManager.queueEase(396, 404, "localrotateX", ClientPrefs.downScroll ? (-360 * FlxAngle.TO_RAD) : (360 * FlxAngle.TO_RAD), 'cubeInOut', -1);


	

	modManager.queueSet(544, "drunk", 0, -1);
	modManager.queueSet(544, "boost", 0, -1);
	modManager.queueSet(544, "tipsy", 0, -1);


	for (i in[576, 600, 624, 656]){
		modManager.queueEase(i, i + 4, "transformX", -100, 'quartOut', -1);
		
	}

	for (i in[560, 592, 608, 640]){
		modManager.queueEase(i, i + 4, "transformX", 100, 'quartOut', -1);
	}

	modManager.queueEase(664, 672, "transformX", 0, 'quartIn', -1);

	modManager.queueEase(800, 804, "reverse0", 1, "circOut", -1);
	modManager.queueEase(800, 804, "reverse2", 1, "circOut", -1);
	modManager.queueEase(800, 804, "centered", 1, "circOut", -1);
	modManager.queueEase(800, 804, "transformZ", -0.35, "circOut", -1);

	modManager.queueEase(956, 964, "localrotateZ", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeInOut', -1);
	modManager.queueEase(960, 968, "localrotateY", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'cubeOut', -1);

	modManager.queueEase(960, 968, "confusion", 360, 'quartOut', -1);
	modManager.queueSet(968, "confusion", 0, -1);


	modManager.queueEase(1088, 1096, "transformY", 0, "quartOut", -1);
	modManager.queueEase(1088, 1096, "transformX", 0, "quartOut", -1);

	modManager.queueSet(1344, "reverse0", 0, -1);
	modManager.queueSet(1344, "reverse2", 0, -1);
	modManager.queueSet(1344, "centered", 0, -1);
	modManager.queueSet(1344, "transformZ", 0, -1);
	modManager.queueSet(1344, "localrotateZ", 0, -1);
	modManager.queueSet(1344, "localrotateY", 0, -1);

	
	modManager.queueSet(1344, "spiralX", 1, -1);
	if(ClientPrefs.scrollChanges){
		modManager.queueSet(1344, "boost", 0.75, -1);
	}

	modManager.queueFuncOnce(799, ()->{
		//mini = true;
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
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", 25, 'circOut', -1);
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
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", 0, 'circIn', -1);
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
