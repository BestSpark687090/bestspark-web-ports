function onSpawnNotePost(note){
	if(ClientPrefs.noteColors && !ClientPrefs.quants){
		if (note.lane == 0){
			note.setCustomColor([0xFF7CBBDF, FlxColor.WHITE, 0xFF6391B3]);
		}

		if (note.lane == 1){
			note.setCustomColor([0xFFFC6DCF, FlxColor.WHITE, 0xFFD45DAB]);
		}

		if (note.lane == 2){
			note.setCustomColor([0xFFBE98C7, FlxColor.WHITE, 0xFF9B81A4]);
		}
	}
}