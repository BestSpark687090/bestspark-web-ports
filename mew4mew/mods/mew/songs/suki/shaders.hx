import funkin.game.shaders.HSLColorSwap;
import openfl.filters.ShaderFilter;

var checkShader = ClientPrefs.shaders;

var rainbow = newShader('rainbow');

var rainbowTime = false;

function onLoad(){
	if(checkShader){
		if(ClientPrefs.flashing){
			camGame.addShader(rainbow);
		}
    }
}



var totalTimer:Float = FlxG.random.float(100, 1000);
function onUpdate(elapsed){
	if(rainbowTime){
		rainbow.setFloat("iTime", (totalTimer += elapsed/4));
	}
}


function onCreatePost(){
	modManager.queueFuncOnce(832, ()->{
		rainbowTime = true;
	});
}


function onSpawnNotePost(note){
	if(ClientPrefs.noteColors && !ClientPrefs.quants){
		if (note.lane == 0){
			note.setCustomColor([FlxColor.GRAY, FlxColor.WHITE, FlxColor.GRAY]);
		}
	}
}
