function onCreate()
	-- background shit
	makeLuaSprite('xbi-bg', 'xbi-bg', -600, -300);
    addGlitchEffect('xbi-bg', 2, 2);
	setScrollFactor('xbi-bg', 0.9, 0.9);
	

	addLuaSprite('xbi-bg', false);
	
	close(true); --For performance reasons, close this script once the stage is fully loaded, as this script won't be used anymore after loading the stage
end