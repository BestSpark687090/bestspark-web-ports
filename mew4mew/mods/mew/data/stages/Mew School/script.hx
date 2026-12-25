public var bg1:FlxSprite;

function onLoad()
{
	bg1 = new FlxSprite(0, 0).loadGraphic(Paths.image("Mew School/School"));
	bg1.antialiasing = ClientPrefs.globalAntialiasing;
	bg1.scale.set(2, 2);
	bg1.zIndex = 1;
	add(bg1);
}