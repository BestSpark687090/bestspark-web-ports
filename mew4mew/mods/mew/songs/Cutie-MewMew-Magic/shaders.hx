import funkin.game.shaders.BloomShaderB;
import funkin.game.shaders.DropShadowShader;
import funkin.game.shaders.WiggleEffect;
import funkin.game.shaders.HSLColorSwap;
import openfl.filters.ShaderFilter;

public var characterCam:FlxCamera;
public var followRotation = true;

var checkShader = ClientPrefs.shaders;
var rim = new DropShadowShader();
var bloom = new BloomShaderB();
var chromShader = newShader('ChromaticAbberationShader');
var pink = newShader('blue');
var distortShader = newShader('warp');
var blurShader = newShader('radial');
var shadowBlur = newShader('blur');

var colourShader = new HSLColorSwap();
colourShader.saturation = 0;

var waveShader = new WiggleEffect();
waveShader.waveSpeed = 1;
waveShader.shader.effectType.value = [1];
waveShader.waveFrequency = 4;
waveShader.waveAmplitude = 0;

var blurBeat = false;


function onLoad(){
	characterCam = new FlxCamera(0, 0, 1280, 720, 1);
	FlxG.cameras.insert(characterCam, FlxG.cameras.list.indexOf(camGame) + 1, false);
	characterCam.bgColor = null;
	boyfriendGroup.camera = characterCam;
	dadGroup.camera = characterCam;
	followingCams.push(characterCam);

	

	if(checkShader){
		if(ClientPrefs.shaderIntensity == "Heavy"){
			characterCam.filters = [new ShaderFilter(bloom), new ShaderFilter(colourShader.shader)];
			characterCam.addShader(distortShader);
			characterCam.addShader(chromShader);
			characterCam.addShader(blurShader);

			camGame.filters = [new ShaderFilter(bloom), new ShaderFilter(colourShader.shader), new ShaderFilter(waveShader.shader)];
			camGame.addShader(distortShader);
			camGame.addShader(chromShader);
			camGame.addShader(blurShader);

			camHUD.addShader(pink);
			camHUD.addShader(chromShader);
			camHUD.addShader(distortShader);
			camHUD.addShader(blurShader);
		}

		if(ClientPrefs.shaderIntensity == "Light"){
			characterCam.filters = [new ShaderFilter(colourShader.shader)];
			characterCam.addShader(chromShader);

			camGame.filters = [new ShaderFilter(colourShader.shader)];
			camGame.addShader(chromShader);
		
			camHUD.addShader(pink);
			camHUD.addShader(chromShader);
		}
		

		blurShader.setFloat('blur', 0);
		distortShader.setFloat('distortion', 0);

		pink.setFloat('pix', 0.000001);
		pink.setFloat('hue', -0.15);
		pink.setFloat('hueBlend', 0);
		blurShader.setFloatArray("center", [0.5, 0]);
    }
}

function onUpdate(){
	if(followRotation){
		characterCam.angle = camGame.angle;
	}
}

//chromatic abberation tween
function chromaticTween(chromStrength, durationChrom){
	FlxTween.num(chromStrength, 0, durationChrom, {ease: FlxEase.circOut, onUpdate: (t)->{
		chromShader.setFloat('rOffset', t.value);	
	}});

	FlxTween.num(-chromStrength, 0, durationChrom, {ease: FlxEase.circOut, onUpdate: (t)->{
		chromShader.setFloat("gOffset", t.value);	
	}});

	FlxTween.num(chromStrength, 0, durationChrom, {ease: FlxEase.circOut, onUpdate: (t)->{
		chromShader.setFloat("bOffset", t.value);	
	}});
}

function blurTween(blurStrength, durationBlur){
	FlxTween.num(blurStrength, 0, durationBlur, {ease: FlxEase.quartOut, onUpdate: (t)->{
		blurShader.setFloat('blur', t.value);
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
		Maddie.color = 0xFFA4A4A4;
		rim.color = 0xFFFFDA78;
		rim.distance = 15;
		rim.attachedSprite = stage.members[0];
		rim.angle = 128;
		boyfriend.shader = rim;
		dad.shader = rim;
		Maddie.shader = rim;

		if(ClientPrefs.shaderIntensity == "Heavy"){
			bfShadow.shader = shadowBlur;
			dadShadow.shader = shadowBlur;
		}
		


		//cutie specific transitions:
		modManager.queueFuncOnce(128, ()->{	
			for (i in [boyfriend, dad, Maddie]){
				FlxTween.color(i, crotchet/1000, 0xFFCBCBCB, 0xFFFFFFFF, {ease: FlxEase.linear});
			};

			chromaticTween(0.01, crotchet/500);
			distortTween(0.5, crotchet/500);
			blurTween(0.01, crotchet/500);
		});

		modManager.queueFuncOnce(512, ()->{	
			blurBeat = true;
			
			FlxTween.num(0, 1, crotchet/1000, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});
		});

		modManager.queueFuncOnce(607, ()->{	
			blurBeat = false;
		});

		for(i in[612, 620, 628]){
			modManager.queueFuncOnce(i, ()->{
				blurTween(0.01, crotchet/1000);
				distortTween(1, crotchet/1000);
				chromaticTween(0.01, crotchet/1000);
			});
		}

		modManager.queueFuncOnce(639, ()->{	
			blurBeat = true;
		});

		modManager.queueFuncOnce(735, ()->{	
			blurBeat = false;
		});

		modManager.queueFuncOnce(864, ()->{	
			FlxTween.num(1, 0, crotchet/500, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});

			blurTween(0.01, crotchet/500);
			distortTween(1, crotchet/500);
			chromaticTween(0.01, crotchet/500);
		});

		modManager.queueFuncOnce(1312, ()->{	
			colourShader.saturation = -1;
		});

		modManager.queueFuncOnce(1616, ()->{
			if(ClientPrefs.flashing){
				colourShader.saturation = 0;
			}else{
				FlxTween.tween(colourShader, {saturation: 0}, crotchet/1000, {ease: FlxEase.quartOut});
			}
			
		});

		modManager.queueFuncOnce(1648, ()->{	
			blurBeat = true;
			
			FlxTween.num(0, 1, crotchet/1000, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});
		});

		modManager.queueFuncOnce(1747, ()->{	
			blurBeat = false;
		});

		for(i in[1748, 1756, 1764]){
			modManager.queueFuncOnce(i, ()->{
				blurTween(0.01, crotchet/1000);
				distortTween(1, crotchet/1000);
				chromaticTween(0.01, crotchet/1000);
			});
		}

		modManager.queueFuncOnce(1775, ()->{	
			blurBeat = true;
		});

		modManager.queueFuncOnce(1870, ()->{	
			blurBeat = false;
		});

		modManager.queueFuncOnce(2000, ()->{	
			blurBeat = false;
		});

		modManager.queueFuncOnce(2024, ()->{	
			FlxTween.num(1, 0, crotchet/500, {onUpdate: (t)->{
				pink.setFloat('hueBlend', t.value);
			}});

			blurTween(0.01, crotchet/500);
			distortTween(1, crotchet/500);
			chromaticTween(0.01, crotchet/500);
		});
	
	}
}




function onBeatHit(){
	if(checkShader){
		if(blurBeat){
			if (curBeat % 2 == 0){
				blurTween(0.0075, crotchet/500);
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