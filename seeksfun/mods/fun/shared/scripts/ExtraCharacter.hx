import haxe.ds.StringMap;
import StringTools;
import objects.Character;
var pico:Character;
var picoMap:StringMap;

function onCreatePost() {
    picoMap = new StringMap();
    pico = new Character(350, 50, 'pico-player', true);
    startCharacterPos(pico, true);
    game.boyfriendGroup.add(pico);
    setVar('pico', pico);

    addCharacterToList('tankman-player');
    addCharacterToList('tankman-player');

}

function startCharacterPos(char:Character) {
    char.x += char.positionArray[0];
    char.y += char.positionArray[1];
}


public function addCharacterToList(newCharacter:String) 
{
    if(!picoMap.exists(newCharacter)) {
        var newPico:Character = new Character(350, 50, newCharacter, true);
        picoMap.set(newCharacter, newPico);
        game.boyfriendGroup.add(newPico);
        startCharacterPos(newPico);
        newPico.alpha = 0.00001;
    }
}

function onEvent(eventName:String, value1:String, value2:String, strumTime:Float)
{
    if(eventName == 'Change Other Character')
    {
        if(pico.curCharacter != value2) {
            if (!picoMap.exists(value2)) {
                addCharacterToList(value2);
            }
            var lastAlpha:Float = pico.alpha;
            pico.alpha = 0.00001;
            pico = picoMap.get(value2);
            pico.alpha = lastAlpha;
        }
    }
}

function onCountdownTick(tick:Countdown, counter:Int)
{
    if (counter % pico.danceEveryNumBeats == 0 && pico.animation.curAnim != null && !StringTools.startsWith(pico.animation.curAnim.name, 'sing') && !pico.stunned)
        pico.dance();
}

function onBeatHit()
{
    if (curBeat % pico.danceEveryNumBeats == 0 && pico.animation.curAnim != null && !StringTools.startsWith(pico.animation.curAnim.name, 'sing') && !pico.stunned)
        pico.dance();
}

function onUpdate(elapsed:Float)
{
	if(pico.animation.curAnim != null && pico.holdTimer > Conductor.stepCrochet * (0.0011 / FlxG.sound.music.pitch) * pico.singDuration && StringTools.startsWith(pico.animation.curAnim.name, 'sing') && !StringTools.startsWith(pico.animation.curAnim.name, 'miss')) {
        pico.dance();
    }
}

function goodNoteHit(note:Note)
{
    var animToPlay:String = game.singAnimations[Std.int(Math.abs(Math.min(game.singAnimations.length-1, note.noteData)))];
    var char:Character = pico;
    var animCheck:String = 'hey';
    if(char != null)
    {
        char.playAnim(animToPlay + note.animSuffix, true);
        char.holdTimer = 0;
        
        if(note.noteType == 'Hey!') {
            if(char.animOffsets.exists(animCheck)) {
                char.playAnim(animCheck, true);
                char.specialAnim = true;
                char.heyTimer = 0.6;
            }
        }
    }
}

function noteMiss(note:Note)
{
    var animToPlay:String = game.singAnimations[Std.int(Math.abs(Math.min(game.singAnimations.length-1, note.noteData)))] + 'miss';
    var char:Character = pico;
    if(char != null)
    {
        char.playAnim(animToPlay + note.animSuffix, true);
        char.holdTimer = 0;
    }
}

function noteMissPress(direction:Int)
{
    var animToPlay:String = game.singAnimations[Std.int(Math.abs(Math.min(game.singAnimations.length-1, direction)))];
    var char:Character = pico;
    if(char != null)
    {
        char.playAnim(animToPlay + 'miss', true);
        char.holdTimer = 0;
    }
}