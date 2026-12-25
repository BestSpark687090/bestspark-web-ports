var chantTween:FlxTween;

public var centerOne:FlxSprite;
public var centerTwo:FlxSprite;

function onCreatePost(){
	centerOne = new FlxSprite().makeGraphic(215, 720, FlxColor.BLACK);
	centerOne.camera = camOther;
	centerOne.scrollFactor.set();
	add(centerOne);
	centerOne.visible = false;

	centerTwo = new FlxSprite(1065, 0).makeGraphic(215, 720, FlxColor.BLACK);
	centerTwo.camera = camOther;
	centerTwo.scrollFactor.set();
	add(centerTwo);
	centerTwo.visible = false;

	centerOne.updateHitbox();
	centerTwo.updateHitbox();
}

//this is stupid
function onEvent(eventName, value1, value2){
	switch (eventName) {
		case 'Chants':

		for (i in[chantOne, chantTwo]){
			i.text = value1.toUpperCase();
			i.alpha = 1;
		}

		chantOne.updateHitbox();
		chantTwo.updateHitbox();
		
		chantOne.x = centerOne.width - (chantOne.width/2) - 120;
		chantTwo.x = centerTwo.width - (chantTwo.width/2) + 975;


		if(value2.toLowerCase() == "on"){
			if(chantTween != null){
				chartTween.cancel();
			}

			for (i in[chantOne, chantTwo]){
				chartTween = FlxTween.tween(i, {alpha: 0}, crotchet/1500, {ease: FlxEase.linear});
			};
		}
	}
}