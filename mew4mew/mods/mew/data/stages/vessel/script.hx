import funkin.game.shaders.WiggleEffect;
import openfl.filters.ShaderFilter;

public var bg1:FlxSprite;
public var bgTrip:FlxSprite;

var checkShader = ClientPrefs.shaders;
var heatShader = newShader("waving");
var heatShaderReverse = newShader("waving");

public var hoverTime = false;

var e = 0;

function onLoad()
{
	bg1 = new FlxSprite(0, 0).loadGraphic(Paths.image("Vessel/light"));
	bg1.antialiasing = false;
	bg1.scale.set(8, 8);
	bg1.zIndex = 0;
	bg1.alpha = 0.5;
	bg1.updateHitbox();
	add(bg1);

	dadGroup.zIndex = 5;

	if(checkShader){
		heatShader.setFloat("strength", -2.5);   
		heatShader.setFloat("speed", 0.25);

		heatShaderReverse.setFloat("strength", 2.5);   
		heatShaderReverse.setFloat("speed", 0.25);

		if(ClientPrefs.shaderIntensity == "Heavy"){
			bg1.shader = heatShader;
		}

		//there is no reason to make another image for low qual with no shaders
		if(!ClientPrefs.lowQuality){
			bgTrip = new FlxSprite(0, 300).loadGraphic(Paths.image("Vessel/light"));
			bgTrip.antialiasing = false;
			bgTrip.scale.set(8, 8);
			bgTrip.zIndex = 1;
			bgTrip.alpha = 0.25;
			bgTrip.updateHitbox();
			add(bgTrip);
			if(ClientPrefs.shaderIntensity == "Heavy"){
				bgTrip.shader = heatShader;
			}
		}
    }
}

function onCreatePost(){
	snapCamToPos(bg1.getGraphicMidpoint().x , bg1.getGraphicMidpoint().y, true);
	boyfriend.alpha = 0;
	playHUD.remove(healthBar);
	playHUD.remove(iconP1);
	playHUD.remove(iconP2);

	//modManager.setValue("transformZ", 0, -1);
	//modManager.setValue("transformY", 0, -1);
}

var totalTimer:Float = FlxG.random.float(100, 1000);

function onUpdate(elapsed:Float)
{
	e += FlxG.elapsed;

	heatShader.setFloat("time", (totalTimer += elapsed));
	heatShaderReverse.setFloat("time", (totalTimer += elapsed));

	if(hoverTime){
		dad.x = (Math.sin(e*-1)/0.075) + 1200;
		dad.y = (Math.sin(e)/0.075) + 650;
	}
	
}


