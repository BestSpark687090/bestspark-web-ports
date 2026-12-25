import flixel.math.FlxAngle;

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

function onCreatePost() {
	if (ClientPrefs.modcharts){
		loadModchart();
	}
}


function onLoad() {
	holdSubdivisions = ClientPrefs.lowQuality ? 1 : 4;
}

//this should really be commented but i'm far too deep for that now
function loadModchart() 
{
	modManager.queueSet(1, "drunkPeriod", -0.5, -1);
	//modManager.queueSet(1, "drunkOffset", -1, -1);	

	for (s in [0, 16, 32, 48, 64, 80, 96]){
		for (i in[0, 1]){
			modManager.queueSet(s, "transformX", -75, i);
			modManager.queueEase(s, s + 6, "transformX", 0, 'cubeOut', i);
		}
	}

	for (s in [10, 26, 42, 56, 74, 90, 106]){
		for (i in[0, 1]){
			modManager.queueSet(s, "transformX", 75, i);
			modManager.queueEase(s, s + 6, "transformX", 0, 'cubeOut', i);
		}
	}

	for (s in [112, 120]){
		for (i in[0, 1]){
			modManager.queueSet(s, "transform0Y", -50, i);
			modManager.queueEase(s, s + 4, "transform0Y", 0, 'cubeOut', i);

			modManager.queueSet(s, "transform1Y", 50, i);
			modManager.queueEase(s, s + 4, "transform1Y", 0, 'cubeOut', i);

			modManager.queueSet(s, "transform2Y", -50, i);
			modManager.queueEase(s, s + 4, "transform2Y", 0, 'cubeOut', i);

			modManager.queueSet(s, "transform3Y", 50, i);
			modManager.queueEase(s, s + 4, "transform3Y", 0, 'cubeOut', i);
		}
	}

	for (s in [116, 124]){
		for (i in[0, 1]){
			modManager.queueSet(s, "transform0Y", 50, i);
			modManager.queueEase(s, s + 4, "transform0Y", 0, 'cubeOut', i);

			modManager.queueSet(s, "transform1Y", -50, i);
			modManager.queueEase(s, s + 4, "transform1Y", 0, 'cubeOut', i);

			modManager.queueSet(s, "transform2Y", 50, i);
			modManager.queueEase(s, s + 4, "transform2Y", 0, 'cubeOut', i);

			modManager.queueSet(s, "transform3Y", -50, i);
			modManager.queueEase(s, s + 4, "transform3Y", 0, 'cubeOut', i);
		}
	}

	modManager.queueFuncOnce(128, ()->{
		rotZ = true;
	});

	for (i in[0, 1]){
		modManager.queueEase(128, 136, "confusion", 360, 'circOut', i);
		modManager.queueSet(136, "confusion", 0, i);

		modManager.queueEase(128, 136, "localrotateY", (360 * FlxAngle.TO_RAD), 'circOut', i);
		modManager.queueSet(136, "localrotateY", 0, i);

		
		modManager.queueEase(128, 132, "beat", 0.25, 'cubeOut', i);

		modManager.queueEase(368, 370, "beat", 0, 'cubeOut', i);

		modManager.queueEase(384, 390, "tipsy", 0.25, 'quartOut', i);
		modManager.queueEase(376, 388, "drunk", 0.5, 'quartInOut', i);

		modManager.queueEase(448, 452, "tipsy", 0, 'cubeOut', i);
		modManager.queueEase(448, 452, "drunk", 0, 'cubeOut', i);
		modManager.queueEase(448, 450, "beat", 0.25, 'cubeOut', i);

		modManager.queueEase(496, 502, "beat", 0, 'cubeOut', i);
	}

	modManager.queueFuncOnce(368, ()->{
		rotZ = false;
	});

	for (i in[0, 1]){
		modManager.queueEase(480, 484, "opponentSwap", 0.05, 'circOut', i);
		modManager.queueEase(484, 488, "opponentSwap", 0.1, 'circOut', i);
		modManager.queueEase(488, 492, "opponentSwap", 0.15, 'circOut', i);
		modManager.queueEase(492, 496, "opponentSwap", 0.25, 'circOut', i);
		modManager.queueEase(496, 500, "opponentSwap", 0.5, 'circOut', i);
	}

	//modManager.queueSet(511, "drunkPeriod", 0, -1);

	modManager.queueFuncOnce(511, ()->{
		rotate = true;
		drunkTwo = true;
		wiggleTwo = true;
		wiggleZ = true;
		//miniBeat = true;
	});

	modManager.queueEase(512, 516, "beat", 0.5, 'cubeOut', 1);

	for (s in [612, 620, 628, 832]){
		modManager.queueSet(s, "confusion", -360, 1);
		modManager.queueEase(s, s + 6, "confusion", 0, 'cubeOut', 1);

		modManager.queueSet(s, "squish", 0.5, 1);
		modManager.queueEase(s, s + 6, "squish", 0, 'backOut', 1);

		modManager.queueSet(s, "transform0X", -200, 1);
		modManager.queueEase(s, s + 6, "transform0X", 0, 'backOut', 1);

		modManager.queueSet(s, "transform1X", -100, 1);
		modManager.queueEase(s, s + 6, "transform1X", 0, 'backOut', 1);

		modManager.queueSet(s, "transform2X", 100, 1);
		modManager.queueEase(s, s + 6, "transform2X", 0, 'backOut', 1);

		modManager.queueSet(s, "transform3X", 200, 1);
		modManager.queueEase(s, s + 6, "transform3X", 0, 'backOut', 1);
		
	}

	modManager.queueSet(512, "localrotateY", (360 * FlxAngle.TO_RAD), 1);
	modManager.queueEase(512, 518, "localrotateY", 0, 'cubeOut', 1);
	

	modManager.queueEase(606, 612, "localrotateX", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'backIn', 1);
	modManager.queueEase(606, 612, "transformY", ClientPrefs.downScroll ? -67 : 67, 'backIn', 1);

	modManager.queueEase(614, 620, "localrotateZ", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeIn', 1);
	modManager.queueEase(614, 620, "localrotateY", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'cubeIn', 1);
	modManager.queueEase(614, 620, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeIn', 1);

	modManager.queueEase(622, 628, "localrotateX", ClientPrefs.downScroll ? (360 * FlxAngle.TO_RAD) : (-360 * FlxAngle.TO_RAD), 'backIn', 1);
	modManager.queueEase(622, 628, "transformY", ClientPrefs.downScroll ? -67 : 67, 'backIn', 1);

	modManager.queueEase(832, 840, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeOut', 1);

	for (i in[0, 1]){
		modManager.queueEase(832, 840, "reverse", 1, 'cubeOut', 1);
		modManager.queueEase(832, 840, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeOut', i);
		modManager.queueEase(832, 840, "beat", 0, 'cubeOut', i);
		modManager.queueSet(840, "reverse", 0, 1);
		modManager.queueSet(840, "localrotateY", 0, 1);
		modManager.queueSet(840, "localrotateZ", 0, 1);
		modManager.queueSet(840, "localrotateX", 0, 1);

		modManager.queueEase(848, 852, "opponentSwap", 0.25, 'circOut', i);
		modManager.queueEase(852, 856, "opponentSwap", 0.15, 'circOut', i);
		modManager.queueEase(856, 860, "opponentSwap", 0.05, 'circOut', i);
		modManager.queueEase(860, 864, "opponentSwap", 0, 'circOut', i);
	}

	modManager.queueFuncOnce(832, ()->{
		rotate = false;
		drunkTwo = false;
		wiggleTwo = false;
		wiggleZ = false;
		//miniBeat = true;
	});

	
	

	modManager.queueFunc(924, 960, (event, step) -> {
		elapsed += FlxG.elapsed;	
		modManager.setValue("transformX", Math.sin(elapsed * 2) * 67, 0);
	});

	//kris 3D thing
	modManager.queueEase(924, 936, "localrotateX", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'quadInOut', 0);
	modManager.queueEase(924, 936, "transformY", ClientPrefs.downScroll ? -67 : 67, 'quadInOut', 0);
	modManager.queueEase(924, 936, "opponentSwap", 0.15, 'quadInOut', 0);
	modManager.queueEase(924, 932, "drunk", 0.75, 'quartInOut', 0);
	modManager.queueEase(924, 932, "tipsy", 1, 'quartInOut', 0);


	modManager.queueEase(928, 944, "confusion", 360, 'circOut', 0);

	modManager.queueEase(944, 960, "confusion", 0, 'circOut', 0);

	modManager.queueEase(940, 952, "localrotateX", ClientPrefs.downScroll ? (-360 * FlxAngle.TO_RAD) : (360 * FlxAngle.TO_RAD), 'quadInOut', 0);
	modManager.queueEase(940, 952, "transformY", ClientPrefs.downScroll ? 67 : -67, 'quadInOut', 0);
	modManager.queueEase(940, 952, "opponentSwap", 0, 'quadInOut', 0);


	for (s in [928, 938, 944, 960]){
		modManager.queueSet(s, "squish", -0.25, 0);
		modManager.queueEase(s, s + 6, "squish", 0, 'backOut', 0);

		modManager.queueSet(s, "transform0X", -100, 0);
		modManager.queueEase(s, s + 5, "transform0X", 0, 'backOut', 0);

		modManager.queueSet(s, "transform1X", -50, 0);
		modManager.queueEase(s, s + 6, "transform1X", 0, 'backOut', 0);

		modManager.queueSet(s, "transform2X", 50, 0);
		modManager.queueEase(s, s + 6, "transform2X", 0, 'backOut', 0);

		modManager.queueSet(s, "transform3X", 100, 0);
		modManager.queueEase(s, s + 5, "transform3X", 0, 'backOut', 0);
		
	}


	for (s in [952, 954, 956, 958]){
		modManager.queueSet(s, "squish", -0.1, 0);
		modManager.queueEase(s, s + 2, "squish", 0, 'backOut', 0);

		modManager.queueSet(s, "transform0X", -50, 0);
		modManager.queueEase(s, s + 2, "transform0X", 0, 'backOut', 0);

		modManager.queueSet(s, "transform1X", -25, 0);
		modManager.queueEase(s, s + 2, "transform1X", 0, 'backOut', 0);

		modManager.queueSet(s, "transform2X", 25, 0);
		modManager.queueEase(s, s + 2, "transform2X", 0, 'backOut', 0);

		modManager.queueSet(s, "transform3X", 50, 0);
		modManager.queueEase(s, s + 2, "transform3X", 0, 'backOut', 0);
		
	}

	modManager.queueFuncOnce(959, ()->{
		miniBeat = true;
		rotZ = true;
	});

	modManager.queueSet(960, "beat", 0.25, 0);
	modManager.queueSet(960, "beat", 0.25, 1);

	modManager.queueEase(960, 968, "localrotateY", -6.25, 'circOut', 0);

	modManager.queueEase(960, 964, "drunk", 0, 'backOut', 0);
	modManager.queueEase(960, 964, "tipsy", 0, 'backOut', 0);
	modManager.queueEase(960, 964, "transformX", 0, 'backOut', 0);

	modManager.queueFuncOnce(1168, ()->{
		miniBeat = false;
		rotZ = false;
	});

	for (i in[0, 1]){
		modManager.queueEase(1168, 1172, "beat", 0, 'cubeOut', i);

		modManager.queueSet(1184, "confusion", -360, i);
		modManager.queueEase(1184, 1192, "confusion", 0, 'cubeOut', i);

		modManager.queueEase(1184, 1192, "tipsy", 0.25, 'backOut', i);
		modManager.queueEase(1176, 1192, "drunk", 0.5, 'quartInOut', i);

		modManager.queueEase(1248, 1252, "tipsy", 0, 'cubeOut', i);
		modManager.queueEase(1248, 1252, "drunk", 0, 'cubeOut', i);
		modManager.queueEase(1248, 1250, "beat", 0.25, 'cubeOut', i);
	}

	//kris thing 2
	modManager.queueEase(1048, 1052, "squish", 0, 'backOut', -1);

	modManager.queueFuncOnce(1051, ()->{
		miniBeat = false;
		rotZ = false;
	});


	modManager.queueFunc(1052, 1088, (event, step) -> {
		elapsed += FlxG.elapsed;
		for(i in[0, 1]){
			modManager.setValue("transformX", Math.sin(elapsed * 2) * 67, i);
		}
	});

	modManager.queueSet(1051, "localrotateX", 0, 0);

	for(i in[0, 1]){
		modManager.queueEase(1052, 1064, "localrotateX", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'quadInOut', i);
		modManager.queueEase(1052, 1064, "transformY", ClientPrefs.downScroll ? -67 : 67, 'quadInOut', i);
		modManager.queueEase(1052, 1064, "opponentSwap", 0.15, 'quadInOut', i);
		modManager.queueEase(1052, 1060, "drunk", 0.75, 'quartInOut', i);
		modManager.queueEase(1052, 1060, "tipsy", 1, 'quartInOut', i);

		modManager.queueEase(1056, 1072, "confusion", 360, 'circOut', i);
		modManager.queueEase(1072, 1088, "confusion", 0, 'circOut', i);

		modManager.queueEase(1068, 1080, "localrotateX", ClientPrefs.downScroll ? (-360 * FlxAngle.TO_RAD) : (360 * FlxAngle.TO_RAD), 'quadInOut', i);
		modManager.queueEase(1068, 1080, "opponentSwap", 0, 'quadInOut', i);
		modManager.queueEase(1068, 1080, "transformY", ClientPrefs.downScroll ? 67 : -67, 'quadInOut', i);
	}
	


	for (s in [1056, 1066, 1072, 1088]){
		for (i in[0, 1]){
			modManager.queueSet(s, "squish", -0.25, i);
			modManager.queueEase(s, s + 6, "squish", 0, 'backOut', i);

			modManager.queueSet(s, "transform0X", -100, i);
			modManager.queueEase(s, s + 5, "transform0X", 0, 'backOut', i);

			modManager.queueSet(s, "transform1X", -50, i);
			modManager.queueEase(s, s + 6, "transform1X", 0, 'backOut', i);

			modManager.queueSet(s, "transform2X", 50, i);
			modManager.queueEase(s, s + 6, "transform2X", 0, 'backOut', i);

			modManager.queueSet(s, "transform3X", 100, i);
			modManager.queueEase(s, s + 5, "transform3X", 0, 'backOut', i);
		}
	}


	for (s in [1080, 1082, 1084, 1086]){
		for (i in[0, 1]){
			modManager.queueSet(s, "squish", -0.1, i);
			modManager.queueEase(s, s + 2, "squish", 0, 'backOut', i);

			modManager.queueSet(s, "transform0X", -50, i);
			modManager.queueEase(s, s + 2, "transform0X", 0, 'backOut', i);

			modManager.queueSet(s, "transform1X", -25, i);
			modManager.queueEase(s, s + 2, "transform1X", 0, 'backOut', i);

			modManager.queueSet(s, "transform2X", 25, i);
			modManager.queueEase(s, s + 2, "transform2X", 0, 'backOut', i);

			modManager.queueSet(s, "transform3X", 50, i);
			modManager.queueEase(s, s + 2, "transform3X", 0, 'backOut', i);
		}
	}

	modManager.queueFuncOnce(1087, ()->{
		miniBeat = true;
		rotZ = true;
	});


	for (i in[0, 1]){
		modManager.queueSet(1088, "beat", 0.25, i);

		modManager.queueSet(1087, "localrotateY", 0, i);
		modManager.queueEase(1088, 1094, "localrotateY", -6.25, 'circOut', i);

		

		modManager.queueEase(1088, 1092, "drunk", 0, 'backOut', i);
		modManager.queueEase(1088, 1092, "tipsy", 0, 'backOut', i);
		modManager.queueEase(1088, 1092, "transformX", 0, 'backOut', i);

		modManager.queueEase(1088, 1092, "drunk", 0, 'backOut', i);
		modManager.queueEase(1088, 1092, "tipsy", 0, 'backOut', i);

		modManager.queueEase(1372, 1380, "tipsy", 0.5, 'cubeInOut', i);
		modManager.queueEase(1296, 1300, "beat", 0, 'circOut', i);

		modManager.queueSet(1330, "opponentSwap", 0.5, i);
		modManager.queueEase(1366, 1380, "transform0X", -350, 'quartOut', 1);
		modManager.queueEase(1366, 1380, "transform1X", -325, 'quartOut', 1);
		modManager.queueEase(1366, 1380, "transform2X", 325, 'quartOut', 1);
		modManager.queueEase(1366, 1380, "transform3X", 350, 'quartOut', 1);


		modManager.queueEase(1616, 1622, "transform0X", 0, 'cubeOut', 1);
		modManager.queueEase(1616, 1622, "transform1X", 0, 'cubeOut', 1);
		modManager.queueEase(1616, 1622, "transform2X", 0, 'cubeOut', 1);
		modManager.queueEase(1616, 1622, "transform3X", 0, 'cubeOut', 1);
	}


	//mew mew thing

	modManager.queueFuncOnce(1484, ()->{
		miniBeat = false;
		rotZ = false;
	});

	for (i in[0, 1]){

		modManager.queueSet(1484, "beat", 0, i);




		modManager.queueEase(1616, 1624, "drunk", 0, 'backOut', i);
		modManager.queueEase(1616, 1624, "tipsy", 0, 'backOut', i);
	}


	



	modManager.queueFuncOnce(1647, ()->{
		rotate = true;
		drunkTwo = true;
		wiggleTwo = true;
		wiggleZ = true;
		//miniBeat = true;
	});

	modManager.queueEase(1648, 1650, "beat", 0.5, 'cubeOut', 1);

	for (s in [1748, 1750, 1756, 1764]){
		modManager.queueSet(s, "confusion", -360, 1);
		modManager.queueEase(s, s + 6, "confusion", 0, 'cubeOut', 1);

		modManager.queueSet(s, "squish", 0.5, 1);
		modManager.queueEase(s, s + 6, "squish", 0, 'backOut', 1);

		modManager.queueSet(s, "transform0X", -200, 1);
		modManager.queueEase(s, s + 6, "transform0X", 0, 'backOut', 1);

		modManager.queueSet(s, "transform1X", -100, 1);
		modManager.queueEase(s, s + 6, "transform1X", 0, 'backOut', 1);

		modManager.queueSet(s, "transform2X", 100, 1);
		modManager.queueEase(s, s + 6, "transform2X", 0, 'backOut', 1);

		modManager.queueSet(s, "transform3X", 200, 1);
		modManager.queueEase(s, s + 6, "transform3X", 0, 'backOut', 1);
		
	}

	modManager.queueSet(1648, "localrotateY", (360 * FlxAngle.TO_RAD), 1);
	modManager.queueEase(1648, 1654, "localrotateY", 0, 'cubeOut', 1);
	

	modManager.queueSet(1741, "localrotateX", 0, 1);
	modManager.queueEase(1742, 1748, "localrotateX", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'backIn', 1);
	modManager.queueEase(1742, 1748, "transformY", ClientPrefs.downScroll ? -67 : 67, 'backIn', 1);

	modManager.queueEase(1750, 1756, "localrotateZ", ClientPrefs.downScroll ? (-180 * FlxAngle.TO_RAD) : (180 * FlxAngle.TO_RAD), 'cubeIn', 1);
	modManager.queueEase(1750, 1756, "localrotateY", ClientPrefs.downScroll ? (180 * FlxAngle.TO_RAD) : (-180 * FlxAngle.TO_RAD), 'cubeIn', 1);
	modManager.queueEase(1750, 1756, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeIn', 1);

	modManager.queueEase(1758, 1764, "localrotateX", ClientPrefs.downScroll ? (360 * FlxAngle.TO_RAD) : (-360 * FlxAngle.TO_RAD), 'backIn', 1);
	modManager.queueEase(1758, 1764, "transformY", ClientPrefs.downScroll ? -67 : 67, 'backIn', 1);

	for (i in[0, 1]){
		modManager.queueEase(1968, 1984, "reverse", 1, 'cubeOut', 1);
		modManager.queueEase(1968, 1984, "transformY", ClientPrefs.downScroll ? 67 : -67, 'cubeOut', i);
		modManager.queueEase(1968, 1984, "beat", 0, 'cubeOut', i);

		modManager.queueSet(1984, "reverse", 0, 1);
		modManager.queueSet(1984, "localrotateY", 0, i);
		modManager.queueSet(1984, "localrotateZ", 0, i);
		modManager.queueSet(1984, "localrotateX", 0, i);

		modManager.queueEase(1984, 1988, "opponentSwap", 0.25, 'circOut', i);
		modManager.queueEase(1988, 1992, "opponentSwap", 0.15, 'circOut', i);
		modManager.queueEase(1992, 1996, "opponentSwap", 0.05, 'circOut', i);
		modManager.queueEase(1996, 2000, "opponentSwap", 0, 'circOut', i);
	}

	modManager.queueFuncOnce(1968, ()->{
		rotate = false;
		drunkTwo = false;
		wiggleTwo = false;
		wiggleZ = false;
		//miniBeat = true;
	});

	modManager.queueFuncOnce(2023, ()->{
		rotate = true;
		drunkTwo = true;
		wiggleTwo = true;
		wiggleZ = true;
		rotZ = true;
		
	});

	for (i in [0, 1]){
		modManager.queueEase(2024, 2028, "beat", 0.5, 'backOut', i);
		modManager.queueEase(2024, 2032, "localrotateY", (360 * FlxAngle.TO_RAD), 'backOut', i);
		modManager.queueEase(2216, 2220, "beat", 0, 'cubeOut', i);
	}

	modManager.queueFuncOnce(2152, ()->{
		rotate = false;
		drunkTwo = false;
		wiggleTwo = false;
		wiggleZ = false;
		rotZ = false;
		//miniBeat = true;
	});
}


function onBeatHit() {
	for(i in[0, 1]){

		if (ClientPrefs.modcharts){ 
			if (miniBeat){
				modManager.setValue("miniY", -0.1, i);
				modManager.queueEase(curStep + 1, curStep + 4, "miniY", 0, 'cubeOut', i);

				modManager.setValue("miniX", -0.1, i);
				modManager.queueEase(curStep + 1, curStep + 4, "miniX", 0, 'cubeOut', i);
			}

			if (curBeat % 2 == 0){
				if (rotX){
					modManager.setValue("localrotateX", 0.5, i);
					modManager.queueEase(curStep + 1, curStep + 4, "localrotateX", 0, 'circOut', i);
				}

				if (rotY){
					modManager.setValue("localrotateY", 0.5, i);
					modManager.queueEase(curStep + 1, curStep + 4, "localrotateY", 0, 'circOut', i);
				}

				if (reverseY){
					modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? 50 : -50, 'circOut', i);
				}

				if (legacyReverseY){
					modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? -25 : 25, 'circOut', i);
				}

				if (wiggle){
					modManager.setValue("drunk", 1, i);
					modManager.queueEase(curStep + 1, curStep + 8, "drunk", 0, 'cubeOut', i);
				}

				if (wiggleZ){
					modManager.setValue("tipZ", 1, i);
					modManager.queueEase(curStep + 1, curStep + 8, "tipZ", 0, 'cubeOut', i);
				}

				if (rotZ){
					modManager.setValue("localrotateZ", 0.1, i);
					modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", 0, 'circOut', i);
				}

				if (squish){
					modManager.setValue("squish", 0.25, i);
					modManager.queueEase(curStep + 1, curStep + 8, "squish", 0, 'circOut', i);
				}

				if (rotate){
					modManager.setValue("confusion0", -20, i);
					modManager.queueEase(curStep + 1, curStep + 8, "confusion0", 0, 'backOut', i);

					modManager.setValue("confusion1", -10, i);
					modManager.queueEase(curStep + 1, curStep + 8, "confusion1", 0, 'backOut', i);

					modManager.setValue("confusion2", 10, i);
					modManager.queueEase(curStep + 1, curStep + 8, "confusion2", 0, 'backOut', i);

					modManager.setValue("confusion3", 20, i);
					modManager.queueEase(curStep + 1, curStep + 8, "confusion3", 0, 'backOut', i);
				}

				if (drunk){
					modManager.setValue("tipsy", 1.5, i);
					modManager.queueEase(curStep + 1, curStep + 8, "tipsy", 0, 'backOut', i);
				}

				if (spread){
					modManager.setValue("transform0X", -50, i);
					modManager.queueEase(curStep + 1, curStep + 8, "transform0X", 0, 'circOut', i);

					modManager.setValue("transform1X", -25, i);
					modManager.queueEase(curStep + 1, curStep + 7, "transform1X", 0, 'backOut', i);

					modManager.setValue("transform2X", 25, i);
					modManager.queueEase(curStep + 1, curStep + 7, "transform2X", 0, 'backOut', i);

					modManager.setValue("transform3X", 50, i);
					modManager.queueEase(curStep + 1, curStep + 8, "transform3X", 0, 'circOut', i);
				}

				if (mini){
					modManager.setValue("miniY", -0.1, i);
					modManager.queueEase(curStep + 1, curStep + 4, "miniY", 0, 'backOut', i);

					modManager.setValue("miniX", -0.1, i);
					modManager.queueEase(curStep + 1, curStep + 4, "miniX", 0, 'backOut', i);
				}
			}
		

			if (curBeat % 2 == 1){
				if (reverseY){
					modManager.queueEase(curStep + 1, curStep + 4, "transformY", ClientPrefs.downScroll ? 67 : -67, 'circIn', i);
				}

				if (legacyReverseY){
					modManager.queueEase(curStep + 1, curStep + 4, "transformY", 0, 'circIn', i);
				}

				if (wiggleTwo){
					modManager.setValue("drunk", 1, i);
					modManager.queueEase(curStep + 1, curStep + 8, "drunk", 0, 'cubeOut', i);
				}

				if (rotX){
					modManager.setValue("localrotateX", 0, i);
					modManager.queueEase(curStep + 1, curStep + 4, "localrotateX", 0, 'circOut', i);
				}

				if (rotY){
					modManager.setValue("localrotateY", -0.5, i);
					modManager.queueEase(curStep + 1, curStep + 4, "localrotateY", 0, 'circOut', i);
				}

				if (rotZ){
					modManager.setValue("localrotateZ", -0.1, i);
					modManager.queueEase(curStep + 1, curStep + 4, "localrotateZ", 0, 'circOut', i);
				}


				if (spreadTwo){
					modManager.setValue("transform0X", -100, i);
					modManager.queueEase(curStep + 1, curStep + 8, "transform0X", 0, 'backOut', i);

					modManager.setValue("transform1X", -50, i);
					modManager.queueEase(curStep + 1, curStep + 8, "transform1X", 0, 'backOut', i);

					modManager.setValue("transform2X", 50, i);
					modManager.queueEase(curStep + 1, curStep + 8, "transform2X", 0, 'backOut', i);

					modManager.setValue("transform3X", 100, i);
					modManager.queueEase(curStep + 1, curStep + 8, "transform3X", 0, 'backOut', i);
				}


				if (drunkTwo){
					modManager.setValue("tipsy", 1.5, i);
					modManager.queueEase(curStep + 1, curStep + 8, "tipsy", 0, 'backOut', i);
				}
			}
		}
	}
}