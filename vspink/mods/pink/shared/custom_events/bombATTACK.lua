--写炸弹攻击的时候写半天写不出来给我写力竭，参考了其他人写GasterBlaster的dodge事件才悟出来的这个...
--我还顺手做了个botplay的适配，处于botplay下则自动躲避，不用手操。
--如果你有GasterBlaster的Spirit图的话你可以把这个bombATTACK爆改成你的GasterBlaster或其他别的什么东西，总之就是标注原作者啦
--by 倒霉的火瓶 https://space.bilibili.com/420903355?spm_id_from=333.1007.0.0

local dodgeActive = false
local hasPressed = false
local bombSprite = nil

function onCreate()
    precacheImage('bomb/bomb')
    makeAnimatedLuaSprite('bar','bar',550,350)
    addAnimationByPrefix('bar','idle','blueee',24,true)
    setObjectCamera('bar', 'hud')
    scaleObject('bar', 1.2, 1.2)
    addLuaSprite('bar',false)
    setProperty('bar.visible', false)
end

function onUpdate()
    if dodgeActive and getPropertyFromClass('flixel.FlxG', 'keys.justPressed.SPACE') then
        hasPressed = true
    end
	
	if botPlay then
		hasPressed = true
	end
end

function onEvent(name, value1, value2)
    if name == 'bombATTACK' and value1 == '1' then
        dodgeActive = true
        hasPressed = false

        makeAnimatedLuaSprite('bomb', 'bomb/bomb', -2550, 250)
		scaleObject('bomb', 1.2, 1.2)
        addAnimationByPrefix('bomb', 'A', 'attack', 51, false)
        addLuaSprite('bomb', true)
        bombSprite = 'bomb'

        runTimer('space', 0.1)
        runTimer('attack', 0.75)
    end
end

function onTimerCompleted(tag)
    if tag == 'space' then
        playSound('ping', 1.2)
        setProperty('bar.visible', true)
    end

    if tag == 'attack' then
	
		triggerEvent('SHIT', '0.75, 0.4')
	
        setProperty('bar.visible', false)
        dodgeActive = false

        if hasPressed then
            playSound('mmx', 1.2)
            triggerEvent('Play Animation', 'dodge', 'bf')
        else
            playSound('mmx', 1.2)
            playSound('hurt', 1.2)
            triggerEvent('Play Animation', 'hurt', 'bf')
            setProperty('health', math.max(getProperty('health') - 1.5 , 0))
        end

        doTweenAlpha('bombFade', 'bomb', 0, 0.85, 'sineOut')
        runTimer('removeBomb', 1)
    end

    if tag == 'removeBomb' then
        if bombSprite then
            removeLuaSprite(bombSprite, true)
            bombSprite = nil
        end
    end
end