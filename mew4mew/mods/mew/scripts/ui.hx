import haxe.Json;
import sys.io.File;
import sys.FileSystem;
import funkin.api.DiscordClient;
import flixel.text.FlxText;

public var chantOne:FlxText;
public var chantTwo:FlxText;

var mewBorder:FlxSprite;
//strength for the icon angle bop onBeatHit
var bopStrength = 10;
var doBorder = false;

function onCreatePost(){
	//no need for these
	playHUD.remove(playHUD.timeBar);
	playHUD.remove(playHUD.timeTxt);
	playHUD.remove(playHUD.ratingGraphic);
	playHUD.remove(playHUD.ratingNumGroup);

	//replace normal healthBar bg with Mew Mew's
	playHUD.healthBar.bg.loadGraphic(Paths.image('ui/healthBar')); 
	playHUD.healthBar.y -= ClientPrefs.downScroll ? -25 : 100;
	
	//healthbar scaling
	playHUD.healthBar.scale.set(0.1225, 0.4);
	playHUD.healthBar.bg.scale.set(0.85, 0.85);

	//healthbar positioning (pain & misery)
	healthBar.barCenter -= 20;
	playHUD.healthBar.setBGOffset(0, 0);
	playHUD.healthBar.screenCenter(FlxAxes.X);

	//stop health icons from moving & bouncing
	playHUD.updateIconPos = false;
	playHUD.updateIconScale = false;

	//scale icons smaller & align icons to the bar
	playHUD.iconP1.scale.set(0.45, 0.45);
	playHUD.iconP2.scale.set(0.45, 0.45);

	if(ClientPrefs.downScroll){
		playHUD.iconP1.setPosition(playHUD.healthBar.bg.x + 825, playHUD.iconP1.y + 82);
		playHUD.iconP2.setPosition(playHUD.healthBar.bg.x + 440, playHUD.iconP2.y + 82);
	}

	if(!ClientPrefs.downScroll){
		playHUD.iconP1.setPosition(playHUD.healthBar.bg.x + 825, playHUD.iconP1.y - 43);
		playHUD.iconP2.setPosition(playHUD.healthBar.bg.x + 440, playHUD.iconP2.y - 43);
	}
	
	//healthbar layering
	playHUD.healthBar.zIndex = 0;
	playHUD.iconP1.zIndex = 1;
	playHUD.iconP2.zIndex = 1;
	refreshZ(playHUD);

	//border
	if(checkBorder("border")){
		mewBorder = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/border/" + checkBorder("image")));
		mewBorder.antialiasing = true;
		mewBorder.zIndex = 0;
		mewBorder.camera = camOther;
		add(mewBorder);
	}

	makeChants();

	//score text bullshit cuz Deltarune font is being annoying
	scoreTxt.y -= 40;
	scoreTxt.size= 24;
	scoreTxt.antialiasing = false;
	scoreTxt.borderSize = 2.2;
	scoreTxt.letterSpacing = 2;
	scoreTxt.borderStyle = FlxTextBorderStyle.OUTLINE;

	//setting arrow pos
	//lowkey this border setup makes it a bit limiting for modcharts to do their thing but it's whatev
	//also SIX SEVENNNNNNNNN
	modManager.setValue("transformZ", -0.35, -1);
	modManager.setValue("transformY", ClientPrefs.downScroll ? 67 : -67, -1);

	automatedDiscord = false;
	defaultDiscord();

	PlayState.chartingMode = false;
}

function onSongStart(){
	defaultDiscord();
}

//manual icon bounce cuz of scale bullshit
function onBeatHit(){
	FlxTween.num(0.45 + 0.025, 0.45, crotchet/2000, {ease: FlxEase.backOut, onUpdate: (t)->{
			playHUD.iconP1.scale.set(t.value, t.value);
	}});

	FlxTween.num(0.45 + 0.025, 0.45, crotchet/2000, {ease: FlxEase.backOut, onUpdate: (t)->{
			playHUD.iconP2.scale.set(t.value, t.value);	
	}});

	if (curBeat % 2 == 0){
		for (i in [playHUD.iconP1, playHUD.iconP2]){
			i.angle = bopStrength;
			FlxTween.tween(i, {angle: 0}, crotchet/1500, {ease: FlxEase.cubeOut});
		}
	}
	
	if (curBeat % 2 == 1){
		for (i in [playHUD.iconP1, playHUD.iconP2]){
			i.angle = -bopStrength;
			FlxTween.tween(i, {angle: 0}, crotchet/1500, {ease: FlxEase.cubeOut});
		}
	}
}

//function that allows you to read a json file, this function is in most NMV mods
function loadJson(name, song) {
	var rawJson = File.getContent(Paths.modFolders(StringTools.replace('songs/' + song + '/data/' + name + '.json', ' ', '-')));
	var data = Json.parse(rawJson);
	return data;
}

//reads the current song's meta.json and returns the border name
function checkBorder(object){
	var json = loadJson('meta', PlayState.SONG.song.toLowerCase());
	var imageName = json.border;
	var borderCheck = json.hasBorder;
	if (object == "image"){
		return(imageName);
	}

	if (object == "border"){
		return(borderCheck);
	}
}

//in charge of opening the custom pause menu
function onPause() {
	FlxG.sound.play(Paths.sound('menu/scroll'));
	FlxG.camera.followLerp = 0;
	persistentUpdate = false;
	persistentDraw = true;
	paused = true;

	openSubState(new HScriptSubstate("PauseSubstate"));
	return ScriptConstants.STOP_FUNC;
}

function onCloseSubState(){
	defaultDiscord();
}




function defaultDiscord(){
	var json = loadJson('meta', PlayState.SONG.song.toLowerCase());
	var composer = json.composers;
	var trackName = json.displayName;
	var icon = json.discordIcon;
	var bg = json.discordBG;

	WindowUtil.setTitle("Mew4Mew: " + trackName + " - " + composer);
	DiscordClient.changePresence(trackName, composer, icon, true, songLength, bg);
}

function onDestroy()
{
	WindowUtil.setTitle("Mew4Mew");
}









//kill yourself
function makeChants(){
	chantOne = new FlxText(35, 0);
	chantOne.setFormat(Paths.font('Deltarune.ttf'), 65, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	chantOne.borderSize = 4.5;
	chantOne.screenCenter(FlxAxes.Y);
	chantOne.text = "";
	chantOne.zIndex = 5;	
	chantOne.antialiasing= false;


	chantTwo = new FlxText(1130, 0);
	chantTwo.setFormat(Paths.font('Deltarune.ttf'), 65, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	chantTwo.borderSize = 4.5;
	chantTwo.text = "";
	chantTwo.zIndex = 5;
    chantTwo.camera = camOther;
	chantTwo.screenCenter(FlxAxes.Y);
	chantTwo.y = chantOne.y;
	chantTwo.antialiasing= false;

	add(chantOne);
	add(chantTwo);

	chantOne.camera = camOther;
	chantTwo.camera = camOther;
}