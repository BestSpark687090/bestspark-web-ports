function onCreate()
    setPropertyFromClass("openfl.Lib", "application.window.borderless", true)
    setProperty("skipCountdown", true)
    setProperty('canPause', false)
    setPropertyFromClass('flixel.system.FlxWindow', 'closeButtonEnabled', false)

    if not getProperty('oh.exists') then
        makeVideoSprite('oh', 'oh', 0, 0, 0, false)
        scaleObject('oh', 1, 1)
        setObjectOrder('oh', 1)
        callMethod('oh.set_camera', {instanceArg('camOther')})
    end
end

function onUpdate()
    setProperty('camHUD.visible', false)
    setProperty('camGame.visible', false)  

    if getProperty('canPause') then
        setProperty('canPause', false)
    end

    if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.ENTER') then
        restartSong()
    end
end

function onDestroy()
    setPropertyFromClass("openfl.Lib", "application.window.borderless", false)
end

function onSongStart()
    setScore(999)
    runHaxeCode("Achievements.unlock('rickroll');")
    playVideoSprite('oh')
end

function onEndSong()
    runHaxeCode("Achievements.unlock('rickrolled');")
end
