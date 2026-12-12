local mult = 1

local fakeSongLength = 177 
local realSongLength = 374

function onCreate()
    setProperty("skipCountdown", true)

    --vids--

    if not getProperty('SO_STAY_FINAL.exists') and not getProperty('cut.exists') and not getProperty('open.exists') then
        makeVideoSprite('SO_STAY_FINAL', 'SO_STAY_FINAL', 0, 0, 0, false)
        scaleObject('SO_STAY_FINAL', 1, 1)
        callMethod('SO_STAY_FINAL.set_camera', {instanceArg('camHUD')})
    
        makeVideoSprite('cut', 'cut', 0, 0, 0, false)
        scaleObject('cut', 1, 1)
        callMethod('cut.set_camera', {instanceArg('camHUD')})
    
        makeVideoSprite('open', 'open', 0, 0, 0, false)
        scaleObject('open', 1.01, 1.01)
        callMethod('open.set_camera', {instanceArg('camOther')})
    
        setObjectOrder('cut', 0.1)
    end

    if getProperty('camHUD') ~= nil then
        setProperty('camHUD.alpha', 0)
    end


    --precache characters

    --bf
    addCharacterToList('bf_ultrafinale2', 'bf')
    addCharacterToList('bf-pixel', 'bf')


    --dad
    addCharacterToList('lookalike', 'dad')
    addCharacterToList('bf-lookalike - Copie', 'dad')
    addCharacterToList('bf-lookalike', 'dad')
    addCharacterToList('transLookalike', 'dad')
    addCharacterToList('transLookalike2', 'dad')

    --window name

    setPropertyFromClass("openfl.Lib", "application.window.title", "SILLY BILLY REMASTERED | ????? ????? | ??????? ???????");

    --icons

    makeAnimatedLuaSprite('sillyicon','healthbar/icons/billyicon',300,550)
    addAnimationByIndices('sillyicon', 'icon1', 'icon', '0', 24, true)
    addAnimationByIndices('sillyicon', 'icon2', 'icon', '1', 24, true)
    addAnimationByIndices('sillyicon', 'icon3', 'icon', '2', 24, true)
    addAnimationByIndices('sillyicon', 'icon4', 'icon', '3', 24, true)
    addAnimationByIndices('sillyicon', 'icon5', 'icon', '4', 24, true)
    playAnim('sillyicon', 'icon1', true)
    callMethod('sillyicon.set_camera', {instanceArg('camHUD')})
    scaleObject('sillyicon',0.9,0.9)
    addLuaSprite('sillyicon',true)
end

function onSongStart()

    playVideoSprite('open')
    setObjectOrder('cut1', 1)
    setObjectOrder('cut2', 1)
    setObjectOrder('SO_STAY_FINAL', 0.1)

    setProperty('songLength', fakeSongLength * 1000) 
end

function onUpdate()
    setProperty('timeTxt.x', getProperty('timeBar.x') - 0) -- horizontal
    setProperty('timeTxt.y', getProperty('timeBar.y') + 10) -- vertical
end

function onUpdatePost()
    if difficulty == 0 then
        if getProperty('health') < 0.5 then
            setProperty('health', 0.5)
        end
    end

    setProperty('sillyicon.x', getProperty('iconP2.x'))
    setProperty('sillyicon.y', getProperty('iconP2.y'))
    setProperty('sillyicon.scale.x', getProperty('iconP2.scale.x')-0.1)
    setProperty('sillyicon.scale.y', getProperty('iconP2.scale.y')-0.1)
    setProperty('sillyicon.visible', not getProperty('iconP2.visible'))
    setProperty('sillyicon.alpha', getProperty('iconP2.alpha'))
end

function onStepHit()

    if flashingLights then
        local flashWhiteSteps = {640, 1615, 1830, 1856, 1868} 

        local flashRedSteps = {1552, 1680, 1824, 1836, 1862} 
    
        for _, step in ipairs(flashWhiteSteps) do
            if curStep == step then
                cameraFlash('camGame', 'FFFFFF', 0.5) 
            end
        end
    
        
        for _, step in ipairs(flashRedSteps) do
            if curStep == step then
                cameraFlash('camGame', 'FF0000', 0.5) 
            end
        end
    end

    
    local stepActions = {
        [1409] = 'on',
        [2050] = 'off',
    }

    local uiElements = {'oppBar', 'plrBar', 'healthBarBg', 'iconP1', 'iconP2', 'barBg'}

    if stepActions[curStep] then
        local action = stepActions[curStep]

        if action == 'on' then
            for _, element in ipairs(uiElements) do
                doTweenAlpha(element .. 'Gone', element, 0, 1, 'linear')
            end
        elseif action == 'off' then
            for _, element in ipairs(uiElements) do
                doTweenAlpha(element .. 'Gone', element, 1, 1, 'linear')
            end
        end
    end
    
    if not getPropertyFromClass('backend.ClientPrefs', 'data.nocredits') then
        if downscroll then
            local actions = {
                [3] = 0,
                [448] = 1,
                [640] = 0,
                [670] = 1,
                [890] = 0,
                [940] = 1
            }
        
            if actions[curStep] ~= nil then
                local alpha = actions[curStep]
                for _, element in ipairs(uiElements) do
                    doTweenAlpha(element .. (alpha == 1 and 'Visible' or 'Gone'), element, alpha, 1, 'linear')
                end
            end
        end
    end

    if curStep == 3336 then
        fadeOutTexts()
    elseif curStep == 3888 then
        fadeinTexts()
    end

    if curStep == 2048 then
        local duration = 1.5 
        startTween('songTween', 'game', {songLength = realSongLength * 1000}, duration, {})
        playAnim('sillyicon', 'icon3', true)
    end
    
    if curStep == 183 then
        if getProperty('camHUD') ~= nil then
            doTweenAlpha('hudalpha', 'camHUD', 1, 1, 'linear') 
        end
    end

    -----

    if curStep == 121 then

        removeLuaSprite('open', true)

        setObjectCamera('black', 'camOther')
        setProperty('black.alpha', 1)

    elseif curStep == 127 then
        doTweenAlpha('blak fade', 'black', 0, 0.5, 'linear')
    end

    if curStep == 192 then
        setPropertyFromClass("openfl.Lib", "application.window.title", "SILLY BILLY REMASTERED | Silly Billy | Churgney Gurgney");
    end

    if curStep == 3493 then

        playVideoSprite('SO_STAY_FINAL')

    elseif curStep == 3747 then
        playVideoSprite('cut')
    elseif curStep == 3870 then
        setProperty('black.alpha', 1)
    end

    if curStep == 2832 then
        playAnim('sillyicon', 'icon4', true)
    end
        
    if curStep == 3328 then
        playAnim('sillyicon', 'icon5', true)
    end
end

function onEndSong()
    if difficulty == 0 then
        unlockAchievement('finish_silly_billy2')
    elseif difficulty == 1 then
        unlockAchievement('finish_silly_billy')
    elseif difficulty == 2 then
        unlockAchievement('finish_silly_billy3')
    end
end