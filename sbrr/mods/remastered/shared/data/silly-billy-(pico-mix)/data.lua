local options = {
    ['negateZoomEffect'] = false,
}

local mult = 1

local fakeSongLength = 177 
local realSongLength = 374

function onCreate()
    setProperty("skipCountdown", true)
end

function onCreatePost()
    setProperty('timeBar.x', 950) 
    setProperty('timeBar.y', 1)  

    setProperty('timeBar.scale.y', 0.5) 
    setProperty('timeBar.scale.x', 0.5) 

    setProperty('scoreTxt.visible', false)

    setProperty('timeTxt.visible', true)

    if getProperty('camHUD') ~= nil then
        setProperty('camHUD.alpha', 0)
    else
        debugPrint('Erreur : camHUD est introuvable.')
    end
end

function onSongStart()
    setProperty('songLength', fakeSongLength * 1000) 
end

function onUpdate()
    setProperty('timeTxt.x', getProperty('timeBar.x') - 0) -- horizontal
    setProperty('timeTxt.y', getProperty('timeBar.y') + 10) -- vertical
end

function onUpdatePost()
    if difficulty == 0 then
        if getProperty('health') < 0.5 then
            setProperty('health', 0.5)
        end
    end
end

function onStepHit()
    
    local flashWhiteSteps = {640, 1615, 1830, 1856, 1868} 

    local flashRedSteps = {1552, 1680, 1824, 1836, 1862} 

    for _, step in ipairs(flashWhiteSteps) do
        if curStep == step then
            cameraFlash('camGame', 'FFFFFF', 0.5) 
        end
    end

    
    for _, step in ipairs(flashRedSteps) do
        if curStep == step then
            cameraFlash('camGame', 'FF0000', 0.5) 
        end
    end

    
    local stepActions = {
        [1409] = 'on',
        [2050] = 'off',
    }

    local uiElements = {'oppBar', 'plrBar', 'healthBarBg', 'iconP1', 'iconP2', 'barBg'}

    if stepActions[curStep] then
        local action = stepActions[curStep]

        if action == 'on' then
            for _, element in ipairs(uiElements) do
                doTweenAlpha(element .. 'Gone', element, 0, 1, 'linear')
            end
        elseif action == 'off' then
            for _, element in ipairs(uiElements) do
                doTweenAlpha(element .. 'Gone', element, 1, 1, 'linear')
            end
        end
    end

    if downscroll then
        local actions = {
            [3] = 0,
            [448] = 1,
            [640] = 0,
            [670] = 1,
            [890] = 0,
            [940] = 1
        }
    
        if actions[curStep] ~= nil then
            local alpha = actions[curStep]
            for _, element in ipairs(uiElements) do
                doTweenAlpha(element .. (alpha == 1 and 'Visible' or 'Gone'), element, alpha, 1, 'linear')
            end
        end
    end

    if curStep == 2048 then
        local duration = 1.5 
        startTween('songTween', 'game', {songLength = realSongLength * 1000}, duration, {})
    end
    
    if curStep == 183 then
        if getProperty('camHUD') ~= nil then
            doTweenAlpha('hudalpha', 'camHUD', 1, 1, 'linear') 
        else
            debugPrint('Erreur : camHUD est introuvable.')
        end
    end
end