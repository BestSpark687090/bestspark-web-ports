local offsetX = -350
local offsetY = 0
local movedNotes = {}

function onCreate()

	makeLuaSprite('bg1', 'shop/bg1',  -1400, -575)
		scaleObject('bg1', 1.0, 1.0)
	addLuaSprite('bg1', false)
    setProperty('bg1.visible', true);
	
	makeLuaSprite('bg2', 'shop/bg2',  -1400, -575)
		scaleObject('bg2', 1.0, 1.0)
	addLuaSprite('bg2', false)
    setProperty('bg2.visible', true);
	
		makeLuaSprite('bg3', 'shop/bg3',  -1400, -575)
		scaleObject('bg3', 1.0, 1.0)
	addLuaSprite('bg3', false)
    setProperty('bg3.visible', true);
	
	makeAnimatedLuaSprite('bg5', 'shop/bg5', -100, -705)
		scaleObject('bg5', 1.0, 1.0)
	addAnimationByPrefix('bg5', 'bg5', 'idle', 32, true)
	addLuaSprite('bg5', false)
	setProperty('bg5.visible', true);
	
	makeLuaSprite('bg4', 'shop/bg4',  -1400, -575)
		scaleObject('bg4', 1.0, 1.0)
	addLuaSprite('bg4', false)
    setProperty('bg4.visible', true);
	
end

local strumX = {
    [0] = 120,
    [1] = 300,
    [2] = 860,
    [3] = 1040,
}

function onUpdatePost(elapsed)
    setProperty('health', 2)
end

function onCreatePost()
    setProperty('iconP1.visible', false)
    setProperty('iconP2.visible', false)
	setProperty('healthBar.visible', false)

    for i = 0, 3 do
        setPropertyFromGroup('opponentStrums', i, 'visible', false)
    end

    for i = 0, getProperty('notes.length') - 1 do
        if not getPropertyFromGroup('notes', i, 'mustPress') then
            setPropertyFromGroup('notes', i, 'visible', false)
        end
    end

    for i = 0, 3 do
        setPropertyFromGroup('playerStrums', i, 'x', strumX[i])
    end
end

function onUpdate(elapsed)
    for i = 0, getProperty('notes.length') - 1 do
        if getPropertyFromGroup('notes', i, 'mustPress') then
            local data = getPropertyFromGroup('notes', i, 'noteData')
            if strumX[data] then
                setPropertyFromGroup('notes', i, 'x', strumX[data])
            end
        end
    end

    if getProperty('health') < 0.1 then
        setProperty('health', 0.1)
    end
end