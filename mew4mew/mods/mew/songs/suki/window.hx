import funkin.utils.WindowUtil;
import flixel.system.scaleModes.PixelPerfectScaleMode;
import funkin.backend.FunkinRatioScaleMode;
import flixel.math.FlxAngle;

var enabled:Bool = false;
var e = 0;

if (ClientPrefs.windowEffects){
	WindowUtil.resetWindow();
	enabled = true;
}

//essentials: Self explanatory (W: Width & H: Height), using MaxWinX & MaxWinY will make the window go off screen. 
var DefaultWinX:Int = WindowUtil.get_windowX() * 1.33;
var DefaultWinY:Int = WindowUtil.get_windowY();
var DefaultWinW:Int = WindowUtil.get_windowWidth()/1.33;
var DefaultWinH:Int = WindowUtil.get_windowHeight();
var MaxWinX:Int = WindowUtil.get_monitorResolutionWidth();
var MaxWinY:Int = WindowUtil.get_monitorResolutionHeight();
//essentials part 2: Used for tracking Window pos and size
var CurWindowX:Int = DefaultWinX;
var CurWindowY:Int = DefaultWinY;
var CurWindowH:Int = DefaultWinH;
var CurWindowW:Int = DefaultWinW;
var CurWindowAlpha:Float = 1;

//controls the strenghts of the effects (the lower "CircleStrength" & "InfiniteStrength" are the bigger the strength)
var CircleSpeed = 1;
var InfiniteSpeed = 2.5;
var WaterfallSpeed = 10;
var SwipeSpeed = 5;
var HoverSpeed = 1;
var CircleStrength = 0.01;
var HoverStrength = 0.025;
var InfiniteStrength = 0.01;


function onUpdatePost(){
	if (ClientPrefs.windowEffects){
		if (FlxG.stage.window.fullscreen){
			FlxG.stage.window.fullscreen = false;
		}

		if (WindowUtil.get_maximized()){
			WindowUtil.set_maximized(false);
		}
	}
}



function onLoad() {
	holdSubdivisions = ClientPrefs.lowQuality ? 1 : 4;
	if (ClientPrefs.windowEffects){
		FlxG.stage.window.fullscreen = false;
	}
}

function onCreatePost() {
	if (ClientPrefs.windowEffects){
		windowModchart();
		CurWindowX = 0;
		CurWindowY = 0;
		CurWindowW = MaxWinX;
		CurWindowH = MaxWinY;	
		FlxG.scaleMode = new PixelPerfectScaleMode();	
	}
}


function windowModchart()	
{
	modManager.queueFuncOnce(16, ()->{
		WindowReset(crotchet/500, true, true, true, true, true, true, FlxEase.cubeOut);
	});

	for (i in[48, 80, 112, 144, 176, 208, 240]){
		modManager.queueFuncOnce(i, ()->{
			CurWindowX = CurWindowX + 100;
			WindowReset(crotchet/250, true, false, false, false, false, false, FlxEase.quartOut);
		});
	}

	for (i in[32, 64, 96, 128, 160, 192, 224, 256]){
		modManager.queueFuncOnce(i, ()->{
			CurWindowX = CurWindowX - 100;
			WindowReset(crotchet/250, true, false, false, false, false, false, FlxEase.quartOut);
		});
	}

	modManager.queueFuncOnce(104, ()->{
		FlxTween.num(DefaultWinY, MaxWinY, crotchet/500, {ease: FlxEase.expoIn, onUpdate: (t)->{
			CurWindowY = t.value;
		}});
	});

	modManager.queueFuncOnce(112, ()->{
		FlxTween.num(-MaxWinY, DefaultWinY, crotchet/500, {ease: FlxEase.expoOut, onUpdate: (t)->{
			CurWindowY = t.value;
		}});
	});

	modManager.queueFunc(272, 528, (event, step) -> {
		e += FlxG.elapsed;
		windowCircle(false);
	});

	modManager.queueFuncOnce(272, ()->{
		FlxTween.num(0.025, CircleStrength, crotchet/1000, {ease: FlxEase.quartOut, onUpdate: (t)->{
			CircleStrength = t.value;
		}});
	});

	modManager.queueFuncOnce(400, ()->{
		FlxTween.num(CircleStrength * 2, CircleStrength, crotchet/1000, {ease: FlxEase.cubeOut, onUpdate: (t)->{
			CircleStrength = t.value;
		}});
	});

	modManager.queueFuncOnce(528, ()->{
		WindowFullscreen(0.00001, true, true, true, true, true, true, FlxEase.linear);
	});

	modManager.queueFuncOnce(544, ()->{
		WindowReset(0.0001, false, true, true, true, false, false, FlxEase.quartOut);
		FlxTween.num(-MaxWinX, DefaultWinX, crotchet/250, {ease: FlxEase.expoOut, onUpdate: (t)->{
			CurWindowX = t.value;
		}});
	});

	modManager.queueFunc(544, 800, (event, step) -> {
		e += FlxG.elapsed;
		windowHover(true);
	});
	
	for (i in[576, 600, 624, 656]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.num(CurWindowX, DefaultWinX + 100, crotchet/1000, {ease: FlxEase.quartOut, onUpdate: (t)->{
				CurWindowX = t.value;
			}});
		});
	}

	for (i in[560, 592, 608, 640]){
		modManager.queueFuncOnce(i, ()->{
			FlxTween.num(CurWindowX, DefaultWinX - 100, crotchet/1000, {ease: FlxEase.quartOut, onUpdate: (t)->{
				CurWindowX = t.value;
			}});
		});
	}

	modManager.queueFuncOnce(664, ()->{
		FlxTween.num(DefaultWinX + 100, MaxWinX, crotchet/500, {ease: FlxEase.expoIn, onUpdate: (t)->{
			CurWindowX = t.value;
		}});
	});

	modManager.queueFuncOnce(672, ()->{
		FlxTween.num(-MaxWinX, DefaultWinX, crotchet/250, {ease: FlxEase.expoOut, onUpdate: (t)->{
			CurWindowX = t.value;
		}});
	});

	modManager.queueFuncOnce(800, ()->{
		setWindowAlpha(0.0001, 0);
	});

	// modManager.queueFuncOnce(824, ()->{
	// 	setWindowAlpha(crotchet/1250, 0.5);
	// });

	// modManager.queueFuncOnce(830, ()->{
	// 	setWindowAlpha(0.0001, 0);
	// });

	modManager.queueFuncOnce(832, ()->{
		setWindowAlpha(crotchet/1000, 1);
	});

	modManager.queueFunc(832, 1088, (event, step) -> {
		e += FlxG.elapsed;
		windowInfinite(true, false);
	});

	modManager.queueFuncOnce(1088, ()->{
		WindowReset(crotchet/500, true, true, true, true, false, false, FlxEase.quartOut);
	});

	modManager.queueFuncOnce(1336, ()->{
		FlxTween.num(DefaultWinY, MaxWinY, crotchet/500, {ease: FlxEase.expoIn, onUpdate: (t)->{
			CurWindowY = t.value;
		}});
	});

	modManager.queueFuncOnce(1344, ()->{
		FlxTween.num(-MaxWinX, DefaultWinX, crotchet/250, {ease: FlxEase.expoOut, onUpdate: (t)->{
			CurWindowX = t.value;
		}});

		CurWindowY = DefaultWinY;
	});
}






function windowCircle(strumEffect:Bool){
	CurWindowY = (Math.sin(e*-CircleSpeed)/CircleStrength) + DefaultWinY;
	CurWindowX = (Math.cos(e*CircleSpeed)/CircleStrength) + DefaultWinX;
	if(strumEffect){
		if(ClientPrefs.modcharts){
			modManager.setValue("transformX", (Math.cos(e*CircleSpeed)/-CircleStrength), 0);
			modManager.setValue("transformY", (Math.sin(e*CircleSpeed)/CircleStrength), 0);
		}
	}
}

function windowHover(strumEffect:Bool){
	CurWindowY = (Math.sin(e*-HoverSpeed)/HoverStrength) + DefaultWinY;
	if(strumEffect){
		if(ClientPrefs.modcharts){
			modManager.setValue("transformY", (Math.sin(e*HoverSpeed)/HoverStrength), 0);
		}
	}
}

function windowInfinite(strumEffect:Bool, strumRot:Bool){
	CurWindowY = (Math.sin(e*-InfiniteSpeed/2)/InfiniteStrength) + DefaultWinY;
	CurWindowX = (Math.sin(e*InfiniteSpeed)/InfiniteStrength) + DefaultWinX;
	if(ClientPrefs.modcharts){
		if(strumEffect){
			modManager.setValue("transformX", (Math.sin(e*InfiniteSpeed)/-InfiniteStrength), -1);
			modManager.setValue("transformY", (Math.sin(e*InfiniteSpeed/2)/InfiniteStrength), -1);
		}

		if(strumRot){
			modManager.setValue("localrotateZ", (Math.sin(e*-InfiniteSpeed)/4), -1);
			modManager.setValue("localrotateY", (Math.sin(e*InfiniteSpeed)/4), -1);

			//modManager.setValue("localrotateZ", (e * 1) * -1.5, -1);
			//modManager.setValue("localrotateY", (e * 1) * 1.5, -1);
		}
	}
}

function windowWaterfall(){
	WaterfallSpeed += 0.1;
	if (CurWindowY == MaxWinY){
		CurWindowY = -MaxWinY/2;
	}

	CurWindowY += WaterfallSpeed;
}

function windowSwipe(){

	if (CurWindowX == MaxWinX){
		CurWindowX = -MaxWinX/2;
	}

	CurWindowX += SwipeSpeed;
}


function WindowReset(durationR:Float,resetX:Bool,resetY:Bool,resetW:Bool,resetH:Bool,resetHUDx:Bool,resetHUDy:Bool, resetEase:FlxEase){
	if (resetX){
		FlxTween.num(CurWindowX, DefaultWinX, durationR, {ease: resetEase}, updateWinX);
	}

	if (resetY){
		FlxTween.num(CurWindowY, DefaultWinY, durationR, {ease: resetEase}, updateWinY);
	}

	if (resetW){
		FlxTween.num(CurWindowW, DefaultWinW, durationR, {ease: resetEase}, updateWidth);
	}

	if (resetH){
		FlxTween.num(CurWindowH, DefaultWinH, durationR, {ease: resetEase}, updateHeight);
	}

	if (resetHUDx){
		FlxTween.tween(camHUD, {x: 0}, durationR, {ease: resetEase});
	}

	if (resetHUDy){
		FlxTween.tween(camHUD, {y: 0}, durationR, {ease: resetEase});
	}
}



function WindowFullscreen(durationF:Float,resetX:Bool,resetY:Bool,resetW:Bool,resetH:Bool,resetHUDx:Bool,resetHUDy:Bool, resetEase:FlxEase){
	if (resetX){
		FlxTween.num(CurWindowX, 0, durationF, {ease: resetEase}, updateWinX);
	}

	if (resetY){
		FlxTween.num(CurWindowY, 0, durationF, {ease: resetEase}, updateWinY);
	}

	if (resetW){
		FlxTween.num(CurWindowW, MaxWinX, durationF, {ease: resetEase}, updateWidth);
	}

	if (resetH){
		FlxTween.num(CurWindowH, MaxWinY, durationF, {ease: resetEase}, updateHeight);
	}

	if (resetHUDx){
		FlxTween.tween(camHUD, {x: 0}, durationF, {ease: resetEase});
	}

	if (resetHUDy){
		FlxTween.tween(camHUD, {y: 0}, durationF, {ease: resetEase});
	}
}


function setWindowAlpha(durationA:Float, targetAlpha:Float){
	FlxTween.num(CurWindowAlpha, targetAlpha, durationA, {ease: FlxEase.linear}, updateWinAlpha);
}

//sum bullshit
function updateHeight(value:Int){
	CurWindowH = Std.int(Std.int(value));
}

function updateWidth(value:Int){
	CurWindowW = Std.int(Std.int(value));
}

function updateWinX(value:Int){
	CurWindowX = Std.int(Std.int(value));
}

function updateWinY(value:Int){
	CurWindowY = Std.int(Std.int(value));
}

function updateWinAlpha(value:Float){
	CurWindowAlpha = value;
}

function onUpdate(elapsed){
	if(enabled){
		FlxG.stage.window.height = CurWindowH;
		FlxG.stage.window.width = CurWindowW;
		WindowUtil.set_opacity(CurWindowAlpha);
		WindowUtil.setWindowPosition(CurWindowX, CurWindowY);
	}
}


function onDestroy(){

	enabled = false;
	FlxG.scaleMode = new FunkinRatioScaleMode();
	if (ClientPrefs.windowEffects){
		WindowUtil.resetWindow();
		WindowUtil.set_opacity(1);
	}
}

function onEndSong(){
	FlxG.scaleMode = new FunkinRatioScaleMode();
}