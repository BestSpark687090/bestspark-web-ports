import funkin.objects.BGSprite;

var BarUp:BGSprite;
var BarDown:BGSprite;


var BarUpComePos = -640;
var BarDownComePos = 640;

function onLoad()
{
	BarUp = new FlxSprite().makeGraphic(1280, 720, FlxColor.BLACK);
	BarUp.camera = camHUD;
	BarUp.scrollFactor.set();
	BarUp.zIndex = 0;
	add(BarUp);
	BarUp.alpha = 1;
	

    BarDown = new FlxSprite().makeGraphic(1280, 720, FlxColor.BLACK);
	BarDown.camera = camHUD;
	BarDown.scrollFactor.set();
	BarDown.zIndex = 0;
	add(BarDown);
	BarDown.alpha = 1;

	BarUp.y = -720;
	BarDown.y = 720;

	BarUp.visible=false;
	BarDown.visible = false;
}



function onEvent(eventName, value1, value2)
	switch (eventName) {
		case 'Black Bars':
			switch (value1.toLowerCase()) {
				case 'on':
					BarUp.visible=true;
					BarDown.visible = true;


					FlxTween.tween(BarUp, {y: BarUpComePos}, value2, {ease: FlxEase.cubeOut});
        			FlxTween.tween(BarDown, {y: BarDownComePos}, value2, {ease: FlxEase.cubeOut});
					for (i in [playHUD.healthBar, playHUD.iconP1, playHUD.iconP2, playHUD.timeBar, playHUD.timeTxt, playHUD.scoreTxt])
						FlxTween.tween(i, {alpha: 0}, value2 / 2, {ease: FlxEase.linear});



				case 'off':
					FlxTween.tween(BarUp, {y: -720}, value2, {ease: FlxEase.cubeOut});
        			FlxTween.tween(BarDown, {y: 720}, value2, {ease: FlxEase.cubeOut});
					for (i in [playHUD.healthBar, playHUD.iconP1, playHUD.iconP2, playHUD.timeBar, playHUD.timeTxt, playHUD.scoreTxt])
						FlxTween.tween(i, {alpha: 1}, value2 / 2, {ease: FlxEase.linear, onComplete: ()->{
							BarUp.visible=false;
							BarDown.visible = false;
						}});	        
	}
}