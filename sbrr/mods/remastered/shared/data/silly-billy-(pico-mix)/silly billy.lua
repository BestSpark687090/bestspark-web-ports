local song1 = 'u'
local song2 = 'Silly-Billy-(pico-mix)'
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

local function songCheck(songNme)
    if songNme == nil then songNme = songName end
    return songNme == song1 or songNme == song2
end

local function addProperty(property, value)
    setProperty(property, getProperty(property)+value)
end

local blehX = 0
function onCreatePost()
    if songCheck() then
        -- x - y = z
        -- y = z + x
        setProperty('camGame.filtersEnabled',false)
        setProperty('camHUD.filtersEnabled',false)
        setProperty('comboGroup.alpha', 0.25)


        makeLuaSprite('blackrrr')
        makeGraphic('blackrrr', screenWidth, screenHeight, '000000')
        callMethod('blackrrr.set_camera',{instanceArg('camOther')})
        addLuaSprite('blackrrr')
        --[[--debugPrint('pre')
        makeAnimatedLuaSprite('openCutscene', 'videos-xml/open mp4', 0, 0)
        --debugPrint(0)
        callMethod('openCutscene.set_camera',{instanceArg('camOther')})
        scaleObject('openCutscene', screenWidth/854, screenHeight/480)
        screenCenter('openCutscene', 'xy')

        --debugPrint(1)
        addAnimationByPrefix('openCutscene', 'vid', 'video', 334/11.098, false)
        --debugPrint(2)
        --objectPlayAnimation('openCutscene', 'vid')
        --debugPrint(3)
        addLuaSprite('openCutscene', true)
        --debugPrint('post')
        setProperty('openCutscene.alpha', 0)]]
        setProperty('introSoundsSuffix', '-muted')
        --screenCenter('vignette', 'xy')

        makeLuaSprite('barDown', 'special bars', 0, 0)
        scaleObject('barDown', screenWidth/1280, 1)
        addLuaSprite('barDown')
        callMethod('barDown.set_camera', {instanceArg('camHUD')})
        if songName == song1 then
            setProperty('barDown.y', -(773-720)*getProperty('barDown.scale.y'))
        end
        lyricsSettings.relativeMidpointY = 687.5*getProperty('barDown.scale.y') --690
        lyricsSettings.absoluteMidpointY = getProeprty('barDown.y')+lyricsSettings.relativeMidpointY
        --lyricsSettings.oppPos.y = lyricsSettings.absoluteMidpointY-24

        makeLuaSprite('barUp', 'special bars', 0, 0)
        scaleObject('barUp', screenWidth/1280, 1)
        setProperty('barUp.y', -(773-720)*getProperty('barUp.scale.y'))
        setProperty('barUp.flipY', true)
        addLuaSprite('barUp')
        callMethod('barUp.set_camera', {instanceArg('camHUD')})



        setProperty('healthBar.visible', false)

        makeLuaSprite('barBg', 'healthbar/what is even the point of this...', 0, 480)
        callMethod('barBg.set_camera', {instanceArg('camHUD')})
        scaleObject('barBg', 0.5 ,0.5)
        addLuaSprite('barBg')

        makeLuaSprite('oppBar', 'healthbar/Bar_1px-pico', 73.5, 619.5)
        callMethod('oppBar.set_camera', {instanceArg('camHUD')})
        setProperty('oppBar.color', getColorFromHex('8A0101'))
        scaleObject('oppBar', 0.1, 0.2)
        addLuaSprite('oppBar')

        makeLuaSprite('plrBar', 'healthbar/Bar_1px-pico', 432.5, 619.5)
        callMethod('plrBar.set_camera', {instanceArg('camHUD')})
        scaleObject('plrBar', 0.1, 0.2)
        addLuaSprite('plrBar')

        makeLuaSprite('healthBarBg', 'healthbar/Silly_healthbar-pico', 0, 480)
        callMethod('healthBarBg.set_camera', {instanceArg('camHUD')})
        scaleObject('healthBarBg', 0.5 ,0.5)
        addLuaSprite('healthBarBg')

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


        makeLuaSprite('2', 'ready', 250, 100)
        callMethod('2.set_camera', {instanceArg('camHUD')})
        addLuaSprite('2', true)
        setProperty('2.alpha', 0)
        setObjectOrder('2', 50)
        makeLuaSprite('1', 'set', 250, 100)
        callMethod('1.set_camera', {instanceArg('camHUD')})
        addLuaSprite('1', true)
        setProperty('1.alpha', 0)
        setObjectOrder('1', 55)
        makeLuaSprite('0', 'go', 250, 100)
        callMethod('0.set_camera', {instanceArg('camHUD')})
        addLuaSprite('0', true)
        setProperty('0.alpha', 0)
        setObjectOrder('0', 60)

        setProperty('scoreTxt.x',-250)
        setProperty('scoreTxt.y',697.5)


        

        --debugPrint(0)
        makeFlxAnimateSprite('illMake', getProperty('dadGroup.x')+777, getProperty('dadGroup.y')+294)
        --debugPrint(1)
        loadAnimateAtlas('illMake', 'lyric')
        --debugPrint(2)
        addAnimationBySymbol('illMake', 'anim', 'story_of_yourtalebilly')
        --debugPrint(3)
        addLuaSprite('illMake', true)
        --debugPrint(4)
        setProperty('illMake.visible', false)
        --debugPrint(5)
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

        makeLuaSprite('whiteFlash')
        makeGraphic('whiteFlash', 3840, 2160, 'FFFFFF')
        addLuaSprite('whiteFlash',false)
        setProperty('whiteFlash.alpha',0)
        callMethod('whiteFlash.set_camera', {instanceArg('camGame')})
        screenCenter('whiteFlash', 'xy')
        setObjectOrder('whiteFlash', 15)

        if song2 == songName then
            makeLuaText('lyricsOg', 'I\'LL MAKE', screenWidth, 0, 665)
            setTextFont('lyricsOg', 'Times New Roman.ttf')
            setTextColor('lyricsOg', 'cfa92d')
            setTextSize('lyricsOg', 48)
            addLuaText('lyricsOg')
            callMethod('lyricsOg.set_camera', {instanceArg('camHUD')})
        end

        if songName == song1 then
            makeLuaSprite('recDLyricsbox', 'recd lyricsbox offset', 0, 0)
            callMethod('recDLyricsbox.set_camera', {instanceArg('camHUD')})
            scaleObject('recDLyricsbox', screenWidth/1920, screenHeight/1080)
            setProperty('recDLyricsbox.antialiasing', false)
            setProperty('recDLyricsbox.visible', false)
            addLuaSprite('recDLyricsbox')
            setObjectOrder('recDLyricsbox', getObjectOrder('healthBarBg')-1)

            makeLuaText('plrLyrics', 'Boyfriend', screenWidth, 0, lyricsSettings.absoluteMidpointY+24)
            setTextSize('plrLyrics', 48)
            setTextFont('plrLyrics', 'Times New Roman.ttf')
            setTextColor('plrLyrics', '3f7cfa')
            setTextBorder('plrLyrics', 2, '000000')
            setObjectOrder('plrLyrics', getObjectOrder('recDLyricsbox')+1)
            addLuaText('plrLyrics')

            makeLuaText('dadLyrics', 'Opponent', screenWidth, 0, lyricsSettings.absoluteMidpointY-24)
            setTextSize('dadLyrics', 48)
            setTextFont('dadLyrics', 'Times New Roman.ttf')
            setTextColor('dadLyrics', 'cfa92d')
            setTextBorder('dadLyrics', 1, '000000')
            setObjectOrder('dadLyrics', getObjectOrder('recDLyricsbox')+1)
            addLuaText('dadLyrics')

            makeLuaText('bothLyrics', 'Both', screenWidth, 0, lyricsSettings.absoluteMidpointY)
            setTextSize('bothLyrics', 48)
            setTextFont('bothLyrics', 'Times New Roman.ttf')
            setTextColor('bothLyrics', 'ffffff')
            setTextBorder('bothLyrics', 1, '000000')
            setObjectOrder('bothLyrics', getObjectOrder('recDLyricsbox')+1)
            addLuaText('bothLyrics')

            makeLuaText('tweenRelMidY', '', screenWidth, 0, 0)
            setProperty('tweenRelMidY.visible', false)
            addLuaText('tweenRelMidY')
        end
        blehX = getPropertyFromGroup('strumLineNotes', 4, 'x')
    end
end

function onSongStart()
    if luaSpriteExists('blackrrr') then
        setProperty('blackrrr.visible', false)
        callMethod('blackrrr.set_camera',{instanceArg('camHUD')})
        setObjectOrder('blackrrr', 0)
    end
    if luaTextExists('lyricsOg') then setTextString('lyricsOg', '') end

    timeDiff = getTextSize('timeTxt')/4
    timeDiff = -timeDiff
    --debugPrint(timeDiff)
end

---
--- @param membersIndex int
--- @param noteData int
--- @param noteType string
--- @param isSustainNote bool
---
function opponentNoteHit(id, data, typr, isSustain)
    if songCheck() then
        if getProperty('health') >= 0.1 and not isSustain then
            addProperty('health', getPropertyFromGroup('notes', id, 'hitHealth')*-0.5)
        end
    end
end

local camValue = {
    ['boyfriend'] = 0.5,
    ['dad'] = 0.625
}
function onMoveCamera(character)
    if songCheck() then
        setProperty('defaultCamZoom', camValue[character] or getProperty('defaultCamZoom'))
    end
end

local start = false
local daLyrics = false
local daTweening = false
function onEvent(name, val1, val2)
    if name == 'ill make' and songCheck() then
        --[[if val1 == 'cutscene1' then
            if val2 == 'start' then
                --playAnim('openCutscene', 'vid')
                --setProperty('openCutscene.alpha', 1)
                --start = true
                startVideo('open', true)
                setObjectCamera('videoCutscene', 'hud')
                setObjectOrder('videoCutscene', 0)
                setProperty('inCutscene', false)
            elseif val2 == 'del' then
                removeLuaSprite('openCutscene', true)
            end
        end]]

        --[[EVENTS THAT OCCUR ON BOTH SONGS]]--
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
            if iconIndex > 5 then iconIndex = 1 end
            if iconIndex < 1 then iconIndex = 5 end
            playAnim('sillyicon', 'icon'..iconIndex, true)
        end

        if val1 == 'setZoom' then
            setProperty('defaultCamZoom', val2)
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

        if val1 == 'transition' then
            setProperty('blackrrr.visible', true)
            setProperty('blackrrr.alpha', 0)
            doTweenAlpha('fadeIn', 'blackrrr', 2, 1.125, 'quadOut')
        end

        if val1 == 'hideTrans' then
            setProperty('blackrrr.visible', false)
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
            --addLuaSprite('daShader', true)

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



        --[[EVENTS THAT OCCUR ON SILLY BILLY (with lyrics)]]--
        if songName == song2 then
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

            if val1 == 'recdLyrics' then
                if val2 == 'show' then
                    isRecd = true
                    setProperty('recDLyricsbox.visible', true)

                    setTextFont('plrLyrics', 'Soup of Justice.ttf')
                    setTextFont('dadLyrics', 'Soup of Justice.ttf')

                    setTextColor('dadLyrics', 'fcecf4')
                    setTextBorder('dadLyrics', 1, 'fb0d17')

                    setTextColor('plrLyrics', '6dfeff')
                    setTextBorder('plrLyrics', 1, '0081fc')

                    callMethod('recDLyricsbox.set_camera',{instanceArg('camOther')})
                    callMethod('dadLyrics.set_camera',{instanceArg('camOther')})
                    callMethod('plrLyrics.set_camera',{instanceArg('camOther')})
                elseif val2 == 'hide' then
                    isRecd = false
                    setProperty('recDLyricsbox.visible', false)

                    setTextFont('plrLyrics', 'Times New Roman.ttf')
                    setTextFont('dadLyrics', 'Times New Roman.ttf')

                    setTextColor('plrLyrics', '3f7cfa')
                    setTextBorder('plrLyrics', 2, '000000')

                    setTextColor('dadLyrics', 'cfa92d')
                    setTextBorder('dadLyrics', 1, '000000')

                    callMethod('recDLyricsbox.set_camera',{instanceArg('camHUD')})
                    callMethod('dadLyrics.set_camera',{instanceArg('camHUD')})
                    callMethod('plrLyrics.set_camera',{instanceArg('camHUD')})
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

            if val1 == 'count' then 
                if val2 == '2' then
                    setProperty('2.alpha', 1)
                    doTweenAlpha('2', '2', 0, 0.3, 'linear');
                end
                if val2 == '1' then
                    setProperty('1.alpha', 1)
                    doTweenAlpha('1', '1', 0, 0.3, 'linear');
                end
                if val2 == '0' then
                    setProperty('0.alpha', 1)
                    doTweenAlpha('0', '0', 0, 0.3, 'linear');
                end
            end
            
        if value1 == 'back' then
        end
            
            if stringStartsWith(val1, 'lyrics') then
                local stringer = stringSplit(val1, '|')
                local val2Up = string.upper(val2)
                if stringEndsWith(stringer[1], '-bf') or stringEndsWith(stringer[1], '-both') then
                    setTextString('plrLyrics', stringer[2] == 'caps' and val2Up or val2)
                end
                if stringEndsWith(stringer[1], '-dad') or stringEndsWith(stringer[1], '-both') then
                    setTextString('dadLyrics', stringer[2] == 'caps' and val2Up or val2)
                end
            end
        end




        --[[EVENTS THAT OCCUR ON OG SILLY BILLY]]--
        if songName == song2 then
            if val1 == 'txt' then
                setTextString('lyricsOg', val2)
            end
        end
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

function onUpdatePost(elapsed)
    if songCheck() then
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
            if songName == song1 then
                if not downscroll then
                    setProperty('healthBarBg.y', getProperty('barDown.y')+420)
                    if isRecd then
                        setProperty('healthBarBg.y', getProperty('recDLyricsbox.y')+340)
                    end
                else
                    for n = 4, 7 do
                        setPropertyFromGroup('strumLineNotes', n, 'y', getProperty('barDown.y')+(isRecd and 493 or 573))
                    end
                    setProperty('timeBar.x', 10)
                    setProperty('timeBar.y', getProperty('barDown.y')+(isRecd and 518+50 or 623))
                    setProperty('timeTxt.x', getProperty('timeBar.x'))
                    --setProperty('timeTxt.y', getProperty('timeBar.y')+timeDiff)
                end
            end
        end
        if downscroll and songName == song1 then
            setProperty('timeTxt.y', getProperty('timeBar.y')+timeDiff)
        end

        --debugPrint(1)
        setProperty('barBg.x', getProperty('healthBarBg.x'))
        setProperty('barBg.y', getProperty('healthBarBg.y'))

        --debugPrint(2)
        setProperty('plrBar.x', getProperty('healthBarBg.x')+432.5)
        setProperty('plrBar.y', getProperty('healthBarBg.y')+139.5)

        --debugPrint(3)
        setProperty('oppBar.x', getProperty('plrBar.x')-getProperty('oppBar.scale.x'))
        setProperty('oppBar.y', getProperty('plrBar.y'))

        --debugPrint(4)
        setProperty('iconP1.x', getProperty('healthBarBg.x')+400)
        setProperty('iconP1.y', getProperty('healthBarBg.y')+70)
        setProperty('iconP1.flipX', true)

        --debugPrint(5)
        setProperty('iconP2.x',getProperty('iconP1.x')-135)
        setProperty('iconP2.y',getProperty('iconP1.y'))
        setProperty('iconP2.visible', dadName == 'evilLookalike' or dadName == 'transLookalike' or dadName == 'transLookalike2' or dadName == 'bf-lookalike')
        setProperty('iconP2.visible', not getProperty('iconP2.visible'))

        setProperty('sillyicon.x', getProperty('iconP2.x'))
        setProperty('sillyicon.y', getProperty('iconP2.y'))
        setProperty('sillyicon.scale.x', getProperty('iconP2.scale.x')-0.1)
        setProperty('sillyicon.scale.y', getProperty('iconP2.scale.y')-0.1)
        setProperty('sillyicon.visible', not getProperty('iconP2.visible'))
        setProperty('sillyicon.alpha', getProperty('iconP2.alpha'))

        setProperty('scoreTxt.x', getProperty('healthBarBg.x')-250)
        setProperty('scoreTxt.y', getProperty('healthBarBg.y')+217.5)




        setShaderFloat('daShader','hue','1.3')
        setShaderFloat('daShader','pix','0.00001')

        --[[if daLyrics and getProperty('illMake.animation.curAnim.finished') then
            setProperty('illMake.visible', false)
            setProperty('dadGroup.visible', true)
        end]]




        if songName == song1 then
            setProperty('plrLyrics.x', lyricsSettings.plrPos.x)
            setProperty('dadLyrics.x', lyricsSettings.oppPos.x)
            setProperty('plrLyrics.visible', true)
            setProperty('dadLyrics.visible', true)
            setProperty('bothLyrics.visible', false)
            if lyricsSettings.centerMidpoint then
                setProperty('plrLyrics.y', lyricsSettings.absoluteMidpointY+((mustHitSection and -1 or 1)*(getTextSize('plrLyrics')/2)))

                setProperty('dadLyrics.y', lyricsSettings.absoluteMidpointY+((mustHitSection and 1 or -1)*(getTextSize('dadLyrics')/2)))
            else
                setProperty('plrLyrics.y', lyricsSettings.plrPos.y)
                setProperty('dadLyrics.y', lyricsSettings.oppPos.y)
            end
            setProperty('bothLyrics.y', (getProperty('plrLyrics.y')+getProperty('dadLyrics.y'))/2)

            if getTextString('plrLyrics') == '' and lyricsSettings.centerMidpoint then
                setProperty('plrLyrics.visible', false)
                setProperty('dadLyrics.y', lyricsSettings.absoluteMidpointY)
            end
            if getTextString('dadLyrics') == '' and lyricsSettings.centerMidpoint then
                setProperty('dadLyrics.visible', false)
                setProperty('plrLyrics.y', lyricsSettings.absoluteMidpointY)
            end
            if getTextString('plrLyrics') == getTextString('dadLyrics') and not lyricsSettings.ignoreBoth then
                setProperty('plrLyrics.visible', false)
                setProperty('dadLyrics.visible', false)
                setProperty('bothLyrics.visible', true)
                setTextString('bothLyrics', getTextString('plrLyrics'))
            end


            if daTweening then
                lyricsSettings.relativeMidpointY = getProperty('tweenRelMidY.x')
            end
        end
    end
end

function onVideoFinished()
    setProperty('canPause', true)
end

function onBeatHit()
    scaleObject('iconP1', 1,1)     
    scaleObject('iconP2', 1,1)
end