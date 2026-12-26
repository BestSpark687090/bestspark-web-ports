
import funkin.game.StageCharPos;
import funkin.backend.utils.WindowUtils;

function postCreate() {
    WindowUtils.winTitle = window.title = "POOL PARTI";
}

function stepHit(curStep:Int) {

    if (curStep == 1312)
    {
        WindowUtils.winTitle = window.title = "MINIONS";
    }

    if (curStep == 2896)
    {
        WindowUtils.winTitle = window.title = "SMOKING AND VAPING";
    }

    if (curStep == 3516)
    {
        for (strum in playerStrums.members)
            if (strum != null)
                FlxTween.tween(strum, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});

        for (note in strumLines.members[1].notes) {
            FlxTween.tween(note, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});
        }
    }

    if (curStep == 4000)
    {
        WindowUtils.winTitle = window.title = "WE ARE BIKINI HORRORS";
    }

    if (curStep == 1375) {
        for (strum in playerStrums.members)
            if (strum != null)
                FlxTween.tween(strum, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});

        for (note in strumLines.members[1].notes) {
            FlxTween.tween(note, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});
        }
    }

    if (curStep == 4032) {
        for (strum in playerStrums.members)
            if (strum != null)
                FlxTween.tween(strum, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});

        for (strumLine in strumLines) {
            for (note in strumLine.notes) {
                FlxTween.tween(note, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});
            }
        }
    }

    if (curStep == 4733) {
        for (strum in playerStrums.members)
                if (strum != null)
                    FlxTween.tween(strum, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});

        for (strum in cpuStrums.members)
            if (strum != null)
                FlxTween.tween(strum, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});

        for (strumLine in strumLines) {
            for (note in strumLine.notes) {
                FlxTween.tween(note, {alpha: 1}, 0.5, {ease: FlxEase.quadOut});
            }
        }
    }
}

function onSongEnd() {
    WindowUtils.winTitle = window.title = "BIKINI HORRORS";
}
