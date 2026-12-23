--控制对手推条，damage_per_hit是每次hit note时的推条量
--health_threshold一样用于控制对手推条，如果你的hp小于这个值的话对手不再推条
--by 倒霉的火瓶 https://space.bilibili.com/420903355?spm_id_from=333.1007.0.0

local DAMAGE_PER_HIT = 0.0125
local HEALTH_THRESHOLD = 0.5

function opponentNoteHit()

    local currentHealth = getProperty('health')
    
    if currentHealth > HEALTH_THRESHOLD then
        setProperty('health', currentHealth - DAMAGE_PER_HIT)
    end
end

function onBeatHit()
scaleObject('iconP1', 1) --控制icon的跳动，值越大跳动越强，值为1的时候icon不再跳动
scaleObject('iconP2', 1)
end