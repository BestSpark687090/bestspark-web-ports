public var bg1:FlxSprite;
public var schoolDay:FlxSprite;

//such a stupid number for no reason
function onLoad()
{
	bg1 = new FlxSprite(-7, 0).loadGraphic(Paths.image("Mew School/School Night"));
	bg1.antialiasing = ClientPrefs.globalAntialiasing;
	bg1.zIndex = 1;
	bg1.visible = true;
	add(bg1);

	if(!ClientPrefs.lowQuality){
		schoolDay = new FlxSprite(750, 500).loadGraphic(Paths.image("Mew School/School"));
		schoolDay.antialiasing = ClientPrefs.globalAntialiasing;
		schoolDay.scale.set(2, 2);
		schoolDay.zIndex = 1;
		schoolDay.visible = false;
		add(schoolDay);
	}
}