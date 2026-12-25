import funkin.utils.CameraUtil;
import flixel.text.FlxText;
import flixel.sound.FlxSound;
import funkin.states.MainMenuState;
import funkin.states.CreditsState;
import funkin.scripting.ScriptedState;
import funkin.input.Controls;
import funkin.scripting.PluginsManager;
import flixel.addons.transition.FlxTransitionableState;
import funkin.api.DiscordClient;
import funkin.utils.CoolUtil;

//thank you d-sides for teaching me what typedef's are and how to use them shoutout @DuskieWhy
typedef CreditData = {
	image:String, 
	name:String, 
	title:String,
	description:String,
	link:String,
	iconScale:Float,
	iconX:Int,
	iconY:Int
}

//menu shit
var allowInput = false;
var curSelected = 0;

//texts
var nameText:FlxText;
var roleText:FlxText;
var descriptionText:FlxText;

//base ui images
var border:FlxSprite;
var borderShadow:FlxSprite;
var songBG:FlxSprite;
var checker:FlxBackdrop;
var arrowLeft:FlxSprite;
var arrowRight:FlxSprite;

var creditIcon:FlxSprite;

//tweens
var iconTween:FlxTween;
var arrowTweenLeft:FlxTween;
var arrowTweenRight:FlxTween;
var checkerLoop:Bool;

var e = 0;
var menuCam:FlxCamera;


defaultIconX = 485;
defaultIconY = 170;
var creditDetails:Array<CredData> = [
	{
		icon: "pinktes",
		name: "Skiter",
		title: "Director, Charter",
		description: "Director & Owner of Mew4Mew. Charted every song and\ndid some heavy concepting for Mew4Mew's song transitions & stages.",
		link: 'https://twitter.com/skitnyama',
		iconScale: 1,
		iconX: defaultIconX,
		iconY: defaultIconY,
	},

	{
		icon: "iHasa",
		name: "iHasa",
		title: "Artist & Animator",
		description: "In charge of Mew4Mew character sprites and the Mew Mew\nrender in the Main Menu and poster in the Title Screen.",
		link: 'https://twitter.com/iHasan_0',
		iconScale: 1,
		iconScale: 0.3,
		iconX: 130,
		iconY: -212,
	},

	{
		icon: "blochy",
		name: "Blochy",
		title: "Artist",
		description: 'Made the School Room background.\n"Shoutout to Brian"',
		link: 'https://twitter.com/BlochyX',
		iconScale: 0.3,
		iconX: 335,
		iconY: -60
	},

	{
		icon: "nesso",
		name: "Nesso",
		title: "Artist",
		description: "Made all of the character sprites seen in Cutie Mew Mew Magic.",
		link: 'https://twitter.com/Nesso876',
		iconScale: 0.45,
		iconX: defaultIconX - 45,
		iconY: defaultIconY - 120
	},


	{
		icon: "netuki",
		name: "Netuki",
		title: "Artist & Animator",
		description: "Made the character sprites and animations for The Vessel as well as the\nTitle Screen background, also made the GameBanana thumbnail for the mod." + "\n" + '"Yo- I love her"',
		link: 'https://twitter.com/netuki1033',
		iconScale: 0.22,
		iconX: 268,
		iconY: -125,
	},

	{
		icon: "kay",
		name: "KayyCreation",
		title: "Background Artist",
		description: "Made the background seen in Mew4Mew and its meaner mix" + "\n" + '"Use this picture of me thanks"',
		link: 'https://twitter.com/kayycreation',
		iconScale: 0.25,
		iconX: 285,
		iconY: -110,
	},

	{
		icon: "perod",
		name: "Perod_Liz",
		title: "Artist",
		description: "Made the health icons for Mew Mew and Maddie" + "\n" + "They'll probably say they love Mew Mew and Maddie..",
		link: 'https://twitter.com/JackGD9',
		iconScale: 0.425,
		iconX: defaultIconX - 45,
		iconY: defaultIconY - 120
	},

	{
		icon: "jasmine",
		name: "JASMiNE525ml",
		title: "Artist",
		description: "Made the logo for the Mew4Mew mod seen in the Main Menu.",
		link: 'https://twitter.com/jasmine_525ml',
		iconScale: 0.425,
		iconX: defaultIconX - 45,
		iconY: defaultIconY - 120
	},

	{
		icon: "yornder",
		name: "Yornder303",
		title: "Artist",
		description: "Made the alternative thumbnail for Mew4Mew's GameBanana's page",
		link: 'https://twitter.com/Yndr303',
		iconScale: 0.16,
		iconX: 100,
		iconY: -300,
	},

	{
		icon: "games",
		name: "KingRGames",
		title: "Animator",
		description: 'Animated the Kris & Maddie sprites seen in Cutie Mew Mew Magic.\n"I animate"',
		link: 'https://twitter.com/KingRGames2',
		iconScale: 1,
		iconX: defaultIconX + 77,
		iconY: defaultIconY,
	},

	{		
		icon: "adner",
		name: "Adnerryee",
		title: "Main Composer",
		description: "Created a big majority of the OST heard in Mew4Mew\nas well as the vocals for the Meaner Mix.",
		link: 'https://twitter.com/adner689',
		iconScale: 0.55,
		iconX: defaultIconX - 1,
		iconY: defaultIconY - 75
	},

	{
		icon: "neto",
		name: "NetoNero",
		title: "Composer",
		description: "Remixed Cutie Mew Mew Magic for the mod,\nAlso can do a Flowery voice for some odd reason.",
		link: 'https://twitter.com/netonero_',
		iconScale: 0.45,
		iconX: defaultIconX - 45,
		iconY: defaultIconY - 125
	},

	{
		icon: "riru",
		name: "Riru_Chan",
		title: "Composer",
		description: "Made the vocals for Cutie Mew Mew Magic additionally helped\non the vocals for Mew4Mew's legacy version" + "\n" + '"fnf govno"',
		link: 'https://twitter.com/tze4aWeK',
		iconScale: 0.7,
		iconX: defaultIconX + 25,
		iconY: defaultIconY - 45
	},

	{
		icon: "luna",
		name: "LunarzNova",
		title: "Composer",
		description: "Made the meaner mix for Mew4Mew." + "\n" + '"A MewMew a day keeps the sadness away"',
		link: 'https://twitter.com/LunarzNova',
		iconScale: 0.22,
		iconX: 245,
		iconY: -145,
	},
	

	{
		icon: "raylo",
		name: "RayloOGG",
		title: "Composer",
		description: 'Made the Main Menu music.\n"I love Green Deltarune so much she is my goat forever"',
		link: 'https://www.youtube.com/@rayloogg', //im sick of this guy changing his twitter url every 2 hours
		iconScale: 1.67,
		iconX: 475,
		iconY: 185
	},

	{
		icon: "tako",
		name: "Takorito",
		title: "Composer",
		description: "Made the chromatic for 'Maddie', partially responsible\nfor Mew4Mew's shadows system ignoring Low Quality mode." + "\n" + '"waheow"',
		link: 'https://youtube.com/@Takorito',
		iconScale: 0.5,
		iconX: 440,
		iconY: 50	
	},

	{
		icon: "vix",
		name: "Vixen",
		title: "Voice Actor",
		description: "Voice actor of Pink in Cutie Mew Mew Magic" + "\n" + '"hiiiiiiya!! ^0^"',
		link: 'https://twitter.com/vixendoessstuff',
		iconScale: 0.22,
		iconX: 265,
		iconY: -130,
	},

	{
		icon: "vocalise",
		name: "icannotvocalise",
		title: "Voice Actor",
		description: "Voice actor of Maddie in Cutie Mew Mew Magic" + "\n" + '"I know nothing about this"',
		link: 'https://tiktok.com/@icannotvocalise_27',
		iconScale: 0.15,
		iconX: 100,
		iconY: -290,
	},

	{
		icon: "junior",
		name: "JuniorSaurio",
		title: "Sound Engineer",
		description: "Made Mew Mew's main menu dialogue.",
		link: 'https://twitter.com/_JuniorSaurio',
		iconScale: 0.45,
		iconX: defaultIconX - 45,
		iconY: defaultIconY - 120,
	},

	{
		icon: "mario",
		name: "Mario M Opt",
		title: "Coder",
		description: 'Coded everything besides the basics of the stage for Mew4Mew.\n"Mew4Mew is the first mod I ever publicly worked on and I am forever\ngrateful for this opportunity and hope I was able to do right by the rest\nof the mod team and hopefully get invited for future projects & such"',
		link: 'https://www.youtube.com/@Mario_M8',
		iconScale: 0.12,
		iconX: 100,
		iconY: -285,
	},

	{
		icon: "techno",
		name: "TechnoMig",
		title: "Coder",
		description: "Ported the entirety of Mew4Mew to Linux",
		link: 'https://twitter.com/TechnoMig',
		iconScale: 0.15,
		iconX: 100,
		iconY: -290,
	},
{
		icon: "macie",
		name: "Macie",
		title: "Creator of Macie",
		description: "Thank you Macie for letting us use her Vessel OC for this mod!\nShe is really cute...",
		link: 'https://twitter.com/MacieMacchi',
		iconScale: 0.45,
		iconX: defaultIconX - 45,
		iconY: defaultIconY - 125
	},

	{
		icon: "face",
		name: "Additional Help",
		title: "Indirect Contribution",
		description: "Thank you Friday Night Dustin' for the shaders and D-Sides Redux for\nteaching me how to code in haxe and how to make menus. #finishtheNMVwiki",
		link: 'https://gamebanana.com/mods/652786',
		iconScale: 1,
		iconX: defaultIconX,
		iconY: defaultIconY,
	},

	{
		icon: "David",
		name: "Special Thanks",
		title: "Miscellaneous",
		description: 'Thank you zmag, SPG64, Olpy & FartSmella for playtesting,\nhelping and overall feedback for Mew4Mew.',
		link: 'https://twitter.com/SPG642',
		iconScale: 1,
		iconX: defaultIconX - 5,
		iconY: defaultIconY
	},
];


function onLoad() {
	checkerLoop = true;
	automatedDiscord = false;
	DiscordClient.changePresence("Checking the Date attendees");

	menuCam = new FlxCamera();
	menuCam.bgColor = FlxColor.WHITE;
	FlxG.cameras.add(menuCam, false);

	persistentDraw = true;
	persistentUpdate = true;

//--------base menu images--------//
	checker = new FlxBackdrop(Paths.image("ui/menus/universal/gridPink"), FlxAxes.XY, 0, 0);
	checker.camera = menuCam;
	checker.scale.set(3, 3);
	checker.antialiasing = false;
	//checker.color = FlxColor.PINK;
	checker.alpha = 0.75;
	checker.angle = 0;
	checker.zIndex = 0;
	add(checker);

	borderShadow = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/universal/borderBlack"));
	borderShadow.antialiasing = false;
    borderShadow.camera = menuCam;
	borderShadow.scale.set(3, 3);
	borderShadow.x = 487;
	borderShadow.screenCenter(FlxAxes.Y);
	//borderShadow.y = 252;
	borderShadow.zIndex = 0;
	borderShadow.color = FlxColor.BLACK;
	borderShadow.alpha = 0.5;
	add(borderShadow);

	songBG = new FlxSprite(550, 200).loadGraphic(Paths.image("ui/menus/freeplay/songBg/House"));
	songBG.antialiasing = false;
	songBG.scale.set(3, 3);
	songBG.zIndex = 1;
	songBG.alpha = 1;
	songBG.camera = menuCam;
	add(songBG);

	border = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/menus/universal/borderBlack"));
	border.antialiasing = false;
    border.camera = menuCam;
	border.scale.set(3, 3);
    border.screenCenter(FlxAxes.X);
	border.screenCenter(FlxAxes.Y);
	border.zIndex = 2;
	add(border);

//--------credits specific stuff--------//
	creditIcon = new FlxSprite(485, 170).loadGraphic(Paths.image("ui/menus/credits/icon/pinktes"));
	creditIcon.camera = menuCam;
	creditIcon.antialiasing = true;
	creditIcon.alpha = 0;
	creditIcon.angle = 0;
	creditIcon.zIndex = 0;
	add(creditIcon);

	arrowLeft = new FlxSprite(1000, 250).loadGraphic(Paths.image("ui/menus/universal/arrow"));
	arrowLeft.camera = menuCam;
	arrowLeft.scale.set(4, 4);
	arrowLeft.antialiasing = false;
	arrowLeft.alpha = 0;
	arrowLeft.angle = 0;
	arrowLeft.zIndex = 0;
	add(arrowLeft);

	arrowRight = new FlxSprite(260, 250).loadGraphic(Paths.image("ui/menus/universal/arrow"));
	arrowRight.camera = menuCam;
	arrowRight.scale.set(4, 4);
	arrowRight.antialiasing = false;
	arrowRight.flipX = true;
	arrowRight.alpha = 0;
	arrowRight.angle = 0;
	arrowRight.zIndex = 0;
	add(arrowRight);

 	nameText = new FlxText(0, 100);
	nameText.setFormat(Paths.font('Deltarune.ttf'), 37, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	nameText.borderSize = 2.5;
	nameText.alpha = 1;
    nameText.zIndex = 6;
	nameText.antialiasing= false;
	add(nameText);

    roleText = new FlxText(0, 350);
	roleText.setFormat(Paths.font('Deltarune.ttf'), 37, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	roleText.borderSize = 2.5;
	roleText.alpha = 1;
    roleText.zIndex = 6;
	roleText.antialiasing= false;
	add(roleText);

	descriptionText = new FlxText(0, 505);
	descriptionText.setFormat(Paths.font('Deltarune.ttf'), 30, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	descriptionText.borderSize = 2.5;
	descriptionText.alpha = 1;
    descriptionText.zIndex = 6;
	descriptionText.antialiasing= false;
	add(descriptionText);

	nameText.text = creditDetails[curSelected].name;
	roleText.text = creditDetails[curSelected].title;
	descriptionText.text = creditDetails[curSelected].description;
	nameText.screenCenter(FlxAxes.X);
	roleText.screenCenter(FlxAxes.X);
	descriptionText.screenCenter(FlxAxes.X);
	nameText.alpha = 0;
	roleText.alpha = 0;
	descriptionText.alpha = 0;

	nameText.camera = menuCam;
	roleText.camera = menuCam;
	descriptionText.camera = menuCam;

	for (i in[nameText, roleText, descriptionText, creditIcon]){
		FlxTween.tween(i, {alpha: 1}, 0.5, {ease: FlxEase.quartOut});
	};

	for (i in[arrowLeft, arrowRight]){
		FlxTween.tween(i, {alpha: 0.75}, 0.5, {ease: FlxEase.quartOut});
	};

	new FlxTimer().start(0.25, (t) -> {
		allowInput = true;
	});
}

function onUpdate(elapsed) {
	if (checkerLoop){
		checker.x += 0.5 * (elapsed * 60);
		checker.y += 0.5 * (elapsed * 30);
	}

	if (checker.x > 150){
		checker.x = 0;
	}

	if (checker.y > 150){
		checker.y = 0;
	}

	//stole this calculation from a psych engine lua script i downloaded back in 2024 :3
	e += elapsed;
	arrowLeft.y = (Math.sin(e*2)/0.75) + 250;
	arrowRight.y = (Math.sin(e*2)/0.75) + 250;

	if (allowInput) {
		if (FlxG.keys.justPressed.LEFT)
			scrollButton(-1);
		if (FlxG.keys.justPressed.RIGHT)
			scrollButton(1);
		if (FlxG.keys.justPressed.ENTER)
			CoolUtil.browserLoad(creditDetails[curSelected].link);
		if (FlxG.keys.justPressed.ESCAPE || FlxG.keys.justPressed.BACKSPACE)
			goBack();
	}
}

function scrollButton(where){
    curSelected = curSelected + where;
	FlxG.sound.play(Paths.sound('scrollMenu'));

	if(arrowTweenLeft != null){
		arrowTweenLeft.cancel();
	}

	if(arrowTweenRight != null){
		arrowTweenRight.cancel();
	}

	if(where == -1){
		arrowTweenLeft = FlxTween.num(5, 4, 0.25, {ease: FlxEase.backOut, onUpdate: (t)->{
			arrowRight.scale.set(t.value, 4);		
		}});
	}

	if(where == 1){
		arrowTweenRight = FlxTween.num(5, 4, 0.25, {ease: FlxEase.backOut, onUpdate: (t)->{
			arrowLeft.scale.set(t.value, 4);		
		}});
	}
	
	if (curSelected > creditDetails.length - 1){
       	curSelected = 0;
   	}

    if (curSelected < 0){
        curSelected = creditDetails.length - 1;
    }


	creditIcon.loadGraphic(Paths.image('ui/menus/credits/icon/' + creditDetails[curSelected].icon));
	creditIcon.scale.set(0, 0);
	creditIcon.x = creditDetails[curSelected].iconX;
	creditIcon.y = creditDetails[curSelected].iconY;
	nameText.text = creditDetails[curSelected].name;
	roleText.text = creditDetails[curSelected].title;
	descriptionText.text = creditDetails[curSelected].description;
	nameText.screenCenter(FlxAxes.X);
	roleText.screenCenter(FlxAxes.X);
	descriptionText.screenCenter(FlxAxes.X);

	if(iconTween != null){
		iconTween.cancel();
	}


	
	iconTween = FlxTween.num(creditDetails[curSelected].iconScale + 0.025, creditDetails[curSelected].iconScale, crotchet/1000, {ease: FlxEase.quartOut, onUpdate: (t)->{
		creditIcon.scale.set(t.value, t.value);
	}});
	


	//pixel sprites that require antialiasing to be turned off
	if (nameText.text == "RayloOGG" || nameText.text == "Special Thanks" || nameText.text == "Mario M Opt"){
        creditIcon.antialiasing = false;
    }else{
		creditIcon.antialiasing = true;
	}
}

function goBack(){
	allowInput = false;
	checkerLoop = false;
	FlxTransitionableState.skipNextTransIn = true;
	FlxTransitionableState.skipNextTransOut = true;
	FlxG.sound.play(Paths.sound('confirmMenu'));
	
	FlxTween.tween(checker, {x: 0, y: 0}, 1, {ease: FlxEase.cubeInOut});

	for (i in [songBG, border, borderShadow]){
		FlxTween.tween(i, {y: i.y + 150}, 1, {ease: FlxEase.cubeInOut});
	}

	for (i in [nameText, roleText, descriptionText, creditIcon, arrowLeft, arrowRight]){
		FlxTween.tween(i, {alpha: 0}, 0.25, {ease: FlxEase.linear});
	}

	new FlxTimer().start(0.5, (t) -> {
		FlxTween.tween(menuCam, {zoom: 1.5}, 1, {ease: FlxEase.cubeInOut});
	});

	new FlxTimer().start(1.5, (t) -> {
		FlxG.switchState(() -> new MainMenuState());		
	});
}