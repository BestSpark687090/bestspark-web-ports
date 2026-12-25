public var dadShadow:Character;
public var bfShadow:Character;

public var stupid = true;

//I think it's the devil's work to have the shadows ignore low quality mode but I got told to do it anyway (blame SkitChama and Takorito)
function onLoad()
{	
	bfShadow = new Character(boyfriend.x + 150, boyfriend.y, 'kris');
	bfShadow.visible = true;                              
	bfShadow.zIndex = 1;
	bfShadow.angle = 0;
	bfShadow.color = 0x000000;
	bfShadow.alpha = 0.4;
	bfShadow.scale.set(-0.8, -1);

	dadShadow = new Character(dad.x, dad.y, 'mewmew');
	dadShadow.visible = true;                              
	dadShadow.zIndex = 1;
	dadShadow.color = 0x000000;
	dadShadow.alpha = 0.4;
	dadShadow.flipX = true;
	dadShadow.angle = 180;
	//dadShadow.angle = -5;
	//dadShadow.scale.set(1, -1.1);

	bfShadow.camera = camGame;
	dadShadow.camera = camGame;

	add(bfShadow);
	add(dadShadow);
}

function postReceptorGeneration(){
	getFieldFromID(0).singers = [boyfriend, bfShadow];
	getFieldFromID(1).singers = [dad, dadShadow];
}

function onBeatHit()
{
	bfShadow.onBeatHit(curBeat);
	dadShadow.onBeatHit(curBeat);	
}

function onUpdatePost(){
	bfShadow.animOffset.set(boyfriend.animOffset);
	bfShadow.y = (boyfriend.frameHeight * boyfriend.scale.y - boyfriend.animOffset) + boyfriend.y + 125;


	//i cba anymore bro
	if(stupid){
		dadShadow.animOffset.set(dad.animOffset);		
		dadShadow.y = (dad.frameHeight * dad.scale.y - dad.animOffset) + dad.y - 323;
	}
}

//for some reason Kris' right sing pose has weird offsets for the shadow so we gotta do this
function goodNoteHit(note){
	if(note.lane == 0){
		if (note.noteData == 3){
			bfShadow.x = boyfriend.x + 250;
		}else{
			bfShadow.x = boyfriend.x + 150;
		}
	}
}

//this is a stupid fix and sometimes looks weird but there's not much i can do about this without asking for a perfect export (not happening)
function noteMiss(note){
	if(note.lane == 0){
		bfShadow.x = boyfriend.x + 150;
	}
}