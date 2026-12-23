function onCreate()
	-- background shit
	makeLuaSprite('cone-hell', 'cone-hell', -1500, -900);
	setScrollFactor('cone-hell', 0.9, 0.9);
	addGlitchEffect('cone-hell', 2, 2);
	scaleObject('cone-hell', 2, 2)

	addLuaSprite('cone-hell', false);
	
	close(true); --For performance reasons, close this script once the stage is fully loaded, as this script won't be used anymore after loading the stage
end