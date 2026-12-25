import funkin.game.shaders.BloomShaderB;
import funkin.game.shaders.DropShadowShader;
import openfl.filters.ShaderFilter;

var checkShader = ClientPrefs.shaders;

var bloom = new BloomShaderB();
bloom.Size = 2;

var rim = new DropShadowShader();
var chromShader = newShader('ChromaticAbberationShader');
var pink = newShader('blue');
var blurShader = newShader('radial');
var blurBgShader = newShader('radial');
var distortShader = newShader('warp');
var shadowBlur = newShader('blur');

var blurBeat = false;


function onLoad(){
	if(checkShader){
		if(ClientPrefs.shaderIntensity == "Heavy"){
			camGame.filters = [new ShaderFilter(bloom)];
			camGame.addShader(blurBgShader);
			camGame.addShader(distortShader);
			camHUD.addShader(blurShader);
			camHUD.addShader(distortShader);
			camHUD.addShader(pink);
			camHUD.addShader(chromShader);
		}

		if(ClientPrefs.shaderIntensity == "Light"){
			camHUD.addShader(pink);
			camHUD.addShader(chromShader);
		}
		
		pink.setFloat('pix', 0.000001);
		pink.setFloat('hue', -0.15);
		pink.setFloat('hueBlend', 0);
		blurShader.setFloat('blur', 0);

		distortShader.setFloat('distortion', 0);
		blurShader.setFloatArray("center", [0.5, 0]);
    }
}


//chromatic abberation tween
function chromaticTween(chromStrength, durationChrom){
	FlxTween.num(chromStrength, 0, durationChrom, {ease: FlxEase.backOut, onUpdate: (t)->{
		chromShader.setFloat('rOffset', t.value);
	}});

	FlxTween.num(-chromStrength, 0, durationChrom, {ease: FlxEase.backOut, onUpdate: (t)->{
		chromShader.setFloat("gOffset", t.value);	
	}});

	FlxTween.num(chromStrength, 0, durationChrom, {ease: FlxEase.backOut, onUpdate: (t)->{
		chromShader.setFloat("bOffset", t.value);	
	}});
}


function blurTween(blurStrength, durationBlur){
	FlxTween.num(blurStrength, 0, durationBlur, {ease: FlxEase.quartOut, onUpdate: (t)->{
		blurShader.setFloat('blur', t.value);
	}});
}

function blurBgTween(blurBgStrength, durationBlurBg){
	FlxTween.num(blurBgStrength, 0, durationBlurBg, {ease: FlxEase.quartOut, onUpdate: (t)->{
		blurBgShader.setFloat('blur', t.value);
	}});
}


function distortTween(distortStrength, durationDistort){
	FlxTween.num(distortStrength, 0, durationDistort, {ease: FlxEase.backOut, onUpdate: (t)->{
		distortShader.setFloat('distortion', t.value);
	}});
}




function onCreatePost(){
	if(checkShader){
		boyfriend.color = 0xFFA4A4A4;
		dad.color = 0xFFA4A4A4;
		rim.color = 0xFFFFDA78;
		rim.distance = 15;
		rim.attachedSprite = stage.members[0];
		//rim.uFrameBounds.value = [-1, -0.9, 4, 2];
		rim.angle = 128;

		boyfriend.shader = rim;
		dad.shader = rim;

		if(ClientPrefs.shaderIntensity == "Heavy"){
			bfShadow.shader = shadowBlur;
			dadShadow.shader = shadowBlur;
			characterCam.filters = [new ShaderFilter(bloom)];
		}

		//mew 4 mew specific transitions:
		modManager.queueFuncOnce(136, ()->{	

			FlxTween.num(0, 1, crotchet/500, {ease: FlxEase.cubeIn, onUpdate: (t)->{
				distortShader.setFloat('distortion', t.value);
			}});

			FlxTween.num(0, 0.005, crotchet/500, {ease: FlxEase.cubeIn, onUpdate: (t)->{
				chromShader.setFloat('rOffset', t.value);
			}});

			FlxTween.num(0, -0.005, crotchet/500, {ease: FlxEase.cubeIn, onUpdate: (t)->{
				chromShader.setFloat("gOffset", t.value);	
			}});

			FlxTween.num(0, 0.005, crotchet/500, {ease: FlxEase.cubeIn, onUpdate: (t)->{
				chromShader.setFloat("bOffset", t.value);	
			}});
		});

		modManager.queueFuncOnce(144, ()->{	

			distortTween(1, crotchet/1000);
			chromaticTween(0.005, crotchet/1000);

			for (i in [boyfriend, dad]){
				FlxTween.color(i, crotchet/1000, 0xFFA4A4A4, 0xFFFFFFFF, {ease: FlxEase.linear});
			};
		});



		modManager.queueFuncOnce(400, ()->{	
			blurTween(0.01, crotchet/1000);
			blurBgTween(0.025, crotchet/1000);
			distortTween(1, crotchet/1000);
			chromaticTween(0.005, crotchet/1000);
			
			FlxTween.num(0, 1, crotchet/1000, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});
			blurBeat = true;
		});


		modManager.queueFuncOnce(656, ()->{	
			FlxTween.num(1, 0, crotchet/1000, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});

			blurBeat = false;


			for (i in [boyfriend, dad]){
				FlxTween.color(i, crotchet/1000, 0xFFFFFFFF, 0xFFA4A4A4, {ease: FlxEase.linear});
			};
		});



		modManager.queueFuncOnce(928, ()->{	
			for (i in [boyfriend, dad]){
				FlxTween.color(i, crotchet/1000, 0xFFA4A4A4, 0xFFFFFFFF, {ease: FlxEase.linear});
			};
		});




		modManager.queueFuncOnce(928, ()->{	
			blurTween(0.01, crotchet/1000);
			blurBgTween(0.025, crotchet/1000);
			distortTween(1, crotchet/1000);
			chromaticTween(0.005, crotchet/1000);
			blurBeat = true;
			FlxTween.num(0, 1, crotchet/1000, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});	
		});


		modManager.queueFuncOnce(1185, ()->{	
			blurBeat = false;
		});
	}
}


function onBeatHit(){
	if(checkShader){
		if(blurBeat){
			if (curBeat % 2 == 0){
				blurTween(0.01, crotchet/500);
				blurBgTween(0.025, crotchet/500);
				distortTween(1, crotchet/1000);
				chromaticTween(0.005, crotchet/1000);
			}

			if (curBeat % 2 == 1){
				distortTween(1, crotchet/1000);
				chromaticTween(-0.005, crotchet/1000);
			}
		}
	}
}