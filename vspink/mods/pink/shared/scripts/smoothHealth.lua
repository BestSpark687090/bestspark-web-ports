smoothSpeed = 1/10 -- 平滑插值速度（0-1，越大越快）

function onCreatePost()
    makeLuaSprite('healthLerp')
    setProperty('healthLerp', 1)

    runHaxeCode([[
        healthBar.valueFunction = function() return getVar('healthLerp');
    ]])
end

function onUpdate(e)
    setProperty('healthLerp', fpsLerp(getProperty('healthLerp'), getHealth(), smoothSpeed))
end

-- 辅助函数
function fpsLerp(v1, v2, ratio)
    return lerp(v1, v2, getFPSRatio(ratio))
end

function getFPSRatio(ratio)
    local elapsed = getPropertyFromClass('flixel.FlxG', 'elapsed')
    return 1.0 - math.pow(1.0 - ratio, elapsed * 60)
end

function lerp(v1, v2, ratio)
    return v1 + (v2 - v1) * ratio
end

function clamp(value, min, max)
    return math.max(min, math.min(max, value))
end