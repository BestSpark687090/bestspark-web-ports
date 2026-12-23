function onCreate()
	section = 'null'
	bfSlidIn = false
	bambiSlidIn = false
	
	addCharacterToList('bf-(bambi-bf)', 'bf');
	addCharacterToList('bf-(bf-bambi)', 'bf');
	addCharacterToList('expunged-forward', 'dad');
	
	makeAnimatedLuaSprite('bambiSlideIn', 'characters/bambi_slide_in', -500, 750)
	addAnimationByPrefix('bambiSlideIn','singUP','bambi slide in up',30,false);
	addAnimationByPrefix('bambiSlideIn','singDOWN','bambi slide in down',30,false);
	addAnimationByPrefix('bambiSlideIn','singLEFT','bambi slide in left',30,false);
	addAnimationByPrefix('bambiSlideIn','singRIGHT','bambi slide in right',30,false);
	setScrollFactor('bambiSlideIn', 0, 0);
	
	makeAnimatedLuaSprite('bfSlideIn', 'characters/bf_slide_in', 1300, 700)
	addAnimationByPrefix('bfSlideIn','singUP','bf slide in up',30,false);
	addAnimationByPrefix('bfSlideIn','singDOWN','bf slide in down',30,false);
	addAnimationByPrefix('bfSlideIn','singLEFT','bf slide in left',30,false);
	addAnimationByPrefix('bfSlideIn','singRIGHT','bf slide in right',30,false);
	setScrollFactor('bfSlideIn', 0, 0);
	
	makeAnimatedLuaSprite('backgroundExpunged', 'characters/UNFAIR_GUY_FAICNG_FORWARD', 140, -250)
	addAnimationByPrefix('backgroundExpunged','idle','idle',24,false);
	setScrollFactor('backgroundExpunged', 0.5, 0.5);
	
	makeLuaSprite('redsky', 'bamber/redsky', -600, -300)
	setScrollFactor('redsky', 0, 0);
	addGlitchEffect('redsky', 2, 2)
	makeLuaSprite('sky', 'bamber/sky', -600, -150)
	setScrollFactor('sky', 0.05, 0.05);
	makeLuaSprite('hills', 'bamber/orangey hills', -400, 200)
	setScrollFactor('hills', 0.6, 0.6);
	makeLuaSprite('barn', 'bamber/funfarmhouse', 100, 280)
	setScrollFactor('barn', 0.8, 0.8);
	makeLuaSprite('ground', 'bamber/grass lands', -550, 600)
	makeLuaSprite('corn1', 'bamber/Cornys', -450, 350)
	makeLuaSprite('corn2', 'bamber/Cornys', 1050, 350)
	scaleObject('corn2', -1, 1)
	makeLuaSprite('fences', 'bamber/crazy fences', -300, 500)
	makeLuaSprite('sign', 'bamber/Sign', -200, 550)
	
	addLuaSprite('redsky', false)
	addLuaSprite('backgroundExpunged', false)
	addLuaSprite('sky', false)
	addLuaSprite('hills', false)
	addLuaSprite('barn', false)
	addLuaSprite('ground', false)
	addLuaSprite('corn1', false)
	addLuaSprite('corn2', false)
	addLuaSprite('fences', false)
	addLuaSprite('sign', false)
	addLuaSprite('bambiSlideIn', true)
	addLuaSprite('bfSlideIn', true)
end

function onBeatHit()
	if curBeat % 2 == 0 then --background expunged animation
		objectPlayAnimation('backgroundExpunged','idle', true)
	end
	
	if curBeat == 88 then --the expunged appears 88
		triggerEvent('Camera Follow Pos', 640, 200);
		doTweenAlpha('theExpungedAppears', 'sky', 0, 1, 'cubeIn')
	end
	
	if curBeat == 94 then --94
		doTweenAlpha('byeHills', 'hills', 0, 0.5, 'cubeOut')
		doTweenY('hillsDown', 'hills', 300, 0.5, 'cubeOut')
		doTweenAlpha('byeBarn', 'barn', 0, 0.5, 'cubeOut')
		doTweenY('barnDown', 'barn', 380, 0.5, 'cubeOut')
		doTweenAlpha('byeGround', 'ground', 0, 0.5, 'cubeOut')
		doTweenY('groundDown', 'ground', 700, 0.5, 'cubeOut')
		doTweenAlpha('byeCorn1', 'corn1', 0, 0.5, 'cubeOut')
		doTweenY('corn1Down', 'corn1', 450, 0.5, 'cubeOut')
		doTweenAlpha('byeCorn2', 'corn2', 0, 0.5, 'cubeOut')
		doTweenY('corn2Down', 'corn2', 450, 0.5, 'cubeOut')
		doTweenAlpha('byeFences', 'fences', 0, 0.5, 'cubeOut')
		doTweenY('fencesDown', 'fences', 600, 0.5, 'cubeOut')
		doTweenAlpha('byeSign', 'sign', 0, 0.5, 'cubeOut')
		doTweenY('signDown', 'sign', 650, 0.5, 'cubeOut')
	end
	
	if curBeat == 96 then --beat is 96
		doTweenX('gfScaleX', 'gf.scale', 1.5, 0.8, 'cubeOut')
		doTweenY('gfScaleY', 'gf.scale', 1.5, 0.8, 'cubeOut')
		doTweenY('gfDown', 'gf', 756, 0.8, 'cubeOut')
		
		doTweenX('expungedScaleX', 'backgroundExpunged.scale', 1.5, 0.8, 'cubeOut')
		doTweenY('expungedScaleY', 'backgroundExpunged.scale', 1.5, 0.8, 'cubeOut')
		doTweenY('expungedDown', 'backgroundExpunged', -50, 0.8, 'cubeOut')
		
		doTweenX('bfScaleX', 'boyfriend.scale', 1.5, 0.8, 'cubeOut')
		doTweenY('bfScaleY', 'boyfriend.scale', 1.5, 0.8, 'cubeOut')
		doTweenY('bfDown', 'boyfriend', 1200, 0.8, 'cubeOut')
		doTweenX('bfSide', 'boyfriend', 970, 0.8, 'cubeOut')
		
		doTweenX('bambiScaleX', 'dad.scale', 1.5, 0.79, 'cubeOut')
		doTweenY('bambiScaleY', 'dad.scale', 1.5, 0.79, 'cubeOut')
		doTweenY('bambiDown', 'dad', 980, 0.79, 'cubeOut')
		doTweenX('bambiSide', 'dad', 0, 0.79, 'cubeOut')
	end
end

function goodNoteHit()
	if section == 'bf' then
		if keyJustPressed('left') then
			objectPlayAnimation('bfSlideIn','singLEFT',true)
			setProperty('bfSlideIn.offset.x',5.5)
		elseif keyJustPressed('down') then
			objectPlayAnimation('bfSlideIn','singDOWN',true)
			setProperty('bfSlideIn.offset.x',0)
		elseif keyJustPressed('up') then
			objectPlayAnimation('bfSlideIn','singUP',true)
			setProperty('bfSlideIn.offset.x',0)
		elseif keyJustPressed('right') then
			objectPlayAnimation('bfSlideIn','singRIGHT',true)
			setProperty('bfSlideIn.offset.x',0)
		end
	elseif section == 'bambi' then
		if keyJustPressed('left') then
			objectPlayAnimation('bambiSlideIn','singLEFT',true)
		elseif keyJustPressed('down') then
			objectPlayAnimation('bambiSlideIn','singDOWN',true)
		elseif keyJustPressed('up') then
			objectPlayAnimation('bambiSlideIn','singUP',true)
		elseif keyJustPressed('right') then
			objectPlayAnimation('bambiSlideIn','singRIGHT',true)
		end
	end
end

function onEvent(n)
	if n == 'bf section' then
		section = 'bf'
		triggerEvent('Change Character', 0, 'bf-(bf-bambi)');
		
		if bfSlidIn == false then
			bfSlidIn = true
			doTweenX('bfSlideInX', 'bfSlideIn', 900, 1, 'cubeOut')
			doTweenY('bfSlideInY', 'bfSlideIn', 340, 1, 'cubeOut')
		end
	elseif n == 'bf section end' then
		if bfSlidIn == true then
			bfSlidIn = false
			doTweenX('bfSlideInX', 'bfSlideIn', 1300, 1, 'cubeIn')
			doTweenY('bfSlideInY', 'bfSlideIn', 700, 1, 'cubeIn')
		end
	elseif n == 'bambi section' then
		section = 'bambi'
		triggerEvent('Change Character', 0, 'bf-(bambi-bf)');
		
		if bambiSlidIn == false then
			bambiSlidIn = true
			doTweenX('bambiSlideInX', 'bambiSlideIn', -100, 1, 'cubeOut')
			doTweenY('bambiSlideInY', 'bambiSlideIn', 400, 1, 'cubeOut')
		end
	elseif n == 'bambi section end' then
		if bambiSlidIn == true then
			bambiSlidIn = false
			doTweenX('bambiSlideInX', 'bambiSlideIn', -500, 1, 'cubeIn')
			doTweenY('bambiSlideInY', 'bambiSlideIn', 750, 1, 'cubeIn')
		end
	end
end

function onTweenCompleted(tag)
	if tag == 'gfDown' then
		setProperty('gf.alpha', 0)
	end
	
	if tag == 'bfDown' then
		setProperty('boyfriend.alpha', 0)
	end
	
	if tag == 'expungedDown' then
		triggerEvent('Change Character', 1, 'expunged-forward');
		setProperty('backgroundExpunged.alpha', 0)
		setProperty('dad.x', 140)
		setProperty('dad.y', -130)
		setProperty('dad.scale.x', 1.5)
		setProperty('dad.scale.y', 1.5)
	end
end

function onStepHit() --boyfriend singing over bambi at the last part
	if curStep == 1568 then
		doTweenX('bfSlideInX', 'bfSlideIn', 900, 1, 'cubeOut')
		doTweenY('bfSlideInY', 'bfSlideIn', 340, 1, 'cubeOut')
		objectPlayAnimation('bfSlideIn', 'singLEFT')
	end
	
	if curStep == 1576 then
		objectPlayAnimation('bfSlideIn', 'singRIGHT')
	end
	
	if curStep == 1580 then
		objectPlayAnimation('bfSlideIn', 'singUP')
	end
	
	if curStep == 1584 then
		objectPlayAnimation('bfSlideIn', 'singRIGHT')
	end
	
	if curStep == 1592 then
		objectPlayAnimation('bfSlideIn', 'singLEFT')
	end
	
	if curStep == 1594 then
		objectPlayAnimation('bfSlideIn', 'singDOWN')
	end
	
	if curStep == 1596 then
		objectPlayAnimation('bfSlideIn', 'singRIGHT')
	end
	
	if curStep == 1597 then
		objectPlayAnimation('bfSlideIn', 'singUP')
	end
	
	if curStep == 1598 then
		objectPlayAnimation('bfSlideIn', 'singLEFT')
	end
	
	if curStep == 1599 then
		objectPlayAnimation('bfSlideIn', 'singDOWN')
	end
	
	if curStep == 1600 then
		objectPlayAnimation('bfSlideIn', 'singUP')
	end
end