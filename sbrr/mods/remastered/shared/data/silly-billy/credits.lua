if not getPropertyFromClass('backend.ClientPrefs', 'data.nocredits') then
    local spriteSteps = {
        [210] = {image = 'b', x = 420, y = 430},
        [380] = {image = 'e', x = 420, y = 440},
        [640] = {image = 'c', x = 420, y = 440, fadeIn = true},
        [890] = {image = 'd', x = 420, y = 440}
    }
    
    local fadeOutSteps = {460, 672, 940}
    
    function onCreatePost()
        createAndAddSprite('a', 420, 420, 1) 
    end
    
    function onStepHit()
        if spriteSteps[curStep] then
            local stepData = spriteSteps[curStep]
            removeLuaSprite('spriteTag', false)
            createAndAddSprite(stepData.image, stepData.x, stepData.y, stepData.fadeIn and 0 or 1)
    
            if stepData.fadeIn then
                doTweenAlpha('fadeInSprite', 'spriteTag', 1, 0.5, 'linear')
            end
        elseif tableContains(fadeOutSteps, curStep) then
            doTweenAlpha('fadeOutSprite', 'spriteTag', 0, 0.5, 'linear')
            runTimer('removeSprite', 0.5)
        end
        if curStep == 1000 then
            removeLuaSprite('spriteTag', true)
        end
    end
    
    function createAndAddSprite(image, x, y, alpha)
        makeLuaSprite('spriteTag', image, x, y)
        setProperty('spriteTag.alpha', alpha)
        addLuaSprite('spriteTag', true)
        setObjectOrder('spriteTag', 100)
    end
    
    function onTimerCompleted(tag, loops, loopsLeft)
        if tag == 'removeSprite' then
            removeLuaSprite('spriteTag', false)
        end
    end
    
    function tableContains(tbl, value)
        for _, v in ipairs(tbl) do
            if v == value then return true end
        end
        return false
    end
end

