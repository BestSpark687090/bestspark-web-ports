if not getPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt') then

    function onCreate()
        makeLuaSprite('BLAKK_bg', '', 0, 0)
        makeGraphic('BLAKK_bg', screenWidth * 3, screenHeight * 3, '000000') 
        addLuaSprite('BLAKK_bg', false)
        setObjectOrder('BLAKK_bg', 1)  
        setProperty('BLAKK_bg.alpha', 1)
        setObjectCamera('BLAKK_bg', 'camOther')        
    end

    initSaveData('FlashingLightsWarn')
    
    
    makeLuaText('warning', 'oh shit, this mod has flashing lights!! \n WOAH, WOAH!! EPILEPSY WARNING! \n *has a seizure* \n \n ENTER: Enable Flashing lights \n \n SHIFT : Disable Flashing lights \n \n this is the only warning you will get for all the songs. \n \n \n \n if there is any problem with removing this warning screen (ur keys broke or what?) \n disable it manually in the silly billy options.', 0, 0, 0)
    setTextSize('warning', 30)
    setTextFont('warning', 'vcr.ttf')
    screenCenter('warning', 'xy')
    addLuaText('warning')
    setObjectCamera('warning', 'camOther') 
    setProperty('camGame.visible', true)
    
    function onStartCountdown()
        return Function_Stop 
    end
    
    function onUpdatePost()
        if keyboardJustPressed ('ENTER') then
            doTweenAlpha('fadeOutWarning', 'warning', 0, 1, 'linear')
            setPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt', true)
            setPropertyFromClass('backend.ClientPrefs', 'data.flashing', true)
            runTimer('removeWarning', 1)

        elseif keyboardJustPressed ('SHIFT') then
            doTweenAlpha('fadeOutWarning', 'warning', 0, 1, 'linear')
            setPropertyFromClass('backend.ClientPrefs', 'data.noflashtxt', true)
            setPropertyFromClass('backend.ClientPrefs', 'data.flashing', false)
            runTimer('removeWarning', 1)
        end
    end
    
    function onTimerCompleted(tag)
        if tag == 'removeWarning' then
            restartSong()
            removeLuaText('warning', true)
        end
    end
end