local iconIndex = 1
local isRecd = false
local stopYSetBar = false
local getProeprty = getProperty
local timeDiff = 0

local lyricsSettings = {
    spriteFollower = 'barDown',
    relativeMidpointY = 0,
    absoluteMidpointY = 0,
    centerMidpoint = true,
    ignoreBoth = false,
    oppPos = {x=0, y=662.5},
    plrPos = {x=0, y=-4}
}

local bgElements = {'mirror', 'floor', 'pillar1', 'pillar2'}

local function addProperty(property, value)
    setProperty(property, getProperty(property)+value)
end

local blehX = 0

local currentSongName = getProperty('songName')

function onCreate()
    setProperty("skipCountdown", true)

    if not getPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt') then
        makeLuaSprite('BLAKK_bg', '', 0, 0)
        makeGraphic('BLAKK_bg', screenWidth * 3, screenHeight * 3, '000000') 
        addLuaSprite('BLAKK_bg', false)
        setObjectOrder('BLAKK_bg', 1)  
        setProperty('BLAKK_bg.alpha', 1)
        setObjectCamera('BLAKK_bg', 'camOther')
    
        initSaveData('FlashingLightsWarn')
        
        
        makeLuaText('warning', 'oh shit, this mod has flashing lights!! \n WOAH, WOAH!! EPILEPSY WARNING! \n *has a seizure* \n \n ENTER: Enable Flashing lights \n \n SHIFT : Disable Flashing lights \n \n this is the only warning you will get for all the songs. \n \n \n \n if there is any problem with removing this warning screen (ur keys broke or what?) \n disable it manually in the silly billy options.', 0, 0, 0)
        setTextSize('warning', 30)
        setTextFont('warning', 'vcr.ttf')
        screenCenter('warning', 'xy')
        addLuaText('warning')
        setObjectCamera('warning', 'camOther') 
        setProperty('camGame.visible', true)
    end
end

function onStartCountdown()
    if not getPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt') then
        return Function_Stop 
    end
end

function onCreatePost()

    makeLuaSprite('black', 'Blak', 0, 0)
    precacheImage('black')
    addLuaSprite('black', false)
    setObjectCamera('black', 'camHUD')
    setProperty('black.alpha', 0)

    setProperty('camGame.filtersEnabled',false)
    setProperty('camHUD.filtersEnabled',false)
    setProperty('comboGroup.alpha', 0.25)

    makeLuaSprite('barDown', 'special bars', 0, 0)
    scaleObject('barDown', screenWidth/1280, 1)
    addLuaSprite('barDown')
    callMethod('barDown.set_camera', {instanceArg('camHUD')})
    setObjectOrder('barDown', 1)

    lyricsSettings.relativeMidpointY = 687.5*getProperty('barDown.scale.y') 
    lyricsSettings.absoluteMidpointY = getProeprty('barDown.y')+lyricsSettings.relativeMidpointY

    if not getPropertyFromClass('backend.ClientPrefs', 'data.loadingshit') then
        makeLuaSprite('white_bg', '', 0, 0)
        makeGraphic('white_bg', screenWidth * 3, screenHeight * 3, 'FFFFFF') 
        addLuaSprite('white_bg', false)
        setObjectOrder('white_bg', 1)  
        setProperty('white_bg.alpha', 0)
    end

    makeLuaSprite('barUp', 'special bars', 0, 0)
    scaleObject('barUp', screenWidth/1280, 1)
    setProperty('barUp.y', -(773-720)*getProperty('barUp.scale.y'))
    setProperty('barUp.flipY', true)
    addLuaSprite('barUp')
    callMethod('barUp.set_camera', {instanceArg('camHUD')})
    setObjectOrder('barUp', 1)
    setObjectOrder('timeTxt', 100)
    setObjectOrder('timeBar', 100)

    setProperty('healthBar.visible', false)

    if songName ~= 'loony-lunchly' then

        makeLuaSprite('barBg', 'healthbar/what is even the point of this...', 0, 480)
        callMethod('barBg.set_camera', {instanceArg('camHUD')})
        scaleObject('barBg', 0.5 ,0.5)
        addLuaSprite('barBg')
    
        makeLuaSprite('oppBar', 'healthbar/Bar_1px', 73.5, 619.5)
        callMethod('oppBar.set_camera', {instanceArg('camHUD')})
        setProperty('oppBar.color', getColorFromHex('8A0101'))
        scaleObject('oppBar', 0.1, 0.2)
        addLuaSprite('oppBar')
    
        makeLuaSprite('plrBar', 'healthbar/Bar_1px', 432.5, 619.5)
        callMethod('plrBar.set_camera', {instanceArg('camHUD')})
        scaleObject('plrBar', 0.1, 0.2)
        addLuaSprite('plrBar')
    
        makeLuaSprite('healthBarBg', 'healthbar/Silly_healthbar', 0, 480)
        callMethod('healthBarBg.set_camera', {instanceArg('camHUD')})
        scaleObject('healthBarBg', 0.5 ,0.5)
        addLuaSprite('healthBarBg')


        makeFlxAnimateSprite('illMake', getProperty('dadGroup.x')+777, getProperty('dadGroup.y')+294)
        loadAnimateAtlas('illMake', 'lyric')
        addAnimationBySymbol('illMake', 'anim', 'story_of_yourtalebilly')
        addLuaSprite('illMake', true)
        setProperty('illMake.visible', false)
        setObjectOrder('illMake', getObjectOrder('dadGroup'))

        if shadersEnabled then
            initLuaShader('blue')
    
            makeLuaSprite('daShader')
            makeGraphic('daShader', screenWidth, screenHeight)
            setSpriteShader('daShader', 'blue')
    
            addHaxeLibrary("ShaderFilter", "openfl.filters")
            addHaxeLibrary('ColorSwap', 'gameObjects.shader')
            runHaxeCode([[
                game.camGame.setFilters([new ShaderFilter(game.getLuaObject("daShader").shader)]);
                game.camHUD.setFilters([new ShaderFilter(game.getLuaObject("daShader").shader)]);
            ]])
        end

    elseif songName == 'loony-lunchly' then

        setProperty('iconP1.visible', false)
        setProperty('iconP2.visible', false)

    end
       

    --mirror flash

    makeLuaSprite('whiteFlash')
    makeGraphic('whiteFlash', 3840, 2160, 'FFFFFF')
    addLuaSprite('whiteFlash',false)
    setProperty('whiteFlash.alpha',0)
    callMethod('whiteFlash.set_camera', {instanceArg('camGame')})
    screenCenter('whiteFlash', 'xy')
    setObjectOrder('whiteFlash', getObjectOrder('mirror') + 1)

    --lyrics

    makeLuaText('lyricsOg', 'I\'LL MAKE', screenWidth, 0, 665)
    setTextFont('lyricsOg', 'vcr.ttf')
    setTextColor('lyricsOg', 'cfa92d')
    setTextSize('lyricsOg', 48)
    addLuaText('lyricsOg')
    callMethod('lyricsOg.set_camera', {instanceArg('camHUD')})

    makeLuaText('lyric', '', screenWidth, 0, downscroll and 5 or 625)
    addLuaText('lyric')
    setTextSize('lyric', 40)
    setTextColor('lyric', '4863A0')


    blehX = getPropertyFromGroup('strumLineNotes', 4, 'x')

    --score

    setProperty('scoreTxt.x', -550)
    setProperty('scoreTxt.y', 200)

    --timebar

    
    setProperty('timeBar.x', 950) 
    setProperty('timeBar.y', 1)  

    setProperty('timeBar.scale.y', 0.5) 
    setProperty('timeBar.scale.x', 0.5)
    setObjectOrder('timeBar', 100) 

    setProperty('timeTxt.x', getProperty('timeBar.x') - 0)
    setProperty('timeTxt.y', getProperty('timeBar.y') + 10)

    --cred

    makeLuaSprite('l', currentSongName .. 'cred', 0, 0)
    addLuaSprite('l', false)
    scaleObject('l', 0.7, 0.7)
    screenCenter('l', 'xy')
    callMethod('l.set_camera', {instanceArg('camHUD')})
    setProperty('l.alpha', 0)
end

function onSongStart()

    setObjectOrder('black', 0.01)

    if luaTextExists('lyricsOg') then setTextString('lyricsOg', '') end

    timeDiff = getTextSize('timeTxt')/4
    timeDiff = -timeDiff
end




---
--- @param membersIndex int
--- @param noteData int
--- @param noteType string
--- @param isSustainNote bool
---

function opponentNoteHit(id, data, typr, isSustain)
    if getProperty('health') >= 0.1 and not isSustain then
        addProperty('health', getPropertyFromGroup('notes', id, 'hitHealth')*-0.5)
    end
end

local camValue = {
    ['boyfriend'] = 0.5,
    ['dad'] = 0.625
}

local disableMoveCamera = false

function onMoveCamera(character)
    if not disableMoveCamera then
        setProperty('defaultCamZoom', camValue[character] or getProperty('defaultCamZoom'))
    end
end

local start = false
local daLyrics = false
local daTweening = false
function onEvent(name, val1, val2)
    if name == 'ill make' then
        if val1 == 'hurt' and getProperty('health') > 0.5 then
            addProperty('health', -0.05)
        end

        if val1 == 'zoomin' then
            setProperty('defaultCamZoom',getProperty('defaultCamZoom')+val2)
        end

        if val1 == 'anim' then
            setProperty('illMake.visible', true)
            setProperty('dadGroup.visible', false)
            setObjectOrder('illMake', getObjectOrder('boyfriendGroup') - 1)
            playAnim('illMake', 'anim')
            daLyrics = true
        end

        if val1 == 'switch icon' or val1 == 'icon switch' then
            if val2 ~= '' and tonumber(val2) ~= nil then
                iconIndex = val2
            else
                iconIndex = iconIndex + 1
            end
            iconIndex = (iconIndex - 1) % 5 + 1
            playAnim('sillyicon', 'icon'..iconIndex, true)
        end

        if val1 == 'setZoom' then
            setProperty('defaultCamZoom', val2)
            disableMoveCamera = true
        end

        if val1 == 'zoomdone' then
            disableMoveCamera = false
        end

        if val1 == 'hideBar' then
            if val2 == 'up' or val2 == 'both' then
                setProperty('barUp.visible', false)
            end
            if val2 == 'down' or val2 == 'both' then
                setProperty('barDown.visible', false)
            end
        end

        if val1 == 'showBar' then
            if val2 == 'up' or val2 == 'both' then
                setProperty('barUp.visible', true)
            end
            if val2 == 'down' or val2 == 'both' then
                setProperty('barDown.visible', true)
            end
        end

        if val1 == 'preLyrics' then
            for n = 4, 7 do
                noteTweenAlpha('noteAlpha'..n, n, 0, 1.5, 'quadOut')
            end
            doTweenAlpha('healthbarbgGone', 'healthBarBg', 0, 1.5, 'quadOut')
            doTweenAlpha('oppBarGone', 'oppBar', 0, 1.5, 'quadOut')
            doTweenAlpha('plrBarGone', 'plrBar', 0, 1.5, 'quadOut')
            doTweenAlpha('barBgGone', 'barBg', 0, 1.5, 'quadOut')
            doTweenAlpha('iconP1Gone', 'iconP1', 0, 1.5, 'quadOut')
            doTweenAlpha('iconP2Gone', 'iconP2', 0, 1.5, 'quadOut')
            doTweenAlpha('timeTxtGone', 'timeTxt', 0, 1.5, 'quadOut')
            doTweenAlpha('scoreTxtGone', 'scoreTxt', 0, 1.5, 'quadOut')
            doTweenAlpha('timeBarGone', 'timeBar', 0, 1.5, 'quadOut')
        end

        if val1 == 'hud show' then
            for n = 4, 7 do
                noteTweenAlpha('noteAlpha'..n, n, 1, 0.25, 'quadOut')
            end
            setProperty('illMake.visible', false)
            setProperty('dadGroup.visible', true)

            lyricsSettings.centerMidpoint = false
        end

        if val1 == 'bluShader' then
            setProperty('camGame.filtersEnabled', true)
            setProperty('camHUD.filtersEnabled', true)

            lyricsSettings.centerMidpoint = false
            lyricsSettings.ignoreBoth = true
        end

        if val1 == 'arrowMiddle' then
            for n = 4, 7 do
                noteTweenX('x-strum'..n, n, 429.5+(112*(n-4)), 0.5, 'linear')
            end
        end
        
        if val1 == 'arrowDefault' then
            cameraFlash('camGame', '000000', 0.25);
            if not middlescroll then
                for n = 4, 7 do
                    noteTweenX('x-strum'..n, n, blehX+(112*(n-4)), 1, 'quadOut')
                end
            end
        end

        if val1 == 'mirror break' then
            loadGraphic('mirror', 'background/silly-mirrors/broken_mirror')
            playSound('mirror_break', 1)
            setProperty('whiteFlash.alpha', 1)
            doTweenAlpha('flashFadeout','whiteFlash', 0, 1)
            triggerEvent('Screen Shake', '0.25,0.01', '0,0')
        end

        if val1 == 'byebye' then
            setProperty('camGame.visible', false)
            for n = 4, 7 do
                noteTweenAlpha('noteBye'..n, n, 0, 4, 'quadIn')
            end
        end

        if val1 == 'extendBarDown' then
            if not downscroll then
                local split = stringSplit(val2, ', ')
                split[1] = (split[1] == '' and nil or split[1])
                split[2] = (split[2] == '' and nil or split[2])
                local secLength = tonumber(split[1]) or 0.5
                local easingStyle = split[2] or 'quadOut'
                doTweenY('barDownExtend', 'barDown', -(773-720)*getProperty('barDown.scale.y'), secLength, easingStyle)
            end    
        end

        if val1 == 'retractBarDown' then
            if not downscroll then
                local split = stringSplit(val2, ', ')
                local secLength = tonumber(split[1]) or 0.5
                local easingStyle = split[2] or 'quadOut'

                doTweenY('barDownRetract', 'barDown', 0, secLength, easingStyle)
            end
        end
        
        if val1 == 'transRecd' then
            setProperty('recDLyricsbox.visible', true)
            setProperty('recDLyricsbox.alpha', val2 == 'fadein' and 0 or 1)
            doTweenAlpha('recd'..val2..'lol', 'recDLyricsbox', val2 == 'fadein' and 1 or 0, 1.387, 'quadOut')

            stopYSetBar = true
            if not downscroll then
                doTweenY('healthbarthingy'..val2, 'healthBarBg', val2 == 'fadein' and getProperty('recDLyricsbox.y')+340 or getProperty('barDown.y')+420, 1.387, 'quadOut')
            else
                for n = 4, 7 do
                    noteTweenY('noteY'..n, n, getProperty('barDown.y')+(val2 == 'fadein' and 493 or 573), 1.387, 'quadOut')
                end
                doTweenY('timeBarTween'..val2, 'timeBar', getProperty('barDown.y')+(val2 == 'fadein' and 518+50 or 623), 1.387, 'quadOut')
            end

            daTweening = true
            setProperty('tweenRelMidY.x', lyricsSettings.relativeMidpointY)
            doTweenX('relMidYTween', 'tweenRelMidY', val2 == 'fadein' and 680*getProperty('barDown.scale.y') or 687.5*getProperty('barDown.scale.y'), 1.387, 'quadOut')
        end
            
        if val1 == 'txt' then
            setTextString('lyricsOg', val2)
        end
        if not getPropertyFromClass('backend.ClientPrefs', 'data.loadingshit') then
            if val1 == 'badapplelol' then
                if val2 == 'a' then
                    for _, elem in ipairs(bgElements) do
                        if getProperty(elem) then
                            doTweenAlpha(elem .. 'FadeOut', elem, 0, 0.2, 'linear')
                        end
                    end
                    doTweenAlpha('whiteBgFadeIn', 'white_bg', 1, 0.2, 'linear')
                    doTweenColor('boyfriendToBlack', 'boyfriend', '000000', 0.2, 'linear')
                    doTweenColor('dadToBlack', 'dad', '000000', 0.2, 'linear')
                    doTweenColor('gfToBlack', 'gf', '000000', 0.2, 'linear')
    
                elseif val2 == 'b' then 
    
                    for _, elem in ipairs(bgElements) do
                        if getProperty(elem) then
                            doTweenAlpha(elem .. 'FadeIn', elem, 1, 0.2, 'linear')  -- Fade in pour chaque élément de fond
                        end
                    end
                    
                    doTweenColor('boyfriendToWhite', 'boyfriend', 'FFFFFF', 0.2, 'linear')
                    doTweenColor('dadToWhite', 'dad', 'FFFFFF', 0.2, 'linear')
                    doTweenColor('gfToWhite', 'gf', 'FFFFFF', 0.2, 'linear')
                end
            end
        end

        if val1 == 'Lyrics' then
            setTextString('lyric', val2)
        end

        if val1 == "FADE" then
            if val2 == "true" then  
                doTweenAlpha('fadeTransition', 'camGame', 0, 0.2, 'linear')
            elseif val2 == "false" then
                doTweenAlpha('fadeTransition', 'camGame', 1, 0.2, 'linear')
            end
        end
    end
end

function fadeOutTexts()
    doTweenAlpha('scoreFade', 'scoreText', 0, 1, 'linear')
    doTweenAlpha('missFade', 'missText', 0, 1, 'linear')
    doTweenAlpha('ratingFade', 'ratingText', 0, 1, 'linear')
    doTweenAlpha('diffFade', 'diffText', 0, 1, 'linear')
end

function fadeinTexts()
    doTweenAlpha('scoreFade', 'scoreText', 1, 1, 'linear')
    doTweenAlpha('missFade', 'missText', 1, 1, 'linear')
    doTweenAlpha('ratingFade', 'ratingText', 1, 1, 'linear')
    doTweenAlpha('diffFade', 'diffText', 1, 1, 'linear')
end

function onSectionHit()
    if (curSection == 0 or curSection == 1) and (curStage == 'silly mirror' or curStage == 'loony lunchly') then
        setProperty('camHUD.visible', false)
        setProperty('camGame.visible', false)
    else
        setProperty('camHUD.visible', true)
        setProperty('camGame.visible', true)
    end
end


function onStepHit()
    if (curStage == 'silly mirror' or curStage == 'loony lunchly') then
        if curStep == 121 then
            setObjectCamera('black', 'camOther')
            setProperty('black.alpha', 1)
        elseif curStep == 127 then
            doTweenAlpha('blak fade', 'black', 0, 0.5, 'linear')
        end

        if curStep == 3336 then
            setObjectCamera('black', 'camHUD')
        elseif curStep == 3481 then
            doTweenAlpha('camgam', 'camGame', 0, 0.5, 'linear')
        elseif curStep == 3500 then
            setProperty('camGame.alpha', 1)
        end

        if curStep == 3888 then
            doTweenAlpha('blak fade', 'black', 0, 0.5, 'linear')
        end
    end

    if songName == 'Silly Billy' and not getPropertyFromClass('backend.ClientPrefs', 'data.loadingshit') then
        if curStep == 2070 then
            removeLuaSprite('white_bg', true)
        end
    end

    if curStep == 192 then
        setProperty('showRating', false);
        setProperty('showComboNum', false);
        doTweenAlpha('fadeIn', 'l', 1, 1, 'linear')
    elseif curStep == 256 then
        doTweenAlpha('fadeOut', 'l', 0, 0.5, 'linear')
        setProperty('showRating', true);
        setProperty('showComboNum', true);
    end
end

function onTweenCompleted(tag, vars)
    if tag == 'recdfadeinlol' then
        triggerEvent('silly billy', 'recdLyrics', 'show')
        stopYSetBar = false
    elseif tag == 'recdfadeoutlol' then
        triggerEvent('silly billy', 'recdLyrics', 'hide')
        stopYSetBar = false
    elseif tag == 'relMidYTween' then
        daTweening = false
    end
    if tag == '2' then
        removeLuaSprite('2', true)
    end
    if tag == '1' then
        removeLuaSprite('1', true)
    end

    if tag == '0' then
        removeLuaSprite('0', true)
    end
end

function onUpdateScore()
    if difficulty == 0 then
        if getProperty('health') < 0.5 then
            setProperty('health', 0.5)
        end
    elseif difficulty == 2 then
        if getProperty('songMisses') > 0 then
            setProperty('health', 0);
        end
    end
end

function onUpdatePost(elapsed)

    local health = getProperty('health')
    setProperty('countdownReady.visible', false)
    setProperty('countdownSet.visible', false)
    setProperty('countdownGo.visible', false)

    lyricsSettings.absoluteMidpointY = getProperty(lyricsSettings.spriteFollower .. '.y')+lyricsSettings.relativeMidpointY




    local healthSizeBf = math.floor((315 * health/1.965))
    local healthSizeOpponent = math.floor((315 * health/1.965))

    if healthSizeBf <= 1 then healthSizeBf = 1 end
    if healthSizeOpponent >= 319 then healthSizeOpponent = 319 end
    
    scaleObject('plrBar', healthSizeBf, 0.2)
    scaleObject('oppBar', 320-healthSizeOpponent, 0.2)

    if not stopYSetBar then
        setProperty('healthBarBg.y', downscroll and -80 or 480)
    end

    
    setProperty('barBg.x', getProperty('healthBarBg.x'))
    setProperty('barBg.y', getProperty('healthBarBg.y'))

   
    setProperty('plrBar.x', getProperty('healthBarBg.x')+432.5)
    setProperty('plrBar.y', getProperty('healthBarBg.y')+139.5)

    
    setProperty('oppBar.x', getProperty('plrBar.x')-getProperty('oppBar.scale.x'))
    setProperty('oppBar.y', getProperty('plrBar.y'))

    
    setProperty('iconP1.x', getProperty('healthBarBg.x')+400)
    setProperty('iconP1.y', getProperty('healthBarBg.y')+70)
    setProperty('iconP1.flipX', true)

    
    setProperty('iconP2.x',getProperty('iconP1.x')-135)
    setProperty('iconP2.y',getProperty('iconP1.y'))
    setProperty('iconP2.visible', dadName == 'evilLookalike' or dadName == 'transLookalike' or dadName == 'transLookalike2' or dadName == 'bf-lookalike')
    setProperty('iconP2.visible', not getProperty('iconP2.visible'))

    setShaderFloat('daShader','hue','1.3')
    setShaderFloat('daShader','pix','0.00001')




    if daTweening then
        lyricsSettings.relativeMidpointY = getProperty('tweenRelMidY.x')
    end

    --warning screen (kinda)

    if not getPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt') then
        if keyboardJustPressed ('ENTER') then
            doTweenAlpha('fadeOutWarning', 'warning', 0, 1, 'linear')
            setPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt', true)
            setPropertyFromClass('backend.ClientPrefs', 'data.flashing', true)
            runTimer('removeWarning', 1)

        elseif keyboardJustPressed ('SHIFT') then
            doTweenAlpha('fadeOutWarning', 'warning', 0, 1, 'linear')
            setPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt', true)
            setPropertyFromClass('backend.ClientPrefs', 'data.flashing', false)
            runTimer('removeWarning', 1)
        end
    end
end

function onTimerCompleted(tag)
    if tag == 'removeWarning' then
        restartSong()
        removeLuaText('warning', true)
    end
end

function onBeatHit()
    scaleObject('iconP1', 1,1)     
    scaleObject('iconP2', 1,1)
end

function onDestroy()
    setPropertyFromClass("openfl.Lib", "application.window.title", "SILLY BILLY REMASTERED");
end