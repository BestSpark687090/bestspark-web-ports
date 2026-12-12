local stage2 = {
    name = 'animatedEvilSchool',
    idleAnim = 'background 2 instance',
    frameRate = 24, 
    scale = 13.2,
    order = 1,
    x = 50, 
    y = 0, 
}

local originalStageUI = nil

local toggleCloudFade = true
local cloudAlpha = getProperty('Silly_clouds.alpha')


local changeStageStep = 2320 
local revertStageStep = 2448 


local currentStage = 1


function onCreatePost()
    
    local prefix = 'background/silly-mirrors/'
    local shared = 'background/shared/'

    local sprites = {
        mirror = {prefix..'silly_mirror', 0, 0, false},
        Silly_clouds = {shared..'Silly_clouds', 0, 0, true},
        vignette = {shared..'vignette', 0, 0, true}
    }
    
    sprites.floor = {shared..'Silly_floor', 0, 0, false}
    sprites.pillar1 = {shared..'Silly_pillars1', 0, 0, false}
    sprites.pillar2 = {shared..'Silly_pillars2', 0, 0, true}

    precacheImage('background/silly-mirrors/broken_mirror')

    for name, data in pairs(sprites) do
        precacheImage(data[1])
        makeLuaSprite(name, data[1], data[2], data[3])
        addLuaSprite(name, data[4])
    end

    originalStageUI = getPropertyFromClass('states.PlayState', 'stageUI')

    if not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        makeAnimatedLuaSprite('monika', 'pixelmonika', 3350, 3350)
        addAnimationByPrefix('monika', 'idle', 'Monika_Neutral_gif', stage2.frameRate, true)
        addLuaSprite('monika', true)
        scaleObject('monika', 0.4, 0.4)
        setProperty('monika.alpha', 0.5)
    
        makeAnimatedLuaSprite('stageSprite2', stage2.name, stage2.x, stage2.y)
        addAnimationByPrefix('stageSprite2', 'idle', stage2.idleAnim, stage2.frameRate, true)
        objectPlayAnimation('stageSprite2', 'idle', true)
        setScrollFactor('stageSprite2', 1, 1)
        scaleObject('stageSprite2', stage2.scale, stage2.scale)
        setProperty('stageSprite2.antialiasing', false);
        addLuaSprite('stageSprite2', false)
        setObjectOrder('stageSprite2', stage2.order)
    end

    scaleObject('Silly_clouds', 2, 2)
    scaleObject('vignette', screenWidth/1280, 1)
    callMethod('vignette.set_camera', {instanceArg('camHUD')})

    setObjectOrder('mirror', 1)

    setObjectOrder('floor', getObjectOrder('mirror') + 1)
    setObjectOrder('pillar1', getObjectOrder('floor') + 1)
    setObjectOrder('Silly_clouds', getObjectOrder('pillar1') + 1)

    setObjectOrder('dadGroup', getObjectOrder('Silly_clouds') + 2)
    setObjectOrder('boyfriendGroup', getObjectOrder('Silly_clouds') + 5)
    setObjectOrder('pillar2', getObjectOrder('boyfriendGroup') + 5)


    if getPropertyFromClass('backend.ClientPrefs', 'data.opponentStrums') then
        runHaxeCode([[
            for (strum in game.opponentStrums) {
                strum.cameras = [game.camGame];
                strum.scrollFactor.set(1, 1);
                strum.scale.x = 1;
                strum.scale.y = 1;
            }
            
            for (note in game.unspawnNotes) {
                if (!note.mustPress) {
                    note.cameras = [game.camGame];
                    note.scrollFactor.set(1, 1);
                    note.scale.x = 1;
                    note.scale.y = 1;
                    if (note.isSustainNote) {
                        note.scale.y = 2.5;
                    }
                }
            }
            ]])
    
    
        for n = 0, 3 do
            setPropertyFromGroup('strumLineNotes', n, 'x', getProperty('mirror.x')+790+225*n)
            setPropertyFromGroup('strumLineNotes', n, 'y', getProperty('mirror.y')+(downscroll and 1125 or 575))
            setPropertyFromGroup('strumLineNotes', n, 'alpha', 0.5)
        end
        callMethod('remove', {instanceArg('noteGroup')})
        callMethod('insert', {getObjectOrder('mirror') + 1, instanceArg('noteGroup')})
    else   
        for i=0,3 do
            noteTweenAlpha(i+16, i, 0, 1, 'QuadOut')
        end
    end
end

function onStepHit() 
    if curStep == 2312 and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        doTweenAlpha('fadeTransition', 'camGame', 0, 0.2, 'linear')
    elseif curStep == 2321 and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        doTweenAlpha('fadeTransition', 'camGame', 1, 0.2, 'linear')
    end
    if curStep == changeStageStep and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        currentStage = 2
        if not getPropertyFromClass('backend.ClientPrefs', 'data.nopixel') then
            setPropertyFromClass('states.PlayState', 'stageUI', 'pixel')
            for i = 0, getProperty('unspawnNotes.length') - 1 do
                if getPropertyFromGroup('unspawnNotes', i, 'mustPress') then
                    setProperty('unspawnNotes['..i..'].scale.y', 35)
                    callMethod('unspawnNotes['..i..'].reloadNote')
                end
            end
            for i = 4, 7 do
                callMethod('strumLineNotes.members['..i..'].reloadNote', {''})
            end
        end
        triggerEvent('Change Character', 'dad', 'lookalike')  
        triggerEvent('Change Character', 'bf', 'bf-pixel')  
        setPropertyFromClass('substates.GameOverSubstate', 'characterName', 'bf-pixel-dead')
        setPropertyFromClass('substates.GameOverSubstate', 'deathSoundName', 'fnf_loss_sfx-pixel')
        setPropertyFromClass('substates.GameOverSubstate', 'loopSoundName', 'gameOver-pixel')
        setPropertyFromClass('substates.GameOverSubstate', 'endSoundName', 'gameOverEnd-pixel')
        setProperty('boyfriend.scale.x', 12)
        setProperty('boyfriend.scale.y', 12)
        setProperty('dad.scale.x', 7)
        setProperty('dad.scale.y', 7)
        setProperty('boyfriend.x', 4000)
        setProperty('boyfriend.y', 3500)
        setProperty('dad.x', 2500)
        setProperty('dad.y', 3100)
    elseif curStep == revertStageStep and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        currentStage = 1
        triggerEvent('Change Character', 'dad', 'evilLookalike')
        triggerEvent('Change Character', 'bf', 'bfurself')
        setPropertyFromClass('substates.GameOverSubstate', 'characterName', 'dead-bf-back')
        setPropertyFromClass('substates.GameOverSubstate', 'deathSoundName', 'fnf_loss_sfx')
		setPropertyFromClass('substates.GameOverSubstate', 'loopSoundName', 'gameOver')
		setPropertyFromClass('substates.GameOverSubstate', 'endSoundName', 'gameOverEnd')
        setProperty('boyfriend.x', 1610)
        setProperty('boyfriend.y', 1090)
        setProperty('dad.x', 910)
        setProperty('dad.y', 660)
        if not getPropertyFromClass('backend.ClientPrefs', 'data.nopixel') then
            setPropertyFromClass('states.PlayState', 'stageUI', originalStageUI)
            for i = 0, getProperty('unspawnNotes.length') - 1 do
                if getPropertyFromGroup('unspawnNotes', i, 'mustPress') then
                    setProperty('unspawnNotes['..i..'].scale.y', 3.3)
                    if getProperty('unspawnNotes['..i..'].animation.name'):find('holdend') then
                        setProperty('unspawnNotes['..i..'].scale.y', 1)
                    end
                    callMethod('unspawnNotes['..i..'].reloadNote')
                    setPropertyFromGroup('unspawnNotes', i, 'antialiasing', true)
                end
            end
            for i = 4, 7 do
                callMethod('strumLineNotes.members['..i..'].reloadNote', {''})
            end
        end
    elseif curStep == 2442 and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        doTweenAlpha('fadeTransition', 'camGame', 0, 0.2, 'linear')
    elseif curStep == 2450 and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        doTweenAlpha('fadeTransition', 'camGame', 1, 0.2, 'linear')
    elseif curStep == 2465 and not getPropertyFromClass('backend.ClientPrefs', 'data.nopixelstage') then
        removeLuaSprite(stage2, true)
        removeLuaSprite('monika', true)
        runHaxeCode([[
			Paths.clearUnusedMemory();
		]])
    elseif curStep == 3550 then
        setProperty('mirror.alpha', 0) 
        setProperty('floor.alpha', 0)
        setProperty('pillar1.alpha', 0)
        setProperty('pillar2.alpha', 0)
        setProperty('dad.alpha', 0)
        makeLuaSprite('light', 'light above', 900, 750)
        addLuaSprite('light', true)  
        setObjectOrder('light', 100)    
        toggleCloudFade = false
        setProperty('Silly_clouds.alpha', 0)
        setProperty('Silly_clouds.visible', false)
        for i=0,3 do
            noteTweenAlpha(i+16, i, 0, 1, 'QuadOut')
        end
    elseif curStep == 3850 then
        setProperty('mirror.alpha', 1) 
        setProperty('floor.alpha', 1)
        setProperty('pillar1.alpha', 1)
        setProperty('pillar2.alpha', 1)
        setProperty('dad.alpha', 1)
        removeLuaSprite('light', true)
        triggerEvent('Change Character', 'bf', 'bfurself')   
        toggleCloudFade = true
        setProperty('Silly_clouds.alpha', 1)
        setProperty('Silly_clouds.visible', true)
        for i=0,3 do
            noteTweenAlpha(i+16, i, 0.5, 1, 'QuadOut')
        end
    elseif curStep == 1409 and not downscroll then
        for i = 0, 3 do 
            noteTweenY('OpponentStrum' .. i, i, getPropertyFromClass('flixel.FlxG', 'height') + 120, 1, 'linear')
        end
    elseif curStep == 2048 and not downscroll then
        for i = 0, 3 do 
            noteTweenY('OpponentStrum' .. i, i, getPropertyFromClass('flixel.FlxG', 'height') - 120, 1, 'linear')
        end
    elseif curStep == 4181 then
        setProperty('black.alpha', 1)
    end
end

function onUpdate()
    if toggleCloudFade == true then
        local cloudAlpha = getProperty('Silly_clouds.alpha') -- Stockage dans une variable
        if cloudAlpha == 1 then
            doTweenAlpha('fadeOutClouds', 'Silly_clouds', 0, 4, 'linear')
        elseif cloudAlpha == 0 then
            doTweenAlpha('fadeInClouds', 'Silly_clouds', 1, 3, 'linear')
        end
    end
end