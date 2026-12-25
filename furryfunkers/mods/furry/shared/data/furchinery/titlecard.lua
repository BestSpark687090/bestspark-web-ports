local Title = 'Furchinery' --name of the song
local Inst = 'NotHereBoi' --inst composer
local Voices = 'NotHereBoi' --voice composer

function onCreate()
	if not lowQuality then
		makeLuaSprite('card', 'titlecard1', -450, 40);
		setObjectCamera('card', 'other');
		scaleObject('card', 0.5, 0.5, true);

		makeLuaSprite('line', 'titlecard2', -450, 40);
		setObjectCamera('line', 'other');
		scaleObject('line', 0.5, 0.5, true);

		addLuaSprite('card', true);
		addLuaSprite('line', true);
	else
		makeLuaSprite('lqcard', 'titlecardlq', -450, 40);
		setObjectCamera('lqcard', 'other');
		scaleObject('lqcard', 0.5, 0.5, true);
		addLuaSprite('lqcard', true);
	end

	makeLuaText('title', Title, 300, -430, 125);
	setTextAlignment('title', 'center');
	setObjectCamera('title', 'other');
	setTextSize('title', 40);

	makeLuaText('composer', 'Composer:', 300, -360, 170);
	setTextAlignment('composer', 'left');
	setObjectCamera('composer', 'other');
	setTextSize('composer', 16);

	makeLuaText('inst', Inst, 300, -502, 170);
	setTextAlignment('inst', 'right');
	setObjectCamera('inst', 'other');
	setTextSize('inst', 16);

	makeLuaText('voxcomposer', 'Vocals By:', 300, -360, 190);
	setTextAlignment('voxcomposer', 'left');
	setObjectCamera('voxcomposer', 'other');
	setTextSize('voxcomposer', 16);

	makeLuaText('voices', Voices, 300, -502, 190);
	setTextAlignment('voices', 'right');
	setObjectCamera('voices', 'other');
	setTextSize('voices', 16);

	addLuaText('title');
	addLuaText('composer');
	addLuaText('inst');
	addLuaText('voxcomposer');
	addLuaText('voices');
end

function onSongStart()
	if not lowQuality then
		doTweenX('cardIn', 'card', 0, 1, 'quartOut');
		doTweenX('lineIn', 'line', 0, 1, 'cubeOut');
	else
		doTweenX('lqCardIn', 'lqcard', 0, 1, 'quartOut');
	end
	doTweenX('titleIn', 'title', 20, 1, 'quartOut');
	doTweenX('composerIn', 'composer', 90, 1, 'quartOut');
	doTweenX('instIn', 'inst', -52, 1, 'quartOut');
	doTweenX('voxcomposerIn', 'voxcomposer', 90, 1, 'quartOut');
	doTweenX('voicesIn', 'voices', -52, 1, 'quartOut');
	
	runTimer('out', 3, 1);
end

function onTimerCompleted(tag, loops, loopsLeft)
	if tag == 'out' then
		if not lowQuality then
			doTweenX('cardOut', 'card', -450, 1.5, 'quartIn');
			doTweenX('lineOut', 'line', -450, 1.5, 'quintIn');
		else
			doTweenX('lqCardOut', 'lqcard', -450, 1.5, 'quartIn');
		end
		doTweenX('titleOut', 'title', -430, 1.5, 'quartIn');
		doTweenX('composerOut', 'composer', -360, 1.5, 'quartIn');
		doTweenX('instOut', 'inst', -502, 1.5, 'quartIn');
		doTweenX('voxcomposerOut', 'voxcomposer', -360, 1.5, 'quartIn');
		doTweenX('voicesOut', 'voices', -502, 1.5, 'quartIn');
		
		runTimer('delete', 3, 1);
	end
	if tag == 'delete' then
		if not lowQuality then
			removeLuaSprite('card', true);
			removeLuaSprite('line', true);
		else
			removeLuaSprite('lqcard', true);
		end
		removeLuaText('title', true);
		removeLuaText('composer', true);
		removeLuaText('inst', true);
		removeLuaText('voxcomposer', true);
		removeLuaText('voices', true);

		close(true); -- closing the script for performance reasons
	end
end

function onDestroy()
end