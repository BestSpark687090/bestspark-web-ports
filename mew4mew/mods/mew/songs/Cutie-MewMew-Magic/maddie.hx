public var Maddie:Character;
public var maddieHover = true;
public var maddieChorus = false;
var e = 0;

function onCreatePost(){
	Maddie = new Character(1100, -300, 'Maddie CMMM');
	Maddie.visible = true;                              
	Maddie.zIndex = 0;
	Maddie.camera = camGame;
	//Maddie.alpha = 0.5;
	Maddie.camDisplacement = 35;
	add(Maddie);

	getFieldFromID(2).autoPlayed = true;
	getFieldFromID(2).playerControls = false;
	getFieldFromID(2).owner = Maddie;
	getFieldFromID(2).singers = [Maddie];
	getFieldFromID(2).camera = camGame;
	getFieldFromID(2).alpha = 0.75;
	getFieldFromID(2).baseAlpha = 0;
	getFieldFromID(2).showSustainSplashes = false;
	getFieldFromID(2).zIndex = 0;

	for(i in 0...getFieldFromID(2).members.length){
		getFieldFromID(2).members[i].scrollFactor.set(1, 1);
	}

	//modManager.queueEase(0, 6, "transformX", 25, 'quartInOut', 2);
	//modManager.queueEase(0, 6, "transformY", -250, 'quartInOut', 2);
	modManager.setValue("transformZ", 0, 2);
	modManager.setValue("drunk", -0.25, 2);
	modManager.setValue("tipsy", 0.25, 2);
}


function onBeatHit()
{
	Maddie.onBeatHit(curBeat);
}


function onUpdate(elapsed){
	e += FlxG.elapsed;
	
	if(maddieHover){
		Maddie.y = (Math.sin(e)/0.05) -100;
		Maddie.x = (Math.sin(e*-2)/0.05) + 1000;
	}
	Maddie.alpha = (Math.sin(e*6.5)/4) + 0.4;
	//getFieldFromID(2).alpha = (Math.sin(e*5)/4) + 0.5;

	if(ClientPrefs.downScroll){
		modManager.setValue("transformY", (Math.sin(e)/0.05) -750, 2);
	}else{
		modManager.setValue("transformY", (Math.sin(e)/0.05) -260, 2);
	}
	
	modManager.setValue("transformX", (Math.sin(e*-2)/0.05) + 567, 2);
	//modManager.setValue("localrotateZ", (Math.sin(e*-2)/-10), 2);
}


//i don't want to replace every individual up note and this is also smarter
function goodNoteHit(note){
	if (maddieChorus){
		if (note.noteData == 2){
			Maddie.animation.play('singUP-alt');
		}
	}
}


function onEvent(eventName, value1, value2){
	switch (eventName) {
		case 'Maddie Cam':
			switch (value1.toLowerCase()) {
				case 'on':
					camCurTarget = Maddie;

				case 'off':
					camCurTarget = null;	
			}
	}
}