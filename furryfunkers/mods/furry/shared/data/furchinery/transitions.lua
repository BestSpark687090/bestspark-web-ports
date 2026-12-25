function onCreate()
	makeLuaSprite('whitebg', nil, -700, -500);
	makeGraphic('whitebg', screenWidth * 2, screenHeight * 2, 'FFFFFF');
	setScrollFactor('whitebg', 0, 0);

	makeLuaSprite('black', nil, -700, -500);
	makeGraphic('black', screenWidth * 2, screenHeight * 2, '00000f');
	setScrollFactor('black', 0, 0);
	setObjectCamera('black', 'camHUD');
	addLuaSprite('black', true);
	setProperty('black.alpha', 1);
	setBlendMode('black', 'multiply');

	makeLuaSprite('white', nil, -700, -500);
	makeGraphic('white', screenWidth * 2, screenHeight * 2, 'FFFFFF');
	setScrollFactor('white', 0, 0);
	addLuaSprite('white', true);
	setProperty('white.alpha', 0);
	setBlendMode('white', 'add');
end
--[[
function onCountdownTick(swagCounter)
	if swagCounter == 1 then
		setObjectCamera('countdownReady', 'camOther');
	end
	if swagCounter == 2 then
		setObjectCamera('countdownSet', 'camOther');
	end
	if swagCounter == 3 then
		setObjectCamera('countdownGo', 'camOther');
	end
end
]]--

function onUpdatePost()
	if curStep == 64 then
		doTweenAlpha('fadeIn', 'black', 0.0, 1, 'linear');
	end
	if curStep == 1080 then
		doTweenAlpha('fadeInW', 'white', 1.0, 0.75, 'linear');
	end
	if curStep == 1184 then
		addLuaSprite('white', true);
		setProperty('white.alpha', 0);
	end
	if curStep == 1208 then
		doTweenAlpha('fadeInW', 'white', 1.0, 0.75, 'linear');
		addLuaSprite('whitebg', false);
		doTweenColor('silhouette01', 'boyfriend', '000000', 0.1, 'linear');
		doTweenColor('silhouette02', 'dad', '000000', 0.1, 'linear');
		doTweenAlpha('hidegf', 'gf', 0, 0.1, 'linear');
		if not lowQuality then
			removeLuaSprite('fgCrowd', false);
			removeLuaSprite('fgCrowd2', false);
			removeLuaSprite('sky', false);
		else
			removeLuaSprite('lowQuality', false);
		end
	end
	if curStep == 1216 then
		doTweenAlpha('fadeOutW', 'white', 0.0, 1, 'linear');
		if middlescroll then
			noteTweenAlpha('noteFade0', 0, 0.5, 1, 'linear');
			noteTweenAlpha('noteFade1', 1, 0.5, 1, 'linear');
			noteTweenAlpha('noteFade2', 2, 0.5, 1, 'linear');
			noteTweenAlpha('noteFade3', 3, 0.5, 1, 'linear');
		else
			noteTweenAlpha('noteFade0', 0, 1, 1, 'linear');
			noteTweenAlpha('noteFade1', 1, 1, 1, 'linear');
			noteTweenAlpha('noteFade2', 2, 1, 1, 'linear');
			noteTweenAlpha('noteFade3', 3, 1, 1, 'linear');
		end
		noteTweenAlpha('noteFade4', 4, 1, 1, 'linear');
		noteTweenAlpha('noteFade5', 5, 1, 1, 'linear');
		noteTweenAlpha('noteFade6', 6, 1, 1, 'linear');
		noteTweenAlpha('noteFade7', 7, 1, 1, 'linear');
	end
	if curStep == 1328 then
		doTweenAlpha('fadeInW', 'white', 1.0, 1.5, 'linear');
	end
	if curStep == 1344 then
		doTweenColor('silhouette19', 'boyfriend', 'FFFFFF', 0.1, 'linear');
		doTweenColor('silhouette1A', 'dad', 'FFFFFF', 0.1, 'linear');
		doTweenAlpha('showgf', 'gf', 1, 0.1, 'linear');
		removeLuaSprite('whitebg', true);
		if not lowQuality then
			addLuaSprite('fgCrowd', true);
			setObjectOrder('fgCrowd', 14);
			addLuaSprite('fgCrowd2', true);
			setObjectOrder('fgCrowd2', 15);
			addLuaSprite('sky', false);
			setObjectOrder('sky', 0)
		else
			addLuaSprite('lowQuality', false);
			setObjectOrder('lowQuality', 0)
		end
		doTweenAlpha('fadeOutW', 'white', 0.0, 1, 'linear');
	end
end

function onTweenCompleted(tag)
	if (tag == "fadeIn") then
		removeLuaSprite("black", true);
	end
end