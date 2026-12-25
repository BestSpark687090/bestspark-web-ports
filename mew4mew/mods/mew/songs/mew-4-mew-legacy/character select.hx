//WARNING: As much as Nightmare Vision is focused on softmodding there are some things that have to get done through source and this is one of them
//"reverseIconAnimation" is a boolean custom put in PsychHUD.hx that reverses the animation logic and makes it if the player is winning then they're animation will actually be showing the losing anim
//"playerStrums.showSustainSplashes" is also a boolean put in Playfield.hx that toggles on the sustain splashes on strums in order to prevent transparency issues when pinktes is selected as the playable character
//These two will NOT work on a default version of NMV and will need to be added manually by yourself or by using this/a copy of this build to make your mods.


var pinktesIcon:FlxSprite;
var spiritIcon:FlxSprite;
var heart:FlxSprite;
var chooseText:FlxText;

var charSelected = "";
var allowInput = false;

	
function onCreatePost() {
	if (ClientPrefs.modcharts){
		transparencyModchart();
	}
	skipCountdown = true;
	canPause = false;
	canAccessEditors = false;
	PlayState.instance.playbackRate = 0;
	playerStrums.playerControls = false;
}


function onSongStart(){
	selectIntro();
}


function onLoad() {
	chooseText = new FlxText();
	chooseText.setFormat(Paths.font('Deltarune.ttf'), 40, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.BLACK);
	chooseText.borderSize = 2.5;
	chooseText.text = "Choose your Mew";
    chooseText.camera = camOther;
	chooseText.screenCenter(FlxAxes.X);
	chooseText.screenCenter(FlxAxes.Y);
	chooseText.alpha = 0;
	add(chooseText);
	chooseText.zIndex = 2;
	chooseText.antialiasing= false;

	pinktesIcon = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/characterSelector/pinktes"));
	pinktesIcon.antialiasing = true;
	//pinktesIcon.scale.set(2, 2);
	pinktesIcon.x = 200;
	pinktesIcon.y = 300;
	pinktesIcon.zIndex = 1;
	pinktesIcon.alpha = 0;
	pinktesIcon.camera = camOther;
	add(pinktesIcon);

	spiritIcon = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/characterSelector/spirit"));
	spiritIcon.antialiasing = true;
	//spiritIcon.scale.set(2, 2);
	spiritIcon.x = 750;
	spiritIcon.y = 300;
	spiritIcon.zIndex = 1;
	spiritIcon.alpha = 0;
	spiritIcon.camera = camOther;
	add(spiritIcon);

	heart = new FlxSprite(0, 0).loadGraphic(Paths.image("ui/characterSelector/selector"));
	heart.antialiasing = true;
	heart.scale.set(2, 2);
	//heart.screenCenter(FlxAxes.X);
	heart.y = 275;
	heart.zIndex = 1;
	heart.antialiasing = false;
	heart.x = 99999;
	heart.camera = camOther;
	add(heart);

	spiritIcon.x += 50;
	pinktesIcon.x -= 50;
}




//handles the intro slow down, after 1 second allows user to use the selector & tweens the menu alpha
function selectIntro(){
	FlxTimer.wait(1, () -> {
		FlxTween.num(0, 1, 0.5, {ease: FlxEase.circOut, onUpdate: (t)->{
			pinktesIcon.alpha = t.value;
			spiritIcon.alpha = t.value;
		}});
	});


	//so many num tweens :(
	FlxTimer.wait(1.25, () -> {
		allowInput = true;
		characterSelector(0);
		//playerStrums.playerControls = false;
		FlxTween.tween(chooseText, {alpha: 1}, 0.5, {ease: FlxEase.circOut});


		//idk if this heart scale tween will stay :/
		FlxTween.num(1.25, 2, 0.25, {ease: FlxEase.cubeOut, onUpdate: (t)->{
			heart.scale.set(t.value, t.value);
		}});
		
		//tommyinnit subtitle style ease for text size
		FlxTween.num(0.9, 1, 0.2, {ease: FlxEase.backOut, onUpdate: (t)->{
			chooseText.scale.set(t.value, t.value);
		}});
	});
	
}

//in charge of moving the selector icon and setting the choice var
function characterSelector(which){
	FlxG.sound.play(Paths.sound('scrollMenu'));

	if(which == 0){
		heart.x = spiritIcon.getGraphicMidpoint().x;
		charSelected = "spirit";
	}
	if(which == 1){
		heart.x = pinktesIcon.getGraphicMidpoint().x;
		charSelected = "pinktes";
	}
}

//checks the character selected var and sets the playfield vars accordingly (queues it through modManager cuz sometimes it breaks however those breaks are caused by restarting while in the char selector so idk if it's necessary)
function selectCharacter(){
	FlxG.sound.play(Paths.sound('confirmMenu'));
	allowInput = false;

	for (i in [pinktesIcon, spiritIcon, heart, chooseText]){
		FlxTween.tween(i, {alpha: 0}, 0.5, {ease: FlxEase.circOut});
	}

	FlxTween.tween(PlayState.instance, {playbackRate: 1}, 1, {ease: FlxEase.quartInOut});

	//this wait bullshit fixes the strums not setting control properly
	FlxTimer.wait(0.5, () -> {
		canPause = true;
		canAccessEditors = true;
	});

	if (charSelected == "spirit"){
		FlxTween.num(1, 1.25, 0.5, {ease: FlxEase.circOut, onUpdate: (t)->{
			spiritIcon.scale.set(t.value, t.value);		
		}});


		modManager.queueFuncOnce(4, () -> {
			opponentStrums.playerControls = false;
        	opponentStrums.autoPlayed = true;
        	playerStrums.playerControls = true;
        	playerStrums.autoPlayed = false;

			if(ClientPrefs.getGameplaySetting('botplay', true)){
				opponentStrums.playerControls = false;
				opponentStrums.autoPlayed = true;

				playerStrums.playerControls = false;
				playerStrums.autoPlayed = true;
			}
		});
	}

	if (charSelected == "pinktes"){

		if (!ClientPrefs.opponentStrums){
			getFieldFromID(1).baseAlpha = 1;
			getFieldFromID(0).baseAlpha = 0;
		}

		FlxTween.num(1, 1.25, 0.5, {ease: FlxEase.circOut, onUpdate: (t)->{
			pinktesIcon.scale.set(t.value, t.value);		
		}});

		modManager.queueFuncOnce(4, () -> {

			opponentStrums.noteSplashes = true;
			opponentStrums.playerControls = true;
       		opponentStrums.autoPlayed = false;
        	playerStrums.playerControls = false;
        	playerStrums.autoPlayed = true;
			playerStrums.noteSplashes = false;

			playHUD.flipBar();
			playHUD.reverseIconAnimation = true;
			playHUD.iconP1.flipX = false;
			playHUD.iconP2.flipX = false;

			if(ClientPrefs.getGameplaySetting('botplay', true)){
				opponentStrums.playerControls = false;
				opponentStrums.autoPlayed = true;

				playerStrums.playerControls = false;
				playerStrums.autoPlayed = true;
			}
			
		});
	}
}

function onUpdate(elapsed) {
	if (allowInput) {
		if (FlxG.keys.justPressed.ENTER){
			selectCharacter();
		}

		//pinktes
		if (FlxG.keys.justPressed.LEFT){
			characterSelector(1);
		}

		//spirit
		if (FlxG.keys.justPressed.RIGHT){
			characterSelector(0);
		}
	}
}









function transparencyModchart() 
{	
	modManager.queueFuncOnce(384, () -> {
		if (charSelected == "spirit"){
			FlxTween.tween(getFieldFromID(1), {alpha: 0.1}, crotchet/500);
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 0.1}, crotchet/500);
			}
		}

		if (charSelected == "pinktes"){
			FlxTween.tween(getFieldFromID(0), {alpha: 0.1}, crotchet/500);
			playerStrums.showSustainSplashes = false;
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 0.1}, crotchet/500);
			}
		}
	});


	modManager.queueFuncOnce(656, ()->{
		playerStrums.showSustainSplashes = true;
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/500);
		FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/500);
		if (charSelected == "spirit"){
			
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/500);
			}

			if (!ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 0}, crotchet/500);
			}
		}

		if (charSelected == "pinktes"){
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/500);
			}

			if (!ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 0}, crotchet/500);
			}
		}
	});

	modManager.queueFuncOnce(928, ()->{
		if (charSelected == "spirit"){
			FlxTween.tween(getFieldFromID(1), {alpha: 0.1}, crotchet/500);
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(1), {baseAlpha: 0.1}, crotchet/500);
			}
		}

		if (charSelected == "pinktes"){
			FlxTween.tween(getFieldFromID(0), {alpha: 0.1}, crotchet/500);
			playerStrums.showSustainSplashes = false;
			if (ClientPrefs.opponentStrums){
				FlxTween.tween(getFieldFromID(0), {baseAlpha: 0.1}, crotchet/500);
			}
		}
	});

	
	modManager.queueFuncOnce(1184, ()->{
		FlxTween.tween(getFieldFromID(1), {baseAlpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(1), {alpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(0), {baseAlpha: 1}, crotchet/1000);
		FlxTween.tween(getFieldFromID(0), {alpha: 1}, crotchet/1000);
	});
}
