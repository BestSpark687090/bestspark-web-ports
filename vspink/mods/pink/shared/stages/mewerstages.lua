function onCreate()

	makeLuaSprite('bg4', 'mewerstages/bg4',  -1350, -250)
		scaleObject('bg4', 0.95, 0.95)
	addLuaSprite('bg4', false)
    setProperty('bg4.visible', false);
	
	makeAnimatedLuaSprite('dummy', 'mewerstages/dummy', -1250, 550)
		scaleObject('dummy', 0.85, 0.85)
	addAnimationByPrefix('dummy', 'dummy', 'idle', 24, true)
	addLuaSprite('dummy', false)
	setProperty('dummy.visible', false);
	
	makeAnimatedLuaSprite('glow', 'mewerstages/glow', -1250, 500)
		scaleObject('glow', 0.85, 0.85)
	addAnimationByPrefix('glow', 'glow', 'idle', 24, true)
	addLuaSprite('glow', false)
	setProperty('glow.visible', false);
	
	makeLuaSprite('bg1', 'mewerstages/bg1', -1250, -120)
		scaleObject('bg1', 0.95, 0.95)
	addLuaSprite('bg1', false)
	setProperty('bg1.visible', false);
	
	makeAnimatedLuaSprite('speaker', 'mewerstages/speaker', 1150, 500)
		scaleObject('speaker', 0.85, 0.85)
	addAnimationByPrefix('speaker', 'speaker', 'idle', 24, true)
	addLuaSprite('speaker', false)
	setProperty('speaker.visible', false);
	
	makeAnimatedLuaSprite('speaker_mirror', 'mewerstages/speaker', -1350, 550)
		scaleObject('speaker_mirror', 0.85, 0.85)
    addAnimationByPrefix('speaker_mirror', 'speaker', 'idle', 24, true)
    setProperty('speaker_mirror.flipX', true)
	setProperty('speaker_mirror.visible', false);
		addLuaSprite('speaker_mirror', false)
		
	makeLuaSprite('lightning', 'mewerstages/lightning', 1250, -100)
		scaleObject('lightning', 1.0, 1.0)
	addLuaSprite('lightning', false)
	setProperty('lightning.visible', false);
	
	makeLuaSprite('lightning_mirror', 'mewerstages/lightning', -1550, -100)
		scaleObject('lightning_mirror', 1.0, 1.0)
	addLuaSprite('lightning_mirror', false)
    setProperty('lightning_mirror.flipX', true)
	setProperty('lightning_mirror.visible', false);
	
	makeLuaSprite('stage', 'mewerstages/stage', -1250, -200)
		scaleObject('stage', 0.90, 0.90)
	addLuaSprite('stage', false)
	
	makeAnimatedLuaSprite('flash', 'mewerstages/flash', -150, 200)
		scaleObject('flash', 1, 1)
	addAnimationByPrefix('flash', 'flash', 'flash', 24, true)
	addLuaSprite('flash', false)
	setProperty('flash.visible', false);
	
	makeAnimatedLuaSprite('flash_mirror', 'mewerstages/flash', -1425, 200)
		scaleObject('flash_mirror', 1, 1)
    addAnimationByPrefix('flash_mirror', 'flash', 'flash', 24, true)
	addLuaSprite('flash_mirror', false)
    setProperty('flash_mirror.flipX', true)
	setProperty('flash_mirror.visible', false);
	
	makeAnimatedLuaSprite('mewers', 'mewerstages/mewers', -300, -800)
    scaleObject('mewers', 0.85, 0.85)
    addAnimationByPrefix('mewers', 'mewers', 'idle', 24, true)
    addLuaSprite('mewers', false)
	setProperty('mewers.visible', false);
	
	    runTimer('startMewers', 0.1, 1)
	makeLuaSprite('curtain', 'mewerstages/curtain', -1300, -200);
		scaleObject('curtain', 0.95, 0.95);
    addLuaSprite('curtain', true);
	setProperty('curtain.visible', true);
	
	makeLuaSprite('curtain2', 'mewerstages/curtain2', -1400, -200);
		scaleObject('curtain2', 0.95, 0.95);
    addLuaSprite('curtain2', true);
	setProperty('curtain2.visible', true);
	
	makeAnimatedLuaSprite('dummyHUD', 'mewerstages/dummyHUD', 0, 100)
		scaleObject('dummyHUD', 0.335, 0.335)
    addAnimationByPrefix('dummyHUD', 'dummyHUD', 'idle', 16, true)
	addLuaSprite('dummyHUD', true)
    setObjectCamera('dummyHUD', 'hud');
	setProperty('dummyHUD.visible', false);
	
end

function onUpdate(elapsed)
    if hideOpponentNotes then
        for i = 0, getProperty('notes.length') - 1 do
            if not getPropertyFromGroup('notes', i, 'mustPress') and getPropertyFromGroup('notes', i, 'visible') then
                setPropertyFromGroup('notes', i, 'visible', false)
            end
        end
    end
end

function onTimerCompleted(tag, loops, loopsLeft)
    if curStep == 512 then
        doTweenY('mewersEnter', 'mewers', -300, 2.5, {ease = 'quadOut'})
    end
end

function onStepHit()
    if curStep == 512 then
        setProperty('bg4.visible', true)
		setProperty('bg1.visible', true);
		setProperty('dummy.visible', true);
		setProperty('glow.visible', true);
		setProperty('speaker.visible', true);
		setProperty('speaker_mirror.visible', true);
		setProperty('lightning.visible', true);
		setProperty('lightning_mirror.visible', true);
		setProperty('mewers.visible', true);
		setProperty('dummyHUD.visible', true);
		setProperty('flash.visible', true);
		setProperty('flash_mirror.visible', true);
	end

	if curStep == 1312 then
	setProperty('curtain.visible', false);
	setProperty('curtain2.visible', false);
	setProperty('dummyHUD.visible', false);
    end
	
	if curStep == 1648 then
        for i = 0, 3 do
            setPropertyFromGroup('opponentStrums', i, 'visible', false)
        end
        hideOpponentNotes = true
        for i = 0, getProperty('notes.length') - 1 do
            if not getPropertyFromGroup('notes', i, 'mustPress') then
                setPropertyFromGroup('notes', i, 'visible', false)
            end
        end
	end
	
	if curStep == 1616 then
		setProperty('curtain2.visible', true);
		setProperty('curtain.visible', true);
	end
	
	if curStep == 1648 then
		setProperty('dummyHUD.visible', true);
	
	end
end