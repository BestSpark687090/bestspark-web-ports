local initialZoom = 1
local zoomDuration = 0

function onCreatePost()
    initialZoom = getProperty('defaultCamZoom') or 1
end

function onEvent(name, value1, value2)
    if name == "CamaraZoom" then
        if value2 == '' then
            -- 立即生效，永久修改
            setProperty("defaultCamZoom", tonumber(value1))
            setProperty("camGame.zoom", tonumber(value1))
        else
            zoomDuration = tonumber(value2)
            doTweenZoom('camz', 'camGame', tonumber(value1), zoomDuration, 'sineInOut')
        end
    end
end

function onTweenCompleted(name)
    if name == 'camz' then
        local currentZoom = getProperty('camGame.zoom')
        if currentZoom ~= initialZoom then
            doTweenZoom('camz_back', 'camGame', initialZoom, zoomDuration, 'sineInOut')
        end
    end
    if name == 'camz_back' then
        setProperty('defaultCamZoom', initialZoom)
    end
end