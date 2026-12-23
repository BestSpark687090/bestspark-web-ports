function onEvent(name, dmg, animToPlay)
    if name == 'KnightSlash' then
        characterPlayAnim('dad', animToPlay, true);
        setProperty('dad.specialAnim', true);
        triggerEvent('Screen Shake','0.1,0.005','0,0');
       --setProperty('health', getProperty('health') - dmg*0.05);
        playsound('hurt', 1);
	end
end

--  and not getPropertyFromClass('states.PlayState', 'chartingMode')