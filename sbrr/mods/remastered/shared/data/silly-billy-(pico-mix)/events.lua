local eventTriggers = {
    [0] = {name = "PlayVideo", value1 = "open", value2 = "false|other"},
    [112] = {name = "Play Animation", value1 = "singUP", value2 = "Dad"},
    [116] = {name = "Play Animation", value1 = "singUP", value2 = "Dad"},
    [120] = {name = "Play Animation", value1 = "singUP", value2 = "Dad"},
    [124] = {name = "Play Animation", value1 = "singUP", value2 = "Dad"},
    [609] = {name = "ill make", value1 = "zoomin", value2 = "0.25"},
    [631] = {name = "ill make", value1 = "zoomin", value2 = "0.5"},
    [1408] = {name = "Change Character", value1 = "dad", value2 = "transLookalike"},
    [1552] = {name = "Change Character", value1 = "dad", value2 = "bf-lookalike - Copie"},
    [1408] = {name = "Screen Shake", value1 = "1.5, 0.025", value2 = ""},
    [1424] = {name = "Change Character", value1 = "dad", value2 = "bf-lookalike"},
    [1424] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1440] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1444] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1456] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1460] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1472] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1476] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1488] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1492] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1504] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1508] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1520] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1524] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1536] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [1540] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    [2049] = {name = "Screen Shake", value1 = "1.5, 0.025", value2 = ""},
    [1552] = {name = "Add Camera Zoom", value1 = "", value2 = ""},
    --[2320] = {name = "badapplelol", value1 = "a", value2 = "1"},
    --[2448] = {name = "badapplelol", value1 = "b", value2 = "1"},
    [3362] = {name = "ill make", value1 = "anim", value2 = ""},
    [3440] = {name = "ill make", value1 = "mirror break", value2 = ""},
    [3496] = {name = "PlayVideo", value1 = "SO_STAY_FINAL", value2 = "false|hud"},
    --[3888] = {name = "ill make", value1 = "bluShader", value2 = ""},
    [3888] = {name = "ill make", value1 = "arrowDefault", value2 = ""},
    [4181] = {name = "ill make", value1 = "byebye", value2 = ""}

}

function onStepHit()
    if eventTriggers[curStep] then
        local event = eventTriggers[curStep]
        triggerEvent(event.name, event.value1, event.value2)
    end
end

function onSongStart()
    for step, event in pairs(eventTriggers) do
        if step == 0 then  -- onSongStart (généralement step 0)
            triggerEvent(event.name, event.value1, event.value2)
        end
    end
end