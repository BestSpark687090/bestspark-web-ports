-- you're welcome sir, move this to the script folder in mods
function onCreate()
    setProperty('cpuControlled', true)
    setProperty('botplayTxt.visible', false)
end

function onUpdate()
    if getProperty('cpuControlled') then
        setProperty('botplayTxt.visible', false)
    end
end