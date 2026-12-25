import flixel.addons.display.FlxBackdrop;


//CAMERA EFFECT BOOL
var camDynamicZoom:Bool = false;
var bfAgain:Bool = true;

var cameraBounce:Bool = false;

public var characterCam = FlxCamera;

var black:FlxSprite;
var backBlack:FlxSprite;


//controls if character and shadow cam follow the rotation of camGame
var followRotation:Bool;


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
	black = new FlxSprite().makeGraphic(bg1.width, bg1.height, FlxColor.BLACK);
	black.camera = camHUD;
	//black.scrollFactor.set();
	black.zIndex = 1;
	//black.x = -300;
	//black.y = -300;
	add(black);
	black.alpha = 0;


	//sprite that darkens the background
	blackBack = new FlxSprite().makeGraphic(bg1.width, bg1.height, FlxColor.BLACK);
	blackBack.camera = camGame;
	//blackBack.scrollFactor.set();
	blackBack.zIndex = 2;
	add(blackBack);
	blackBack.alpha = 0;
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
	modManager.queueFuncOnce(2, ()->{
			FlxTween.tween(black, {alpha: 0}, 0.5, {ease: FlxEase.linear});
			
			FlxTween.tween(camGame, {zoom: 0.6}, crotchet/750, {ease: FlxEase.cubeInOut, onComplete: ()->{
				defaultCamZoom = camGame.zoom;
			}});

			blackBack.alpha = 0.5;
	});


	//start singing
	modManager.queueFuncOnce(16, ()->{		
		isCameraOnForcedPos = false;

		FlxTween.tween(camGame, {zoom: 0.65}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});



	//camera zoom before the song starts properly
	modManager.queueFuncOnce(136, ()->{		
		//isCameraOnForcedPos = true;

		//FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x)}, crotchet/1250, {ease: FlxEase.cubeIn});
		//FlxTween.tween(camFollow, {y: (bg1.getGraphicMidpoint().y)}, crotchet/1250, {ease: FlxEase.cubeIn});

		camZooming = false;
		FlxTween.tween(camGame, {zoom: 1.25}, crotchet/500, {ease: FlxEase.cubeIn, onComplete: ()->{
			//defaultCamZoom = camGame.zoom;
		}});	
	});



	//gotta make sure the black square doesn't just insta go away
	modManager.queueFuncOnce(144, ()->{
		if (ClientPrefs.flashing){
			blackBack.alpha = 0;
		}

		if (!ClientPrefs.flashing){
			FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
		}

		//isCameraOnForcedPos = false;

		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});







	modManager.queueFuncOnce(160, ()->{
		camZooming = true;

	});




	modManager.queueFuncOnce(256, ()->{
		isCameraOnForcedPos = true;
		FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x)}, crotchet/500, {ease: FlxEase.quartInOut});
		FlxTween.tween(camFollow, {y: (bg1.getGraphicMidpoint().y)}, crotchet/500, {ease: FlxEase.quartInOut});			
	});

	modManager.queueFuncOnce(272, ()->{	
		camZooming = false;	
		

		FlxTween.tween(blackBack, {alpha: 0.25}, crotchet/1000, {ease: FlxEase.quartInOut});		
	});



	modManager.queueFuncOnce(288, ()->{	
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		FlxTween.tween(blackBack, {alpha: 0.4}, crotchet/1000, {ease: FlxEase.quartOut});
	});


	modManager.queueFuncOnce(304, ()->{	
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/500, {ease: FlxEase.quartOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});

		FlxTween.tween(blackBack, {alpha: 0.25}, crotchet/1000, {ease: FlxEase.quartOut});
	});



	modManager.queueFuncOnce(384, ()->{
		camZooming = false;
		FlxTween.tween(camGame, {zoom: 1.5}, crotchet/250, {ease: FlxEase.circIn});

		FlxTween.tween(camGame, {angle: 360}, crotchet/125, {ease: FlxEase.circInOut});
		//FlxTween.tween(black, {alpha: 1}, crotchet/250, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(399, ()->{	
		cameraBounce = true;		
	});

	modManager.queueFuncOnce(400, ()->{	
		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/250, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
			//camDynamicZoom = true;
		}});

		FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.quartOut});

		followRotation = true;
	});	


	modManager.queueFuncOnce(591, ()->{	
		cameraBounce = false;		
	});	


	modManager.queueFuncOnce(592, ()->{	
		isCameraOnForcedPos = false;
		FlxTween.tween(camGame, {zoom: 0.45}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});	
	});

	modManager.queueFuncOnce(608, ()->{	
		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});	
	});



	modManager.queueFuncOnce(624, ()->{
		isCameraOnForcedPos = true;
		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/500, {ease: FlxEase.quartInOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
			//camDynamicZoom = true;
		}});

		FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x)}, crotchet/500, {ease: FlxEase.quartInOut});
		FlxTween.tween(camFollow, {y: (bg1.getGraphicMidpoint().y)}, crotchet/500, {ease: FlxEase.quartInOut});			
	});



	modManager.queueFuncOnce(656, ()->{
		isCameraOnForcedPos = true;
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);	
		camGame.zoom = 1;		
		defaultCamZoom = camGame.zoom;
		FlxTween.tween(blackBack, {alpha: 0.5}, crotchet/1000, {ease: FlxEase.quartOut});	
	});


	modManager.queueFuncOnce(660, ()->{
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);			
	});

	modManager.queueFuncOnce(666, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);			
	});

	modManager.queueFuncOnce(668, ()->{
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);			
	});


	modManager.queueFuncOnce(672, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, false);
		//isCameraOnForcedPos = false;
		//boyfriend.camDisplacement = 30;
		//dad.camDisplacement = 30;		
	});


	modManager.queueFuncOnce(676, ()->{
		FlxTween.tween(camGame, {zoom: 0.8}, crotchet/1500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});

	modManager.queueFuncOnce(680, ()->{
		FlxTween.tween(camGame, {zoom: 0.9}, crotchet/1500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});

	modManager.queueFuncOnce(684, ()->{
		FlxTween.tween(camGame, {zoom: 0.75}, crotchet/1500, {ease: FlxEase.circOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});


	modManager.queueFuncOnce(690, ()->{
		isCameraOnForcedPos = true;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);		
	});

	modManager.queueFuncOnce(692, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);		
	});


	modManager.queueFuncOnce(700, ()->{
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);		
	});

	modManager.queueFuncOnce(704, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);		
	});


	modManager.queueFuncOnce(708, ()->{
		FlxTween.tween(camGame, {zoom: 0.65}, crotchet/1500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});

	modManager.queueFuncOnce(712, ()->{
		FlxTween.tween(camGame, {zoom: 0.7}, crotchet/1500, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});

	modManager.queueFuncOnce(716, ()->{
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/1500, {ease: FlxEase.circOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});


	modManager.queueFuncOnce(724, ()->{
		isCameraOnForcedPos = true;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);		
	});

	modManager.queueFuncOnce(732, ()->{
		FlxTween.tween(camGame, {zoom: 0.65}, crotchet/1500, {ease: FlxEase.circOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});


	modManager.queueFuncOnce(738, ()->{
		snapCamToPos(getCharacterCameraPos(boyfriend).x, getCharacterCameraPos(boyfriend).y, true);		
	});

	modManager.queueFuncOnce(740, ()->{
		FlxTween.tween(camGame, {zoom: 0.55}, crotchet/1500, {ease: FlxEase.circOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});


	modManager.queueFuncOnce(746, ()->{
		FlxTween.tween(camGame, {zoom: 0.6}, crotchet/1250, {ease: FlxEase.quartInOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});		
	});


	modManager.queueFuncOnce(754, ()->{
		isCameraOnForcedPos = true;
		snapCamToPos(getCharacterCameraPos(dad).x, getCharacterCameraPos(dad).y, true);		
	});


	modManager.queueFuncOnce(774, ()->{
		FlxTween.tween(camFollow, {x: (bg1.getGraphicMidpoint().x)}, crotchet/500, {ease: FlxEase.quintInOut});
		FlxTween.tween(camFollow, {y: (bg1.getGraphicMidpoint().y)}, crotchet/500, {ease: FlxEase.quintInOut});

		FlxTween.tween(camGame, {zoom: 0.5}, crotchet/500, {ease: FlxEase.quintInOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
			//camDynamicZoom = true;
		}});
	});



	modManager.queueFuncOnce(784, ()->{
		camZooming = false;
		FlxTween.tween(camGame, {zoom: 0.7}, 13, {ease: FlxEase.linear, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
		FlxTween.tween(blackBack, {alpha: 0.25}, crotchet/1000, {ease: FlxEase.quartOut});
	});


	modManager.queueFuncOnce(896, ()->{
		FlxTween.tween(black, {alpha: 1}, crotchet/500, {ease: FlxEase.linear});
	});


	modManager.queueFuncOnce(904, ()->{
		//FlxTween.tween(camHUD, {alpha: 0}, crotchet/750, {ease: FlxEase.linear});
	});

	modManager.queueFuncOnce(920, ()->{
		//FlxTween.tween(camHUD, {alpha: 1}, crotchet/1250, {ease: FlxEase.linear});
	});



	modManager.queueFuncOnce(928, ()->{
		camZooming = true;
		cameraBounce = true;
		FlxTween.tween(black, {alpha: 0}, crotchet/1000, {ease: FlxEase.quartOut});
		FlxTween.tween(blackBack, {alpha: 0}, crotchet/1000, {ease: FlxEase.quartOut});

		FlxTween.tween(camGame, {zoom: 0.4}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{
			defaultCamZoom = camGame.zoom;
		}});
	});



	modManager.queueFuncOnce(1184, ()->{
		cameraBounce = false;
		FlxTween.tween(black, {alpha: 1}, crotchet/1500, {ease: FlxEase.quartOut});
	});
}




function onUpdate(){
	if (followRotation){
		characterCam.angle = camGame.angle;
	}
}