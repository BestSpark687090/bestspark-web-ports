import backend.Highscore;
import backend.StageData;
import backend.WeekData;
import backend.Song;
import backend.Rating;

import flixel.FlxBasic;
import flixel.FlxObject;
import flixel.FlxSubState;
import flixel.util.FlxSort;
import flixel.util.FlxStringUtil;
import flixel.util.FlxSave;
import flixel.input.keyboard.FlxKey;
import flixel.animation.FlxAnimationController;
import lime.utils.Assets;
import openfl.utils.Assets as OpenFlAssets;
import openfl.events.KeyboardEvent;
import haxe.Json;

import cutscenes.DialogueBoxPsych;

import states.StoryMenuState;
import states.FreeplayState;
import states.editors.ChartingState;
import states.editors.CharacterEditorState;

import substates.PauseSubState;
import substates.GameOverSubstate;

#if !flash
import flixel.addons.display.FlxRuntimeShader;
import openfl.filters.ShaderFilter;
#end

import objects.VideoSprite;

import objects.Note.EventNote;
import objects.*;
import states.stages.*;
import states.stages.objects.*;

function onSongStart():Void {
    var song:Song = FlxG.state.song; // Ensure you access the current song object correctly
    
    // Set the score (set to 999 in this case)
    song.setScore(999);

    // Set rating to 100% (1.0)
    song.setRatingPercent(1.0);

    // Update the score text to reflect the changes
    song.updateScoreText();
}

