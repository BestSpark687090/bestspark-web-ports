function onCreate()
	if not lowQuality then
		makeLuaSprite('sky', 'sky', -417, -115);
		setScrollFactor('sky', 1, 1);
		scaleObject('sky', 1.6, 1.6);
		addLuaSprite('sky', false);

		makeLuaSprite('cloud', 'cloud', 225, -240);
		setScrollFactor('cloud', 0.5, 0.6);
		scaleObject('cloud', 1.6, 1.6);
		addLuaSprite('cloud', false);

		makeLuaSprite('stars', 'stars', 15, -166);
		setScrollFactor('stars', 0.6, 0.7);
		scaleObject('stars', 1.6, 1.6);
		addLuaSprite('stars', false);

		makeLuaSprite('buildings_c', 'buildings_c', -179, -148);
		setScrollFactor('buildings_c', 0.7, 0.8);
		scaleObject('buildings_c', 1.6, 1.6);
		addLuaSprite('buildings_c', false);

		makeLuaSprite('building_lights', 'building_lights', -195, 50);
		setScrollFactor('building_lights', 0.8, 0.9);
		scaleObject('building_lights', 1.6, 1.6);
		setBlendMode('building_lights', 'add');
		addLuaSprite('building_lights', false);

		makeLuaSprite('buildings_b', 'buildings_b', -295, 160);
		setScrollFactor('buildings_b', 0.8, 0.9);
		scaleObject('buildings_b', 1.6, 1.6);
		addLuaSprite('buildings_b', false);

		makeLuaSprite('buildings_a', 'buildings_a', -47, 172);
		setScrollFactor('buildings_a', 0.9, 0.9);
		scaleObject('buildings_a', 1.6, 1.6);
		addLuaSprite('buildings_a', false);

		makeLuaSprite('ground', 'ground', -417, 960);
		setScrollFactor('ground', 1, 1);
		scaleObject('ground', 1.6, 1.6);
		addLuaSprite('ground', false);

		makeLuaSprite('lamp_posts', 'lamp_posts', 255, 245);
		setScrollFactor('lamp_posts', 0.9, 0.8);
		scaleObject('lamp_posts', 1.6, 1.6);
		addLuaSprite('lamp_posts', false);
	else
		makeLuaSprite('lowquality', 'lowquality', -417, -115);
		setScrollFactor('lowquality', 1, 1);
		scaleObject('lowquality', 1.6, 1.6);
		addLuaSprite('lowquality', false);
	end

	-- background shit
	makeAnimatedLuaSprite('bgCrowd-left', 'bgCrowd-left', 100, 225);
	addAnimationByPrefix('bgCrowd-left', 'idle', 'bg_crowd', 12, false);
	setScrollFactor('bgCrowd-left', 0.9, 0.8);
	scaleObject('bgCrowd-left', 1.1, 1.1);
	addLuaSprite('bgCrowd-left', false);

	makeAnimatedLuaSprite('bgCrowd-right', 'bgCrowd-right', 100, 225);
	addAnimationByPrefix('bgCrowd-right', 'idle', 'bg_crowd', 12, false);
	setScrollFactor('bgCrowd-right', 0.9, 0.8);
	scaleObject('bgCrowd-right', 1.1, 1.1);
	addLuaSprite('bgCrowd-right', false);

	-- foreground shit
	if not lowQuality then
		makeAnimatedLuaSprite('fgCrowd', 'fgCrowd', 650, 425);
		addAnimationByPrefix('fgCrowd', 'idle', 'fg_crowd', 12, false);
		setScrollFactor('fgCrowd', 1.5, 0.9);
		scaleObject('fgCrowd', 1.4, 1.4);
		addLuaSprite('fgCrowd', true);

		makeAnimatedLuaSprite('fgCrowd2', 'fgCrowd2', 100, 475);
		addAnimationByPrefix('fgCrowd2', 'idle', 'fg_crowd', 12, false);
		setScrollFactor('fgCrowd2', 1.5, 0.9);
		scaleObject('fgCrowd2', 1.4, 1.4);
		addLuaSprite('fgCrowd2', true);
	end
end

-- Gameplay/Song interactions
function onBeatHit()
    -- triggered 2 times per section
    if curBeat % 2 == 0 then
        playAnim('bgCrowd-left', 'idle', true);
        playAnim('bgCrowd-right', 'idle', true);
        playAnim('fgCrowd', 'idle', true);
        playAnim('fgCrowd2', 'idle', true);
    end
end