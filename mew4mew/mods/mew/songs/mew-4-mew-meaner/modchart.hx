import flixel.math.FlxAngle;
import openfl.filters.ShaderFilter;

var bounceX:Bool = false;
var bounceY:Bool = false;
var bounceZ:Bool = false;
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
var wiggleTwo:Bool = false;
var wiggleZ:Bool = false;
var reverseY:Bool = false;
var legacyReverseY:Bool = false;

var elapsed = 0;

var theY = 0;
var theRot1 = 0;
var theRot2 = 0;
var theRot3 = 0;

var repeatThing = 1;


function onLoad() {
	holdSubdivisions = ClientPrefs.lowQuality ? 1 : 4;
}

function numericForInterval(start, end, interval, func) {
	var index = start;
	while (index < end) {
		func(index);
		index += interval;
	}
}


function opponentTrans(target, duration){
	if (charSelected == "pinktes"){
		FlxTween.tween(getFieldFromID(0), {alpha: target}, duration);
		if (ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(0), {baseAlpha: target}, duration);
		}
	}

	if (charSelected == "spirit"){
		FlxTween.tween(getFieldFromID(1), {alpha: target}, duration);
		if (ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(1), {baseAlpha: target}, duration);
		}
	}
}

function playerTrans(target, duration){
	if (charSelected == "pinktes"){
		FlxTween.tween(getFieldFromID(1), {alpha: target}, duration);
		if (ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(1), {baseAlpha: target}, duration);
		}
	}

	if (charSelected == "spirit"){
		FlxTween.tween(getFieldFromID(0), {alpha: target}, duration);
		if (ClientPrefs.opponentStrums){
			FlxTween.tween(getFieldFromID(0), {baseAlpha: target}, duration);
		}
	}
}



function onCreatePost() {
	if (ClientPrefs.modcharts){
		loadModchart();
		//backwardsScroll();
		getFieldFromID(1).alpha = 0;
		getFieldFromID(1).baseAlpha = 0;

		getFieldFromID(0).alpha = 0;
		getFieldFromID(0).baseAlpha = 0;
	}
}


function backwardsScroll(){
	//these two aren't required for the effect
	//modManager.queueEase(1, 16, "bumpy", 1, 'cubeInOut', -1);
	//modManager.queueSet(1, "bumpyPeriod", 7.5, -1);




	modManager.queueSet(1, "spiralY", 1, -1);

	modManager.queueSet(1, "spiralZ", -1, -1);
	modManager.setValue("spiralZPeriod", -0.5, -1);

	modManager.queueSet(1, "boost", 1, -1);
	modManager.queueSet(1, "brake", -1, -1);


	modManager.queueSet(1, "sudden", 1, -1);
	modManager.queueSet(1, "suddenOffset", 0.5, -1);	
}

function strumSwipe(){
	modManager.queueFunc(1, 9999, (event, step) -> {
	
		theY += ClientPrefs.downScroll ? -4 : 4;
		modManager.setValue("transformY", theY, -1);

		if(modManager.getValue("transformY") >= 720){
			theY = -200;
		}		
	});
}


function loadModchart() 
{
	modManager.queueSet(1, "opponentSwap", 0.5, -1);
	modManager.setValue("drunkPeriod", -0.25, -1);
	modManager.setValue("spiralZPeriod", -0.5, -1);
	modManager.queueSet(1, "suddenOffset", 0.5, -1);
	
	//modManager.queueSet(1, "localrotateX", ClientPrefs.downScroll ? (-45 * FlxAngle.TO_RAD) : (90 * FlxAngle.TO_RAD), -1);
	//modManager.queueSet(1, "transformY", ClientPrefs.downScroll ? -67 : 67, -1);

	//modManager.queueEase(28, 36, "localrotateX", (-180 * FlxAngle.TO_RAD), 'cubeInOut', -1);
	//modManager.queueEase(28, 36, "localrotateY", (180 * FlxAngle.TO_RAD), 'cubeInOut', -1);
	//modManager.queueEase(28, 36, "localrotateZ", (180 * FlxAngle.TO_RAD), 'cubeInOut', -1);

	modManager.queueFuncOnce(16, ()->{
		playerTrans(1, crotchet/500);
		//showOpponent(crotchet/500);
	});

	modManager.queueFuncOnce(32, ()->{
		opponentTrans(1, crotchet/500);
	});

	modManager.queueEase(32, 38, "opponentSwap", 0, 'cubeOut', -1);
	modManager.queueEase(32, 38, "tipsy", 0.25, 'cubeOut', -1);
	modManager.queueSet(32, "squish", 1, -1);
	modManager.queueEase(32, 36, "squish", 0, "cubeOut", -1);
	modManager.queueEase(32, 38, "drunk", 0.2, 'cubeOut', -1);

	modManager.queueEase(160, 172, 'drunk', 0, 'cubeOut');

	modManager.queueEase(152, 160, 'sudden', 1, 'quartInOut');

	if(ClientPrefs.scrollChanges){
		modManager.queueEase(160, 166, 'boost', 0.75, 'quartInOut');
	}
	modManager.queueEase(152, 166, 'spiralY', 1, 'quartInOut');

	modManager.queueEase(152, 166, 'spiralZ', -1, 'quartInOut');
	
	

	modManager.queueEase(286, 314, 'spiralY', 0, 'quartInOut');
	modManager.queueEase(286, 314, 'spiralZ', 0, 'quartInOut');
	modManager.queueEase(286, 314, 'boost', 0, 'quartOut');

	modManager.queueEase(314, 316, 'sudden', 0, 'quartOut');


	modManager.queueEase(310, 330, 'localrotateX', ClientPrefs.downScroll ? (-360 * FlxAngle.TO_RAD) : (360 * FlxAngle.TO_RAD), 'expoInOut');


	modManager.queueSet(330, "localrotateX", 0, -1);


	



	numericForInterval(160, 223, 16, (step) -> {
		repeatThing *= -1;

		modManager.queueSet(step, "localrotateZ", (10 * FlxAngle.TO_RAD) * repeatThing);
		modManager.queueEase(step, step + 16, 'localrotateZ', 0, 'cubeOut');

		// modManager.queueSet(step, "spiralX", 1);
		// modManager.queueEase(step, step + 16, 'spiralX', 0, 'cubeOut');

		modManager.queueSet(step, "miniY", -0.1, -1);
		modManager.queueEase(step + 1, step + 16, "miniY", 0, 'cubeOut', -1);

		modManager.queueSet(step, "miniX", -0.1, -1);
		modManager.queueEase(step, step + 16, "miniX", 0, 'cubeOut', -1);
	});

	numericForInterval(224, 255, 8, (step) -> {
		repeatThing *= -1;

		modManager.queueSet(step, "localrotateZ", (10 * FlxAngle.TO_RAD) * repeatThing);
		modManager.queueEase(step, step + 8, 'localrotateZ', 0, 'cubeOut');

		// modManager.queueSet(step, "spiralX", 1);
		// modManager.queueEase(step, step + 8, 'spiralX', 0, 'cubeOut');

		modManager.queueSet(step, "miniY", -0.1, -1);
		modManager.queueEase(step + 1, step + 8, "miniY", 0, 'cubeOut', -1);

		modManager.queueSet(step, "miniX", -0.1, -1);
		modManager.queueEase(step, step + 8, "miniX", 0, 'cubeOut', -1);
	});

	numericForInterval(256, 271, 4, (step) -> {
		repeatThing *= -1;

		modManager.queueSet(step, "localrotateZ", (10 * FlxAngle.TO_RAD) * repeatThing);
		modManager.queueEase(step, step + 4, 'localrotateZ', 0, 'cubeOut');

		// modManager.queueSet(step, "spiralX", 1);
		// modManager.queueEase(step, step + 4, 'spiralX', 0, 'cubeOut');

		modManager.queueSet(step, "miniY", -0.1, -1);
		modManager.queueEase(step + 1, step + 4, "miniY", 0, 'cubeOut', -1);

		modManager.queueSet(step, "miniX", -0.1, -1);
		modManager.queueEase(step, step + 4, "miniX", 0, 'cubeOut', -1);
	});

	modManager.queueEase(268, 272, "beat", 0, 'quartInOut', -1);

	modManager.queueEase(256, 272, "tipsy", 0, 'quartInOut', -1);

	modManager.queueEase(320, 324, "tipsy", 0.5, 'cubeOut', -1);
	modManager.queueEase(320, 324, "drunk", 0.25, 'cubeOut', -1);
	modManager.queueEase(320, 324, "beat", 0.25, 'cubeOut', -1);

	modManager.queueFuncOnce(319, ()->{
		reverseY = true;
	});

	modManager.queueFuncOnce(431, ()->{
		reverseY = false;
	});

	modManager.queueEase(398, 432, "beat", 0, 'cubeInOut', -1);
	modManager.queueEase(432, 447, "drunk", 0, 'cubeIn', -1);
	modManager.queueEase(432, 447, "tipsy", 0, 'cubeIn', -1);

	modManager.queueFuncOnce(447, ()->{
		wiggle = true;
		drunkTwo = true;
		wiggleZ = true;
		miniBeat = true;
		bounceZ = true;
		reverseY = true;
	});

	numericForInterval(448, 576, 4, (step) -> {
		repeatThing *= -1;

		modManager.queueSet(step, "transformX", 100 * repeatThing);
		modManager.queueEase(step, step + 4, 'transformX', 0, 'cubeOut');
	});

	modManager.queueFuncOnce(575, ()->{
		wiggle = false;
		drunkTwo = false;
		wiggleZ = false;
		miniBeat = false;
		bounceZ = false;
		reverseY = false;
	});

	modManager.queueEase(448, 452, "beat", 0.5, 'cubeOut', -1);

	modManager.queueEase(576, 580, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeOut', -1);
	modManager.queueEase(576, 580, "beat", 0, 'cubeOut', -1);

	modManager.queueEase(576, 580, "beat", 0, 'cubeOut', -1);

	modManager.queueEase(572, 576, "sudden", 1, 'quartInOut', -1);
	modManager.queueSet(572, "suddenOffset", 0.75, -1);
	modManager.queueSet(572, "spiralXPeriod", -0.5, -1);

	modManager.queueEase(576, 580, "beat", 0, 'cubeOut', -1);
	//modManager.queueEase(576, 582, "spiralX", 1, 'backOut', -1);

	if(ClientPrefs.scrollChanges){
		modManager.queueEase(576, 582, "boost", 0.75, 'backOut', -1);
	}

	modManager.queueSet(824, "sudden", 0, -1);
	modManager.queueSet(824, "spiralX", 0, -1);
	modManager.queueSet(824, "boost", 0, -1);

	numericForInterval(832, 895, 16, (step) -> {
		repeatThing *= -1;

		modManager.queueSet(step, "transformX", 100 * repeatThing);
		modManager.queueEase(step, step + 16, 'transformX', 0, 'cubeOut');

		modManager.queueSet(step, "localrotateZ", (5 * FlxAngle.TO_RAD) * repeatThing);
		modManager.queueEase(step, step + 16, 'localrotateZ', 0, 'cubeOut');

		modManager.queueSet(step, "miniY", -0.1, -1);
		modManager.queueEase(step + 1, step + 16, "miniY", 0, 'cubeOut', -1);

		modManager.queueSet(step, "miniX", -0.1, -1);
		modManager.queueEase(step, step + 16, "miniX", 0, 'cubeOut', -1);
	});


	numericForInterval(896, 927, 8, (step) -> {
		repeatThing *= -1;

		modManager.queueSet(step, "transformX", 100 * repeatThing);
		modManager.queueEase(step, step + 8, 'transformX', 0, 'cubeOut');

		modManager.queueSet(step, "miniY", -0.1, -1);
		modManager.queueEase(step + 1, step + 8, "miniY", 0, 'cubeOut', -1);

		modManager.queueSet(step, "miniX", -0.1, -1);
		modManager.queueEase(step, step + 8, "miniX", 0, 'cubeOut', -1);

		modManager.queueSet(step, "localrotateZ", (5 * FlxAngle.TO_RAD) * repeatThing);
		modManager.queueEase(step, step + 8, 'localrotateZ', 0, 'cubeOut');
	});

	

	modManager.queueFuncOnce(959, ()->{
		wiggle = true;
		drunkTwo = true;
		wiggleZ = true;
		miniBeat = true;
		bounceZ = true;
		reverseY = true;
	});

	modManager.queueFuncOnce(1071, ()->{
		wiggle = false;
		drunkTwo = false;
		wiggleZ = false;
		miniBeat = false;
		bounceZ = false;
		reverseY = false;
	});

	modManager.queueFuncOnce(1087, ()->{
		wiggle = true;
		drunkTwo = true;
		wiggleZ = true;
		miniBeat = true;
		reverseY = true;
	});

	modManager.queueEase(1080, 1088, "opponentSwap", 0.5, 'expoIn', -1);

	modManager.queueEase(1072, 1080, "localrotateZ", (0 * FlxAngle.TO_RAD), 'cubeInOut', -1);

	modManager.queueEase(1088, 1094, "localrotateY", (360 * FlxAngle.TO_RAD), 'cubeOut', -1);

	modManager.queueFuncOnce(1080, ()->{
		opponentTrans(0.15, crotchet/500);
	});

	modManager.queueFuncOnce(1088, ()->{
		if (charSelected == "pinktes"){
			playerStrums.showSustainSplashes = false;
		}else{
			opponentStrums.showSustainSplashes = false;
		}
	});

	modManager.queueFuncOnce(1199, ()->{
		wiggle = false;
		drunkTwo = false;
		wiggleZ = false;
		miniBeat = false;
		rotZ = false;
		reverseY = false;
	});



	modManager.queueFuncOnce(1216, ()->{
		if (charSelected == "pinktes"){
			playerStrums.baseAlpha = 0;
		}else{
			opponentStrums.baseAlpha = 0;
		}
	});

	modManager.queueFunc(1092, 1200, (event, step) -> {
		elapsed += FlxG.elapsed * 2;	
		modManager.setValue("transformX", Math.sin(elapsed * 2) * -67, 0);
		modManager.setValue("transformX", Math.sin(elapsed * 2) * 67, 1);
		modManager.setValue("localrotateZ", Math.sin(elapsed * 2) * -0.1, 0);
		modManager.setValue("localrotateZ", Math.sin(elapsed * 2) * 0.1, 1);
	});

	
	modManager.queueEase(1212, 1216, "localrotateZ", (0 * FlxAngle.TO_RAD), 'backIn', -1);
	modManager.queueEase(1212, 1216, "transformX", 0, 'backIn', -1);
	modManager.queueEase(1212, 1216, "transformY", 0, 'backIn', -1);

	modManager.queueEase(1216, 1220, "confusion", 360, 'cubeOut', 0);
	modManager.queueEase(1216, 1220, "confusion", -360, 'cubeOut', 1);

	modManager.queueEase(1216, 1220, "drunk", 0, 'backOut', -1);
	modManager.queueSet(1216, "localrotateY", 0, -1);
	modManager.queueEase(1216, 1220, "tipsy", 0, 'backOut', -1);
	modManager.queueEase(1216, 1220, "sudden", 1, 'cubeOut');
	modManager.queueEase(1216, 1220, "suddenOffset", 0.8, 'cubeOut');
	modManager.queueEase(1216, 1220, "sudden", 1, 'cubeOut');
	modManager.queueEase(1216, 1220, "tipsy", 0.1, 'backOut', -1);
	modManager.queueEase(1216, 1220, "boost", 0.05, 'backOut', -1);
	modManager.queueEase(1216, 1220, "spiralZ", 0.5, 'backOut', -1);
	modManager.queueEase(1216, 1220, "spiralZPeriod", 0, 'backOut', -1);


	//forget about it

	
	// var strumAffected = 0;

	// for (s in[1216, 1224, 1236, 1240, 1248, 1256, 1264, 1268, 1272, 1280, 1288, 1300, 1304, 1312, 1318, 1320, 1326, 1332, 1336]){
	// 	repeatThing *= -1;

	// 	if(charSelected == "pinktes"){
	// 		strumAffected = 1;
	// 	}

	// 	modManager.queueSet(s, "miniY", -0.2, strumAffected);
	// 	modManager.queueEase(s, s + 4, "miniY", 0, 'cubeOut', strumAffected);
	// 	modManager.queueSet(s, "miniX", -0.2, strumAffected);
	// 	modManager.queueEase(s, s + 4, "miniX", 0, 'cubeOut', strumAffected);


	// 	modManager.queueSet(s, "transformX", 67 * repeatThing, strumAffected);
	// 	modManager.queueEase(s, s + 4, "transformX", 0, "cubeOut", strumAffected);
	// }

	
	modManager.queueFunc(1216, 1336, (s)->{
		elapsed += FlxG.elapsed * 2;

        theRot1 += 0.025;
		theRot2 += 0.01;
		theRot3 -= 0.01;

        if(theRot1 > 360 * FlxAngle.TO_RAD)
            theRot1 = 0;

		if(theRot2 > 360 * FlxAngle.TO_RAD)
            theRot2 = 0;

		if(theRot3 < -360 * FlxAngle.TO_RAD)
            theRot3 = 0;

		if(charSelected == "pinktes"){
			modManager.setValue("localrotateX", theRot1, 1);

			modManager.setValue("localrotateZ", theRot2 * 2, 0);
			modManager.setValue("localrotateX", theRot3 * 2, 0);
			
		}

		if(charSelected == "spirit"){
			modManager.setValue("localrotateX", theRot1, 0);

			modManager.setValue("localrotateZ", theRot2 * 2, 1);
			modManager.setValue("localrotateX", theRot3 * 2, 1);
		}
    });

	modManager.queueFuncOnce(1332, ()->{
		opponentTrans(0, crotchet/1000);
	});


	modManager.queueFuncOnce(1348, ()->{
		opponentTrans(1, crotchet/125);
	});

	modManager.queueFuncOnce(1343, ()->{
		wiggle = false;
		drunkTwo = false;
		wiggleZ = false;
		miniBeat = false;
		bounceZ = false;
		reverseY = false;
	});


	modManager.queueEase(1336, 1348, "opponentSwap", 0, 'quartInOut', -1);
	modManager.queueEase(1336, 1348, "localrotateX", 0, 'quartInOut', -1);
	modManager.queueEase(1336, 1348, "spiralZ", 0, 'quartInOut', -1);
	modManager.queueEase(1336, 1348, "localrotateY", 0, 'quartInOut', -1);
	modManager.queueEase(1336, 1348, "localrotateZ", 0, 'quartInOut', -1);
	modManager.queueEase(1336, 1348, "transformY", ClientPrefs.downScroll ? 67 : -67, 'quartInOut', -1);

	modManager.queueEase(1336, 1344, "sudden", 0, 'quartInOut', -1);

	modManager.queueEase(1344, 1348, "drunk", 0.2, 'backOut', -1);
	modManager.queueEase(1344, 1348, "tipsy", 0.5, 'backOut', -1);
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
			if (bounceX){
				modManager.setValue("localrotateX", 0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateX", 0, 'circOut', -1);
			}

			if (bounceY){
				modManager.setValue("localrotateY", 0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateY", 0, 'circOut', -1);
			}

			if (reverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? 50 : -50, 'circOut', -1);
			}

			if (legacyReverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? -25 : 25, 'circOut', -1);
			}

			if (wiggle){
				modManager.setValue("drunk", 1, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "drunk", 0, 'cubeOut', -1);
			}

			if (wiggleZ){
				modManager.setValue("tipZ", 1, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "tipZ", 0, 'cubeOut', -1);
			}

			if (rotZ){
				//modManager.setValue("localrotateZ", (5 * FlxAngle.TO_RAD), -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", (7.5 * FlxAngle.TO_RAD), 'circOut', -1);
			}

			if (bounceZ){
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
				modManager.setValue("transform0X", -100, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "transform0X", 0, 'circOut', -1);

				modManager.setValue("transform1X", -50, -1);
				modManager.queueEase(curStep + 1, curStep + 3, "transform1X", 0, 'circOut', -1);

				modManager.setValue("transform2X", 50, -1);
				modManager.queueEase(curStep + 1, curStep + 3, "transform2X", 0, 'circOut', -1);

				modManager.setValue("transform3X", 100, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "transform3X", 0, 'circOut', -1);
			}

			if (mini){
				modManager.setValue("miniY", -0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "miniY", 0, 'cubeOut', -1);

				modManager.setValue("miniX", -0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "miniX", 0, 'cubeOut', -1);
			}
		}
		

		if (curBeat % 2 == 1){
			if (reverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? 67 : -67, 'circIn', -1);
			}

			if (legacyReverseY){
				modManager.queueEase(curStep + 1, curStep + 4, "transformY", 0, 'circIn', -1);
			}

			if (wiggleTwo){
				modManager.setValue("drunk", 1, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "drunk", 0, 'cubeOut', -1);
			}

			if (bounceX){
				modManager.setValue("localrotateX", 0, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateX", 0, 'circOut', -1);
			}

			if (bounceY){
				modManager.setValue("localrotateY", -0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateY", 0, 'circOut', -1);
			}

			if (rotZ){
				//modManager.setValue("localrotateZ", (-5 * FlxAngle.TO_RAD), -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", (-20 * FlxAngle.TO_RAD), 'circOut', -1);
			}

			if (bounceZ){
				modManager.setValue("localrotateZ", -0.1, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", 0, 'circOut', -1);
			}


			if (spreadTwo){
				modManager.setValue("transform0X", -100, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "transform0X", 0, 'circOut', -1);

				modManager.setValue("transform1X", -50, -1);
				modManager.queueEase(curStep + 1, curStep + 3, "transform1X", 0, 'circOut', -1);

				modManager.setValue("transform2X", 50, -1);
				modManager.queueEase(curStep + 1, curStep + 3, "transform2X", 0, 'circOut', -1);

				modManager.setValue("transform3X", 100, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "transform3X", 0, 'circOut', -1);
			}

			if (mini){
				modManager.setValue("miniY", -0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "miniY", 0, 'cubeOut', -1);

				modManager.setValue("miniX", -0.5, -1);
				modManager.queueEase(curStep + 1, curStep + 4, "miniX", 0, 'cubeOut', -1);
			}


			if (drunkTwo){
				modManager.setValue("tipsy", 1.5, -1);
				modManager.queueEase(curStep + 1, curStep + 8, "tipsy", 0, 'backOut', -1);
			}
		}
	}
}