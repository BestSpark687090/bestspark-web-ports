function onCreate()
    makeLuaSprite('logan', 'logan', 200, -50)
    precacheImage('logan')
    addLuaSprite('logan', false)
    setProperty('logan.alpha', 0)
    scaleObject('logan', 0.7, 0.7)
    callMethod('logan.set_camera', {instanceArg('camHUD')})

    --vids
    if not getProperty('THICK_OF_IT_FINAL.exists') and not getProperty('mrbeast.exists') and not getProperty('openlmao.exists') and not getProperty('ChatV1.exists') then
        makeVideoSprite('openlmao', 'openlmao', 0, 0, 0, false)
        scaleObject('openlmao', 1, 1)
        callMethod('openlmao.set_camera', {instanceArg('camOther')})
    
        makeVideoSprite('THICK_OF_IT_FINAL', 'THICK_OF_IT_FINAL', 0, 0, 0, false)
        scaleObject('THICK_OF_IT_FINAL', 1, 1)
        callMethod('THICK_OF_IT_FINAL.set_camera', {instanceArg('camHUD')})
    
        makeVideoSprite('mrbeast', 'mrbeast', 115, 0, 0, false)
        scaleObject('mrbeast', 1.22, 1.22)
        callMethod('mrbeast.set_camera', {instanceArg('camHUD')})
    
        makeVideoSprite('ChatV1', 'ChatV1', 1800, 600, 1, true)
        scaleObject('ChatV1', 1, 1)
        setObjectOrder('ChatV1', getObjectOrder('dadGroup') + 1)

        setObjectOrder('mrbeast', 0.1)
    end

    --window title

    setPropertyFromClass("openfl.Lib", "application.window.title", "SILLY BILLY REMASTERED | ????? ??????? | ??? ?????? ??????");
end

function onCreatePost()
    setProperty('camHUD.visible', false)
    setProperty('camGame.visible', false)

    addCharacterToList('jimmy', 'dad')
    addCharacterToList('ksitoi', 'dad')
end

function onSongStart()
    setObjectOrder('THICK_OF_IT_FINAL', 0.1)
    playVideoSprite('openlmao')
    playVideoSprite('ChatV1')
end

function onStepHit()

    if flashingLights then
        local flashWhiteSteps = {1425, 1677, 1937, 3374, 3887}  

        for _, step in ipairs(flashWhiteSteps) do
            if curStep == step then
                cameraFlash('camGame', 'FFFFFF', 0.5) 
            end
        end
    end

    if curStep == 3336 then
        fadeOutTexts()
    elseif curStep == 3888 then
        fadeinTexts()
    end

    if curStep == 3375 then
        playVideoSprite('THICK_OF_IT_FINAL')
    end

    if curStep == 1023 then
        playVideoSprite('mrbeast')
    end

    if curStep == 192 then
        setPropertyFromClass("openfl.Lib", "application.window.title", "SILLY BILLY REMASTERED | Loony Lunchly | Toy Freddy Gaming");
    elseif curStep == 256 then
        doTweenAlpha('fadeOut', 'l', 0, 0.5, 'linear')
        setProperty('showRating', true);
        setProperty('showComboNum', true);
    elseif curStep == 1677 then
        setProperty('logan.alpha', 1)
    elseif curStep == 1937 then
        setProperty('logan.alpha', 0)
        removeLuaSprite('logan', true)
    end
end

function onEndSong()
    if difficulty == 0 then
        unlockAchievement('finish_loony_lunchly2')
    elseif difficulty == 1 then
        unlockAchievement('finish_loony_lunchly')
    elseif difficulty == 2 then
        unlockAchievement('finish_loony_lunchly3')
    end
end
