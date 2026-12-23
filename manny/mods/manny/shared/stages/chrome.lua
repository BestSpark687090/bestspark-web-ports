function onCreate()
	-- background shit
	makeLuaSprite('chrome', 'chrome', -1500, -900);
	setScrollFactor('chrome', 0.9, 0.9);
	addGlitchEffect('chrome', 2, 9)
        scaleObject('chrome', 2, 2)
	

	addLuaSprite('chrome', false);
	
	close(true); --For performance reasons, close this script once the stage is fully loaded, as this script won't be used anymore after loading the stage
end