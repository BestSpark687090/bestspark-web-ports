function onCreate()
	-- background shit
	makeLuaSprite('omet', 'omet', -4400, -3400);
	setScrollFactor('omet', 0.9, 0.9);
	addGlitchEffect('omet', 2, 6);
        scaleObject('omet', 3, 3)
	

	addLuaSprite('omet', false);
	
	close(true); --For performance reasons, close this script once the stage is fully loaded, as this script won't be used anymore after loading the stage
end