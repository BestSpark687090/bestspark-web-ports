import funkin.game.shaders.BloomShaderB;
import funkin.game.shaders.DropShadowShader;
import openfl.filters.ShaderFilter;

var checkShader = ClientPrefs.shaders;

public var bloom = new BloomShaderB();

var rim = new DropShadowShader();
var chromShader = newShader('ChromaticAbberationShader');
var blurShader = newShader('radial');
var distortShader = newShader('warp');
var shadowBlur = newShader('blur');
var vhsShader = newShader('glitching2');
var glitchShader = newShader('glitching');


var blurBeat = false;
var chromaticBeat = false;
var vhsBeat = false;
var distortBeat = false;

//this changes the ease for all the tweens that are affected by the bools
var beatEase = FlxEase.bounceOut;

//blur shader lowkey is very annoying to play with when used excessively so we have this to prevent that
var blurStrength = 0.005;

//self explanatory
var glitchSpeed = 4;



var characterDark = ClientPrefs.shaders ? 0xFF929AAD : 0xFF7B99C6;
var characterLight = ClientPrefs.shaders ? 0xFFCEDBE6 : 0xFFCAE0FF;

var varietyThing = 1;


function onLoad(){
	if(checkShader){
		if(ClientPrefs.shaderIntensity == "Heavy"){
			camGame.filters = [new ShaderFilter(bloom)];
			camGame.addShader(blurShader);
			camGame.addShader(distortShader);
			camGame.addShader(chromShader);
			camGame.addShader(vhsShader);
			camGame.addShader(glitchShader);

			camHUD.addShader(blurShader);
			camHUD.addShader(distortShader);
			camHUD.addShader(chromShader);
			camHUD.addShader(vhsShader);
			camHUD.addShader(glitchShader);
		}

		if(ClientPrefs.shaderIntensity == "Light"){
			camGame.addShader(chromShader);
			camHUD.addShader(chromShader);
		}

		blurShader.setFloat('blur', 0);
		distortShader.setFloat('distortion', 0);	
		
		vhsShader.setFloat("glitchAmount", 0);
		glitchShader.setFloat("AMT", 0);
		glitchShader.setFloat("SPEED", 0.05);
		blurShader.setFloatArray("center", [0.5, 3]);
    }
}

function vhsTween(start, end, duration, ease:FlxEase){
	FlxTween.num(start, end, duration, {ease: ease, onUpdate: (t)->{
		vhsShader.setFloat("glitchAmount", t.value);
	}});
}


function chromaticTween(start, end, duration, ease:FlxEase){
	FlxTween.num(start, end, duration, {ease: ease, onUpdate: (t)->{
		chromShader.setFloat('rOffset', t.value);
	}});

	FlxTween.num(-start, end, duration, {ease: ease, onUpdate: (t)->{
		chromShader.setFloat("gOffset", t.value);	
	}});

	FlxTween.num(start, end, duration, {ease: ease, onUpdate: (t)->{
		chromShader.setFloat("bOffset", t.value);	
	}});
}


function blurTween(start, end, duration, ease:FlxEase){
	FlxTween.num(start, end, duration, {ease: ease, onUpdate: (t)->{
		blurShader.setFloat('blur', t.value);
	}});
}

function distortTween(start, end, duration, ease:FlxEase){
	FlxTween.num(start, end, duration, {ease: ease, onUpdate: (t)->{
		distortShader.setFloat('distortion', t.value);
	}});
}

function onCreatePost(){
	boyfriend.color = characterDark;
	dad.color = characterDark;

	modManager.queueFuncOnce(320, ()->{	
		for (i in [boyfriend, dad]){
			FlxTween.color(i, crotchet/1000, i.color, characterLight, {ease: FlxEase.linear});
		};
	});

	if(!ClientPrefs.lowQuality){
		modManager.queueFuncOnce(960, ()->{	
			for (i in [boyfriend, dad]){
				FlxTween.color(i, crotchet/1000, i.color, characterLight, {ease: FlxEase.linear});
			};
		});
	}

	


	if(checkShader){
		rim.color = 0xFF418DFF;
		rim.distance = 15;
		rim.attachedSprite = stage.members[0];
		rim.angle = 128;

		boyfriend.shader = rim;
		dad.shader = rim;

		if(ClientPrefs.shaderIntensity == "Heavy"){
			bfShadow.shader = shadowBlur;
			dadShadow.shader = shadowBlur;
			characterCam.filters = [new ShaderFilter(bloom)];
			characterCam.addShader(distortShader);
			characterCam.addShader(vhsShader);
			characterCam.addShader(blurShader);
			characterCam.addShader(glitchShader);
		}
		characterCam.addShader(nightLight);
		characterCam.addShader(chromShader);

		modManager.queueFuncOnce(32, ()->{	
			//chromaticTween(0.005, crotchet/125);
			//vhsTween(1, crotchet/1000);		
			distortTween(1, 0, crotchet/1000, FlxEase.cubeOut);
			blurTween(0.01, 0, crotchet/1000, FlxEase.cubeOut);
			vhsTween(0, 0.5, crotchet/1000, FlxEase.cubeOut);
		});

		for(i in[160, 176, 192, 208]){
			modManager.queueFuncOnce(i, ()->{
				varietyThing *= -1;
				chromaticTween(0.005 * varietyThing, 0, crotchet/250, FlxEase.cubeOut);		
				distortTween(1, 0, crotchet/250, FlxEase.cubeOut);
				blurTween(0.01, 0, crotchet/1000, FlxEase.cubeOut);
			});
		}

		for(i in[224, 232, 240, 248]){
			modManager.queueFuncOnce(i, ()->{	
				varietyThing *= -1;
				chromaticTween(0.005 * varietyThing, 0, crotchet/500, FlxEase.cubeOut);		
				distortTween(1, 0, crotchet/500, FlxEase.cubeOut);
				blurTween(0.01, 0, crotchet/1000, FlxEase.cubeOut);
			});
		}

		for(i in[256, 260, 264, 268]){
			modManager.queueFuncOnce(i, ()->{
				varietyThing *= -1;
				chromaticTween(0.005 * varietyThing, 0, crotchet/1000, FlxEase.backOut);		
				distortTween(1, 0, crotchet/1000, FlxEase.backOut);
				blurTween(0.01, 0, crotchet/1000, FlxEase.backOut);
			});
		}

		modManager.queueFuncOnce(447, ()->{	
			chromaticBeat = true;
			vhsBeat = true;
			distortBeat = true;
		});

		modManager.queueFuncOnce(574, ()->{	
			chromaticBeat = false;
			vhsBeat = false;
			distortBeat = false;
		});

		modManager.queueFuncOnce(576, ()->{			
			distortTween(1, 0, crotchet/1000, FlxEase.cubeOut);
			blurTween(0.01, 0, crotchet/1000, FlxEase.cubeOut);
			vhsTween(0, 0.5, crotchet/1000, FlxEase.cubeOut);

			boyfriend.color = 0xFFFFFFFF;
			dad.color = 0xFFFFFFFF;
			rim.color = 0xFFFFDA78;
			//rim.color = 0xFF418DFF;
		});

		modManager.queueFuncOnce(959, ()->{	
			chromaticBeat = true;
			vhsBeat = true;
			distortBeat = true;
			blurBeat = true;
			rim.color = 0xFF418DFF;	
		});

		modManager.queueFuncOnce(1071, ()->{	
			chromaticBeat = false;
			vhsBeat = false;
			distortBeat = false;
			blurBeat = false;	
		});

		modManager.queueFuncOnce(1087, ()->{	
			chromaticBeat = true;
			vhsBeat = true;
			distortBeat = true;
			blurBeat = true;
		});

		modManager.queueFuncOnce(1200, ()->{	
			chromaticBeat = false;
			vhsBeat = false;
			distortBeat = false;
			blurBeat = false;	
		});

		modManager.queueFuncOnce(1215, ()->{	
			chromaticBeat = true;
			vhsBeat = true;
			distortBeat = true;
			blurBeat = true;
			//glitchBeat = true;
		});

		modManager.queueFuncOnce(1216, ()->{	
			glitchShader.setFloat("AMT", 0.05);	
		});

		modManager.queueFuncOnce(1344, ()->{	
			glitchShader.setFloat("AMT", 0);	
		});

		modManager.queueFuncOnce(1345, ()->{	
			chromaticBeat = false;
			vhsBeat = false;
			distortBeat = false;
			blurBeat = false;	
		});
	}
}

function onBeatHit(){
	if(checkShader){
		if(blurBeat){
			if (curBeat % 2 == 0){
				blurTween(blurStrength, 0, crotchet/500, beatEase);	
			}
		}

		if(distortBeat){
			if(curBeat % 2 == 0){
				distortTween(1, 0, crotchet/1000, beatEase);
			}

			if(curBeat % 2 == 1){
				distortTween(1, 0, crotchet/1000, beatEase);
			}
		}

		if(vhsBeat){
			if (curBeat % 2 == 1){
				vhsTween(1, 0, crotchet/500, beatEase);
			}
		}

		if(chromaticBeat){
			if (curBeat % 2 == 0){
				chromaticTween(0.005, 0,crotchet/1000, beatEase);
			}

			if (curBeat % 2 == 1){
				chromaticTween(-0.005, 0, crotchet/1000, beatEase);
			}
		}
	}
}


var totalTimer:Float = FlxG.random.float(100, 1000);
function onUpdate(elapsed:Float)
{
	vhsShader.setFloat("time", (totalTimer += elapsed * 4)/2);
	glitchShader.setFloat("iTime", (totalTimer += elapsed * glitchSpeed)/2);
}