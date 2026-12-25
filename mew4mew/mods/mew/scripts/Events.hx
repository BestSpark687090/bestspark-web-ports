//Util.hx handles the Camera Flash, Song Credit system
import funkin.utils.WindowUtil;
import funkin.utils.CameraUtil;
import funkin.utils.CoolUtil;
import haxe.Json;
import sys.io.File;
import sys.FileSystem;
import flixel.text.FlxText;

var CreditText:FlxText;
var WhiteFlash:BGSprite;

var flashTween:FlxTween;


function onLoad()
{

	//self explanatory
 	CreditText = new FlxText();
	CreditText.setFormat(Paths.font('Deltarune.ttf'), 49, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	CreditText.borderSize = 2.5;
	CreditText.text = "buhright";
    CreditText.camera = camOther;
	CreditText.screenCenter(FlxAxes.X);
	CreditText.screenCenter(FlxAxes.Y);
	CreditText.alpha = 0;
	add(CreditText);
	CreditText.zIndex = 2;
	CreditText.antialiasing= false;


	
	//sprite used for the "White Camera Flash" event
    WhiteFlash = new FlxSprite().makeGraphic(1280, 720, FlxColor.WHITE);
	WhiteFlash.camera = camHUD;
	WhiteFlash.scrollFactor.set();
	WhiteFlash.zIndex = 5;
	add(WhiteFlash);
	WhiteFlash.alpha = 0;
}

function onCreatePost()
{
	songCredit();
}


function onDestroy()
{
	WindowUtil.setTitle("Mew Mew Mod");
}


//thx d sides
function loadJson(name, song) {
	var rawJson = File.getContent(Paths.modFolders(StringTools.replace('songs/' + song + '/data/' + name + '.json', ' ', '-')));
	var data = Json.parse(rawJson);
	return data;
}



//gets the song credit metadata and sets it to Window Name and the Credit Text
function songCredit(){
	var json = loadJson('meta', PlayState.SONG.song.toLowerCase());
	var composer = json.composers;
	var nameSong = json.displayName;
	
	CreditText.text = nameSong + "\n------------------" + "\n" + composer;
	CreditText.screenCenter(FlxAxes.X);
	CreditText.screenCenter(FlxAxes.Y);	
}


//self explanatory
function onEvent(eventName, value1, value2)
	switch (eventName) {
		case 'Song Credit':
			switch (value1.toLowerCase()) {
				case 'on':
					FlxTween.tween(CreditText, {alpha: 1}, value2, {ease: FlxEase.linear});

				case 'off':
					FlxTween.tween(CreditText, {alpha: 0}, value2, {ease: FlxEase.linear});	
			}

		case 'White Camera Flash':
			if (ClientPrefs.flashing){
					WhiteFlash.alpha = value1;
					if(flashTween != null){
						flashTween.cancel();
					}
            		flashTween = FlxTween.tween(WhiteFlash, {alpha: 0}, value2, {ease: FlxEase.linear});
				}
				
				
		// case 'HUD Events':
		// 	switch (value1.toLowerCase()) {
		// 		case 'switch scroll':
		// 			for (i in [playHUD.healthBar, playHUD.iconP1, playHUD.iconP2])
		// 				FlxTween.tween(i, {y: ClientPrefs.downScroll ? -100 : 100}, value2, {ease: FlxEase.quartOut});


		// 		case 'off':
		// 			for (i in [playHUD.healthBar, playHUD.iconP1, playHUD.iconP2])
		// 				FlxTween.tween(i, {y: ClientPrefs.downScroll ? -200 : 650}, value2, {ease: FlxEase.quartIn});

		// 		case 'on':
		// 			for (i in [playHUD.healthBar, playHUD.iconP1, playHUD.iconP2])
		// 				FlxTween.tween(i, {y: ClientPrefs.downScroll ? -25 : 540}, value2, {ease: FlxEase.cubeOut});
		// 	}
}