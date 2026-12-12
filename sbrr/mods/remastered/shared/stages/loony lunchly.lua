function onCreatePost()

    local prefix = 'background/silly-mirrors/'
    
    local shared = 'background/shared/'

    local loony = 'background/loony-lunchly/'

    local sprites = {
        mirror = {loony..'ksimirror', 0, 0, false},
        Silly_clouds = {shared..'Silly_clouds', 0, 0, true},
        beast = {loony..'mrbeast', 0, 0, true},
        dollar1 = {loony..'1DOLLARBEAST', 2000, 600, true},
        S = {loony..'we-can-scrap-the-S', 0, 0, true},
        
        vignette = {shared..'vignette', 0, 0, true}
    }
    
    sprites.floor = {shared..'Silly_floor', 0, 0, false}
    sprites.pillar1 = {shared..'Silly_pillars1', 0, 0, false}
    sprites.pillar2 = {shared..'Silly_pillars2', 0, 0, true}

    for name, data in pairs(sprites) do
        precacheImage(data[1])
        makeLuaSprite(name, data[1], data[2], data[3])
        addLuaSprite(name, data[4])
    end

    makeLuaSprite('black', 'Blak', 0, 0)
    precacheImage('black')
    addLuaSprite('black', false)
    setObjectOrder('black', 1)
    setObjectCamera('black', 'camHUD')
    setProperty('black.alpha', 0)



    setObjectOrder('mirror', 5)



    
    setObjectOrder('floor', 12)



    setProperty('beast.alpha', 0)



    makeAnimatedLuaSprite('mario', loony..'mario', 2300, 600)
    addAnimationByPrefix('mario', 'mario', 'mario', 10, true)
    addLuaSprite('mario', true)
    scaleObject('mario', 1, 1)
    setProperty('mario.alpha', 0)
    callMethod('mario.set_camera', {instanceArg('camGame')})


    
    setProperty('dollar1.alpha', 0)
    callMethod('dollar1.set_camera', {instanceArg('camGame')})



    setProperty('S.alpha', 0)



    makeLuaSprite('ice', loony..'IceBackground', 0, 0)
    addLuaSprite('ice', false)
    setProperty('ice.alpha', 0)



    makeLuaSprite('ice1', loony..'and they froze', 0, 0)
    addLuaSprite('ice1', false)
    setProperty('ice1.alpha', 0)


    makeLuaSprite('shop', loony..'shop', 0, 0)
    precacheImage('shop')
    addLuaSprite('shop', false)
    setProperty('shop.alpha', 0)
    scaleObject('shop', 0.5, 0.5)
    setObjectCamera('shop', 'camHUD')



    makeLuaSprite('pillar1', shared..'Silly_pillars1', 0, 0)
    addLuaSprite('pillar1', false)



    makeLuaSprite('pillar2', shared..'Silly_pillars2', 0, 0)
    addLuaSprite('pillar2', true)
    setObjectOrder('pillar2', 18)


    makeLuaSprite('yt', 'yt', 20, 20)
    addLuaSprite('yt', true)
    callMethod('yt.set_camera', {instanceArg('camHUD')})
    scaleObject('yt', 0.5, 0.5)



    makeLuaText('healthText', '100', 220, 0, 15)
    setTextSize('healthText', 30)
    addLuaText('healthText')
    setTextFont("healthText","viewers.ttf")



    makeLuaSprite('Silly_clouds', shared..'Silly_clouds',0,0)
    addLuaSprite('Silly_clouds', true)
    scaleObject('Silly_clouds', 2, 2)



    makeLuaSprite('Snow1', 'Snow1', 0, -720)
	addLuaSprite('Snow1', false)
	setProperty('Snow1.alpha', 0)
	callMethod('Snow1.set_camera', {instanceArg('camHUD')})
	setBlendMode('Snow1', 'add')



	makeLuaSprite('Snow2', 'Snow2', 0, -720)
	addLuaSprite('Snow2', false)
	setProperty('Snow2.alpha', 0)
	callMethod('Snow2.set_camera', {instanceArg('camHUD')})
	setBlendMode('Snow2', 'add')



	makeLuaSprite('Snow3', 'Snow3', 0, -720)
	addLuaSprite('Snow3', false)
	setProperty('Snow3.alpha', 0)
	callMethod('Snow3.set_camera', {instanceArg('camHUD')})
	setBlendMode('Snow3', 'add')



    setObjectOrder('ice', getObjectOrder('pillar1') + 20)
    setObjectOrder('ice1', getObjectOrder('ice') + 1)
    setObjectOrder('dadGroup', getObjectOrder('mirror') + 1)
    setObjectOrder('pillar1', getObjectOrder('floor') + 1)
    setObjectOrder('beast', getObjectOrder('pillar1') + 5)
    setObjectOrder('S', getObjectOrder('beast'))
    setObjectOrder('Silly_clouds', getObjectOrder('beast') - 1)
    setObjectOrder('boyfriendGroup', getObjectOrder('Silly_clouds') + 5)
    setObjectOrder('mario', getObjectOrder('mirror') + 15)


    makeLuaSprite('vignette', shared..'vignette', 0, 0)
    scaleObject('vignette', screenWidth/1280, 1)
    addLuaSprite('vignette')
    callMethod('vignette.set_camera', {instanceArg('camHUD')})



    for n = 0, 3 do

        setPropertyFromGroup('strumLineNotes', n, 'x', getProperty('mirror.x')+790+225*n)
        setPropertyFromGroup('strumLineNotes', n, 'y', getProperty('mirror.y')+(downscroll and 1125 or 575))

    end


    callMethod('remove', {instanceArg('noteGroup')})
    callMethod('insert', {getObjectOrder('floor') - 1, instanceArg('noteGroup')})
end

function onStepHit()
    if curStep == 1300 then
        setProperty('beast.alpha', 1)
        setProperty('boyfriendGroup.alpha', 0)
        setObjectOrder('dadGroup', getObjectOrder('beast') + 1)
        setObjectOrder('boyfriendGroup', 1)
    elseif curStep == 1460 then
        removeLuaSprite('beast', true)
        setProperty('S.alpha', 1)
        cameraFlash('camGame', 'FFFFFF', 1)
    elseif curStep == 2040 then
        doTweenAlpha('fadeInShop', 'shop', 1, 1, 'linear')
    elseif curStep == 2059 then
        setObjectOrder('boyfriendGroup', 30)
        setObjectOrder('dadGroup', getObjectOrder('mirror') + 1)
        cameraFlash('camGame', 'FFFFFF', 1)
        removeLuaSprite('shop', true)
        removeLuaSprite('S', true)
        setProperty('boyfriendGroup.alpha', 1)
        setObjectOrder('boyfriendGroup', getObjectOrder('Silly_clouds') + 1)
    elseif curStep == 2384 then
        doTweenAlpha('fadeInMario', 'mario', 1, 1, 'linear')
        doTweenAlpha('fadeIndollar', 'dollar1', 1, 1, 'linear')
    elseif curStep == 2448 then
        doTweenAlpha('fadeInMario', 'mario', 0, 1, 'linear')
        doTweenAlpha('fadeIndollar', 'dollar1', 0, 1, 'linear')
    elseif curStep == 3600 then
        triggerEvent('Change Character', 'dad', 'ksitoi')
        setObjectOrder('dadGroup', getObjectOrder('ice1') + 1)
        setProperty('ice.alpha', 1) 
        setProperty('ice1.alpha', 1)
        setObjectOrder('boyfriendGroup', getObjectOrder('mirror') - 5)
        removeLuaSprite('floor', true)
        removeLuaSprite('pillar1', true)
        removeLuaSprite('pillar2', true)
        removeLuaSprite('Silly_clouds', true)
    elseif curStep == 4177 then
        setProperty('black.alpha', 1)
    end
end

function onSpawnNote(id, data, type, isSustain, strumTime)
    if not getPropertyFromGroup('notes', 0, 'mustPress') then
        setPropertyFromGroup('notes', 0, 'multSpeed', 1.3)
    end
end

function onUpdatePost()
    local healthPercentage = math.floor(getProperty('health') * 10000)
    setTextString('healthText', tostring(healthPercentage))
end


function onUpdate()
    if curBeat == 675 then

        doTweenAlpha('fadeInSnow1', 'Snow1', 0.6, 1, 'linear')

        doTweenAlpha('fadeInSnow2', 'Snow2', 0.55, 1, 'linear')
        
        doTweenAlpha('fadeInSnow3', 'Snow3', 0.5, 1, 'linear')
    
        doTweenY('Snow1Move', 'Snow1', 0, 2, 'linear')

        doTweenY('Snow2Move', 'Snow2', 0, 3, 'linear')

        doTweenY('Snow3Move', 'Snow3', 0, 4.5, 'linear') 
    elseif curStep == 3375 or curStep == 4177 then
        setProperty('Snow1.alpha', 0)
        
        setProperty('Snow2.alpha', 0)

        setProperty('Snow3.alpha', 0)
    elseif curStep == 3887 then 
        setProperty('Snow1.alpha', 0.6)
        
        setProperty('Snow2.alpha', 0.55)

        setProperty('Snow3.alpha', 0.5)

    end

    noteTweenAlpha('dad0', 0, 0, 0.01, 'linear')
    noteTweenAlpha('dad1', 1, 0, 0.01, 'linear')
    noteTweenAlpha('dad2', 2, 0, 0.01, 'linear')
    noteTweenAlpha('dad3', 3, 0, 0.01, 'linear')
    for i = 0, 3 do
     setPropertyFromGroup('strumLineNotes', i, 'visible', false)
    end
    if getProperty('Silly_clouds.alpha') == 1 then
        doTweenAlpha('asdasdasdasdasdasdasdasdoz', 'Silly_clouds', 0, 4, 'linear')
    end
    if getProperty('Silly_clouds.alpha') == 0 then
        doTweenAlpha('asdasdasdasdasdasdasdasdoz', 'Silly_clouds', 1, 3, 'linear')
    end
end

function onTweenCompleted(tag)

	if tag == 'Snow1Move' then
		setProperty('Snow1.y', -720)
		doTweenY('Snow1Move', 'Snow1', 0, 2, 'linear')
	end

	if tag == 'Snow2Move' then
		setProperty('Snow2.y', -720)
		doTweenY('Snow2Move', 'Snow2', 0, 3, 'linear')
	end

	if tag == 'Snow3Move' then
		setProperty('Snow3.y', -720)
		doTweenY('Snow3Move', 'Snow3', 0, 4.5, 'linear')
	end

end

function onGameOver()
    if curStep > 1415 and curStep < 2060 then
        restartSong()
        os.execute("start https://www.youtube.com/watch?v=0LAxoDT_T2I&ab_channel=TAFCJGaming2004")
        runHaxeCode("Achievements.unlock('dieonmrbeast');")
        return Function_Stop
    else
        return
    end
end