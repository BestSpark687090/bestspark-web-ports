function onCreatePost()
    --debugPrint('test0')
    local prefix = 'background/silly-mirrors/'

    makeLuaSprite('mirror', prefix..'silly_mirror', 0, 0)
    precacheImage('background/silly-mirrors/broken_mirror')
    addLuaSprite('mirror', false)
    setObjectOrder('mirror', 5)
    makeLuaSprite('floor', prefix..'Silly_floor', 0, 0)
    addLuaSprite('floor', false)
    setObjectOrder('floor', 12)

    makeLuaSprite('pillar1', prefix..'Silly_pillars1', 0, 0)
    addLuaSprite('pillar1', false)
    setObjectOrder('pillar1', 13)

    makeLuaSprite('gun', prefix..'pico_gun', 0, 0)
    addLuaSprite('gun', true)
    setObjectOrder('gun', 13)
    setProperty('boyfriendGroup.alpha', 0)

    setObjectOrder('boyfriendGroup', 17)
    setObjectOrder('dadGroup', 16)

    makeLuaSprite('pillar2', prefix..'Silly_pillars2', 0, 0)
    addLuaSprite('pillar2', true)
    setObjectOrder('pillar2', 18)

    makeLuaSprite('Silly_clouds', prefix..'Silly_clouds',0,0)
    addLuaSprite('Silly_clouds', true)
    scaleObject('Silly_clouds', 2, 2)
    setObjectOrder('Silly_clouds', 14)

    makeLuaSprite('vignette', 'vignette', 0, 0)
        scaleObject('vignette', screenWidth/1280, 1)
        addLuaSprite('vignette')
        callMethod('vignette.set_camera', {instanceArg('camHUD')})


    runHaxeCode([[
		for (strum in game.opponentStrums)
		{
			strum.cameras = [game.camGame];
			strum.scrollFactor.set(1, 1);
			strum.scale.x = 1;
            strum.scale.y = 1;
		}
		for (note in game.unspawnNotes) 
		{
			if (!note.mustPress) {
				note.cameras = [game.camGame];
				note.scrollFactor.set(1, 1);
				note.scale.x = 1;
				note.scale.y = 1;
			if (note.isSustainNote) {
				note.scale.y = 2.5;
			} 
		}
		};
	]])
    for n = 0, 3 do
        setPropertyFromGroup('strumLineNotes', n, 'x', getProperty('mirror.x')+790+225*n)
        setPropertyFromGroup('strumLineNotes', n, 'y', getProperty('mirror.y')+(downscroll and 1125 or 575))
    end
    callMethod('remove', {instanceArg('noteGroup')})
    callMethod('insert', {getObjectOrder('floor') - 1, instanceArg('noteGroup')})
end

function onSongStart()
    for n=0,3 do
        noteTweenAlpha('note'..n, n, 0.5, 0.5, 'linear')
    end

    
end

function onSpawnNote(id, data, type, isSustain, strumTime)
    if not getPropertyFromGroup('notes', 0, 'mustPress') then
        setPropertyFromGroup('notes', 0, 'multSpeed', 1.3)
    end
end

--[[function onUpdatePost(elapsed)
    --callMethod('insert', {0, instanceArg('noteGroup')})
    setTextString('testText', 'x: '..getScreenPositionX('strumLineNotes.members[0]', 'hud')..'\ny: '..getScreenPositionY('strumLineNotes.members[0]', 'hud')..'\nNote group order: '..callMethod('members.indexOf', {instanceArg('noteGroup')}))
end]]

function onUpdate()
    if getProperty('Silly_clouds.alpha') == 1 then
        doTweenAlpha('asdasdasdasdasdasdasdasdoz', 'Silly_clouds', 0, 4, 'linear')
    end
    if getProperty('Silly_clouds.alpha') == 0 then
        doTweenAlpha('asdasdasdasdasdasdasdasdoz', 'Silly_clouds', 1, 3, 'linear')
    end
end