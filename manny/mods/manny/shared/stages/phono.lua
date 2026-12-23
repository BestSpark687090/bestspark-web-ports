function onCreate()
	-- background shit
	makeLuaSprite('phono', 'phono', -600, -300);
    addGlitchEffect('phono', 2, 2);
	setScrollFactor('phono', 0.9, 0.9);
	

	addLuaSprite('phono', false);
	
	close(true); --For performance reasons, close this script once the stage is fully loaded, as this script won't be used anymore after loading the stage
end