import flixel.text.FlxText;

public var lyricOne:FlxText;
public var lyricTwo:FlxText;

var colorOne:FlxColor = FlxColor.PINK;
var colorTwo:FlxColor = 0xFFBE98C7;

var chorusBounce = false;
var isSeperated = false;

var maddieOffset = 35;
var stretchStrength = 1.05;
var chorusStrength = 2.5;

//FlxTextBorderStyle.OUTLINE, FlxColor.BLACK
function onLoad()
{
 	lyricOne = new FlxText();
	lyricOne.setFormat(Paths.font('Deltarune.ttf'), 32.5, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, FlxColor.PINK);
	lyricOne.borderSize = 2;
	lyricOne.text = "";
    lyricOne.camera = camOther;
	lyricOne.alpha = 0;
	lyricOne.screenCenter(FlxAxes.X);
	lyricOne.y = ClientPrefs.downScroll ? 200 : 520;
	lyricOne.zIndex = 1;
	lyricOne.antialiasing= false;
	add(lyricOne);


	lyricTwo = new FlxText();
	lyricTwo.setFormat(Paths.font('Deltarune.ttf'), 32.5, FlxColor.WHITE, FlxTextAlign.CENTER, FlxTextBorderStyle.OUTLINE, 0xFFBE98C7);
	lyricTwo.borderSize = 2;
	lyricTwo.text = "";
    lyricTwo.camera = camOther;
	lyricTwo.screenCenter(FlxAxes.X);
	lyricTwo.y = lyricOne.y;
	lyricTwo.alpha = 0.5;
	lyricTwo.zIndex = 2;
	lyricTwo.antialiasing= false;
	add(lyricTwo);
}

function textSeperation(seperate:Bool){
	if(seperate == false && isSeperated == true){
		FlxTween.tween(lyricTwo, {y: lyricOne.y, alpha: 0}, crotchet/1000, {ease: FlxEase.backIn, onComplete: ()->{isSeperated = false;}});	        	
	}

	if(seperate == true && isSeperated == false){
		if(!ClientPrefs.downScroll){
			FlxTween.tween(lyricTwo, {y: lyricOne.y - maddieOffset, alpha: 0.75}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{isSeperated = true;}});
		}

		if(ClientPrefs.downScroll){
			FlxTween.tween(lyricTwo, {y: lyricOne.y + maddieOffset, alpha: 0.75}, crotchet/1000, {ease: FlxEase.cubeOut, onComplete: ()->{isSeperated = true;}});
		}
	}
}


function tweenSize(which:Int){
	if(which == 1){
		FlxTween.num(stretchStrength, 1, crotchet/2000, {ease: FlxEase.cubeOut, onUpdate: (t)->{
			lyricOne.scale.set(t.value, 1);	
		}});
	}
	if(which == 2){
		FlxTween.num(stretchStrength, 1, crotchet/2000, {ease: FlxEase.cubeOut, onUpdate: (t)->{
			lyricTwo.scale.set(t.value, 1);	
		}});
	}
}




function tweenColor(chorus:Bool){
	if(chorus == true){
		FlxTween.color(lyricOne, crotchet/1000, colorOne, 0xFFFFFFFF, {ease: FlxEase.linear});
		FlxTween.color(lyricTwo, crotchet/1000, colorTwo, 0xFFFFFFFF, {ease: FlxEase.linear});
	};

	if(chorus == false){
		if(lyricOne.color != colorOne){
			FlxTween.color(lyricOne, crotchet/1000, FlxColor.WHITE, colorOne, {ease: FlxEase.linear});
		}

		if(lyricTwo.color != colorTwo){
			FlxTween.color(lyricTwo, crotchet/1000, FlxColor.WHITE, colorTwo, {ease: FlxEase.linear});
		}	
	};
}

function onEvent(eventName, value1, value2){
	switch (eventName) {
		case 'Lyrics':
				if(value2 != null){
					if(value2 != lyricTwo.text){
						tweenSize(2);
					}

					lyricTwo.text = value2;

					//Maddie never says this word on its own so we can use this word to stop writing the same shit twice
					if(value2 == "echo"){
						lyricTwo.text = value1;
					}
				}

				if(value1 != null && value1 != "alpha"){				
					if(value1 != lyricOne.text){
						tweenSize(1);
					}
					
					if(lyricOne.alpha == 0){
						FlxTween.tween(lyricOne, {alpha: 1}, crotchet/1000, {ease: FlxEase.linear});
					}
					
					lyricOne.text = value1;
				}

				if(value1 == "alpha" && lyricOne.alpha != 0){
					FlxTween.tween(lyricOne, {alpha: 0}, crotchet/1000, {ease: FlxEase.linear});
				}

				

				lyricOne.screenCenter(FlxAxes.X);
				lyricTwo.screenCenter(FlxAxes.X);

		case 'Lyric Seperation':
				if(value1.toLowerCase() == "on"){
					textSeperation(true);
				}

				if(value1.toLowerCase() == "off"){
					textSeperation(false);
				}

				if(value2.toLowerCase() == "on"){
					//tweenColor(true);
					chorusBounce = true;
				}

				if(value2.toLowerCase() == "off"){
					//tweenColor(false);
					chorusBounce = false;
				}
	}
}



function onBeatHit(){
	if(chorusBounce){
		if (curBeat % 2 == 0){
			for(i in[lyricOne, lyricTwo]){
				i.angle = chorusStrength;
				FlxTween.tween(i, {angle: 0}, crotchet/1500, {ease: FlxEase.circOut});
			}
		}

		if (curBeat % 2 == 1){
			for(i in[lyricOne, lyricTwo]){
				i.angle = -chorusStrength;
				FlxTween.tween(i, {angle: 0}, crotchet/1500, {ease: FlxEase.circOut});
			}
		}
	}
}