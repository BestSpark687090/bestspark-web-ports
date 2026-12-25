import openfl.filters.ShaderFilter;

var checkShader = ClientPrefs.shaders;

public var nightLight = newShader('blue');

function onLoad(){
	if(checkShader){
		nightLight.setFloat('pix', 0.000001);
		nightLight.setFloat('hue', 1.2);
		nightLight.setFloat('hueBlend', 0.3);
    }
}



function onSpawnNotePost(note){
	if(ClientPrefs.noteColors && !ClientPrefs.quants){
		if (note.lane == 0){
			note.setCustomColor([0xFFBE98C7, FlxColor.WHITE, 0xFF9B81A4]);
		}

		if (note.lane == 1){
			note.setCustomColor([0xFFFC6DCF, FlxColor.WHITE, 0xFFD45DAB]);
		}
	}
}