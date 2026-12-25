public var floor:FlxSprite;
public var chairLeft:FlxSprite;
public var chairRight:FlxSprite;
public var overlay:FlxSprite;


//p.s. i was not the one that decided to make the stage background lack any color
function onLoad()
{
	floor = new FlxSprite(-1000, -1250).loadGraphic(Paths.image("Cutie Mew/floor"));
	floor.antialiasing = true;
	floor.scale.set(0.5, 0.5);
	floor.zIndex = 0;
	floor.color = 0xD0FFF0F8;
	add(floor);

	if(!ClientPrefs.lowQuality){
		chairLeft = new FlxSprite(25, 370).loadGraphic(Paths.image("Cutie Mew/CheirL"));
		chairLeft.antialiasing = ClientPrefs.globalAntialiasing;
		chairLeft.scale.set(0.5, 0.5);
		chairLeft.zIndex = 5;
		add(chairLeft);

		chairRight = new FlxSprite(2175, 405).loadGraphic(Paths.image("Cutie Mew/cheirR"));
		chairRight.antialiasing = ClientPrefs.globalAntialiasing;
		chairRight.scale.set(0.5, 0.5);
		chairRight.zIndex = 6;
		add(chairRight);

		overlay = new FlxSprite(-1000, -1250).loadGraphic(Paths.image("Cutie Mew/Overlay"));
		overlay.antialiasing = ClientPrefs.globalAntialiasing;
		overlay.scale.set(0.5, 0.5);
		overlay.alpha = 0.45;
		overlay.zIndex = 10;
		add(overlay);
	}
}


function onCreatePost(){
	if(!ClientPrefs.lowQuality){
		if (PlayState.SONG.song.toLowerCase() == 'cutie-mewmew-magic'){
			overlay.camera = characterCam;
		}		
	}
}