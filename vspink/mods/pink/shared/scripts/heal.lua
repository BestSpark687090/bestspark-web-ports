--我去我居然写了这个牛逼lua，我斗智斗勇了好半天才终于适配了downscroll，心碎了
--by 倒霉的火瓶 https://space.bilibili.com/420903355?spm_id_from=333.1007.0.0

local healCooldown = 0
local healCount = 3 --可以吃几次药，如果你想狂炫巧乐兹就改大一些

function onCreate()
    local yDisplay = 650
    if downscroll then
        yDisplay = 72.5
    end

    makeLuaText('healDisplay', 'Heals: ' .. healCount, 250, -30, yDisplay)
    setTextSize('healDisplay', 24)
    setTextColor('healDisplay', 'FFFFFF')
	setObjectCamera('healDisplay', 'other');
    addLuaText('healDisplay')
end

function updateHealDisplay()
    local color = healCount > 0 and 'FFFFFF' or 'FF4444'
    setTextString('healDisplay', 'Heals: ' .. healCount)
    setTextColor('healDisplay', color)
end

function onUpdate()
    if healCooldown > 0 then
        healCooldown = healCooldown - getPropertyFromClass('flixel.FlxG', 'elapsed')
    end

    if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.H') and healCooldown <= 0 then
        if healCount <= 0 then
            return
        end

        healCount = healCount - 1
        updateHealDisplay()

        local currentHealth = getProperty('health')
        local newHealth = math.min(currentHealth + 1, 2)
        setProperty('health', newHealth)
		
        triggerEvent('Play Animation', 'eat', 'bf')
        playSound('health', 1.2)

        local displayText
        local displayColor
        if newHealth >= 2 then
            displayText = 'FULL'
            displayColor = '00FF00'
        else
            displayText = '65'
            displayColor = '00FF00'
        end

        local yPos = 635
        if downscroll then
            yPos = 72.5
        end

        makeLuaText('healText', displayText, 150, 925, yPos)
        setTextSize('healText', 28)
        setTextColor('healText', displayColor)
		setObjectCamera('healText', 'other');
        addLuaText('healText', true)
        runTimer('healFade', 0.8)

        healCooldown = 3 --控制吃药的cd，单位是s
    end
end

function onTimerCompleted(tag)
    if tag == 'healFade' then
        removeLuaText('healText', true)
    end
end