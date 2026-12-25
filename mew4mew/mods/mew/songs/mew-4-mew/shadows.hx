public var dadShadow:Character;
public var bfShadow:Character;

//I think it's the devil's work to have the shadows ignore low quality mode but I got told to do it anyway (blame SkitChama and Takorito)
function onLoad()
{	
	bfShadow = new Character(boyfriend.x, boyfriend.y, 'maddie');
	bfShadow.visible = true;                              
	bfShadow.zIndex = 1;
	bfShadow.angle = 0;
	bfShadow.color = 0x000000;
	bfShadow.alpha = 0.4;
	bfShadow.scale.set(-0.8, -1.2);

	dadShadow = new Character(dad.x, dad.y, 'pink');
	dadShadow.visible = true;                              
	dadShadow.zIndex = 1;
	dadShadow.color = 0x000000;
	dadShadow.alpha = 0.4;
	dadShadow.scale.set(0.8, -1.2);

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
	bfShadow.y = (boyfriend.frameHeight * boyfriend.scale.y - boyfriend.animOffset) + boyfriend.y - 300;

	dadShadow.animOffset.set(dad.animOffset);		
	dadShadow.y = (dad.frameHeight * dad.scale.y - dad.animOffset) + dad.y - 300;
}