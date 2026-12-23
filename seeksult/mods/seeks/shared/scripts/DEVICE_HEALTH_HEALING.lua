local atkcounter = 0;
local difference = 0;
local maxDiff = 0;
local alphys = 0;
local deltafps = 0;
local leftside_offset = 1150;
local lefty_offset = 100;
local allowHeal = true;

local objectHeals = {}
local healEffectPrefix = "healOn_"

if getModSetting("heal") == false then
  	allowHeal = false; --This makes the script don't load if it's enabled Disable Transparency
else
	allowHeal = true;
end

function getHealId(targetObject)
	local id =  (objectHeals[targetObject] or 0) + 1
	objectHeals[targetObject] = id

	return id
end

local activeObjects = {}

function onTimerCompleted(name)
	if stringStartsWith(name, "Timer_" .. healEffectPrefix) then
		removeLuaSprite(string.sub(name, 7, #name), true)
	end
end

function playHealEffect(targetObject, customEffect)
	local spriteName = healEffectPrefix .. targetObject .. getHealId(targetObject)
	local imageName = "heal"
	local scale = 6
	
	if customEffect == 'Swoon' then
		imageName = 'swoontext'
	elseif getHealth() >= 2 then
		imageName = "healmax"
	end

	local targetX = getProperty(targetObject..".x")
	local targetY = getProperty(targetObject..".y")

	if string.lower(targetObject) ~= "susie" then
		targetX = targetX + getProperty(targetObject..".width")
	else
		targetX = targetX + 320 
	end

	makeAnimatedLuaSprite(spriteName, 'heal effects/' .. imageName, targetX, targetY-50)
	addAnimationByPrefix(spriteName, 'heal', '', 24, false);
	playAnim(spriteName, 'heal', true)
	setProperty(spriteName .. ".antialiasing", false)
	scaleObject(spriteName, scale, scale)
	setProperty(spriteName .. ".x", getProperty(spriteName..".x") - getProperty(spriteName..".width"))
	addLuaSprite(spriteName, true)

	runTimer("Timer_" .. spriteName, 1, 1)
end

function doHealAnimation()
	if (dadName == 'ralsei' or dadName == 'ralseich1') then
		characterPlayAnim('dad', 'heal', true)
		setProperty('dad.specialAnim', true)
	elseif (gfName  == 'ralsei' or gfName == 'ralseich1') then
		characterPlayAnim('gf', 'heal', true)
		setProperty('gf.specialAnim', true)
	elseif (boyfriendName == 'ralsei' or boyfriendName == 'ralseich1') then
		characterPlayAnim('boyfriend', 'heal', true)
		setProperty('boyfriend.specialAnim', true)
	end
end

function onEvent(name, value1, value2)
	if name == 'HealEffect' and value1 and value2 then
		playHealEffect(value1, value2)
	elseif name == 'DoHealAnimation' then
		doHealAnimation()
	end
end

function onCreate()
	if difficulty == 0 then
		--allowHeal = false;
	end
end

function goodNoteHit(id, direction, noteType, isSustainNote)
	if noteType == 'KNIGHTNOTE' then
		if not isSustainNote then
			atkcounter = atkcounter + 4
		end
	else
		if not isSustainNote then
			atkcounter = atkcounter + 2
		else
			atkcounter = atkcounter + 1
		end
	end
	if atkcounter > 250 then
		atkcounter = 250
	end
	setProperty('boobs2.scale.y', (atkcounter / 250 * 100) * 2)
	setProperty('boobs2.origin.y', 1)
	setProperty('boobs.origin.y', 1)
end

function onCreatePost()

	if allowHeal == true then
		makeLuaSprite('tits', '', 1156 - leftside_offset, 296 - lefty_offset)
		makeGraphic('tits', 83, 250, '380915')
		addLuaSprite('tits', false)
		setObjectCamera('tits','hud')

		makeLuaSprite('ass', '', 1160 - leftside_offset, 300 - lefty_offset)
		makeGraphic('ass', 75, 200, '120307')
		addLuaSprite('ass', false)
		setObjectCamera('ass','hud')

		makeLuaText('atkText', 'atk: ' .. math.floor(atkcounter / 250 * 100) .. '%' , 300,1050 - leftside_offset,500 - lefty_offset)
		addLuaText('atkText')
		setTextSize('atkText', 35);
		setObjectCamera('atkText', 'hud')

		makeLuaText('TPText', 'TP' , 300,1050 - leftside_offset,500 - lefty_offset - 250)
		addLuaText('TPText')
		setTextSize('TPText', 35);
		setObjectCamera('TPText', 'hud')

		makeLuaSprite('boobs', '', 1160 - leftside_offset, 500 - lefty_offset)
		makeGraphic('boobs', 75, 1, 'FFFFFF')
		addLuaSprite('boobs', false)
		setObjectCamera('boobs','hud')

		makeLuaSprite('boobs2', '', 1160 - leftside_offset, 500 - lefty_offset)
		makeGraphic('boobs2', 75, 1, 'FFA500')
		addLuaSprite('boobs2', false)
		setObjectCamera('boobs2', 'hud')
	end
end

function onUpdate(elapsed)
	-- start of "update", some variables weren't updated yet
	deltafps = elapsed / (1/240)
	if atkcounter > 250 then
		atkcounter = 250
	end
    setTextString('atkText', math.floor(atkcounter / 250 * 100) .. '%' )
	
	if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.SPACE') and allowHeal == true then
		if atkcounter >= 80 and not luaSpriteExists("swoonKnife") then
			atkcounter = atkcounter - 80;
			setProperty('boobs2.scale.y', (atkcounter / 250 * 100) * 2)
			doHealAnimation()
			setProperty('health', getProperty('health') + 0.4)
			playSound('heal', 0.7)
			callOnLuas("onHealSpell", {}, true, true)

			-- Funny Heal Effect Code --
			playHealEffect("susie")
			playHealEffect("boyfriend")
			playHealEffect("gf")
		end
	end
	difference = getProperty('boobs2.scale.y') - getProperty('boobs.scale.y')
	if difference < maxDiff then
		maxDiff = difference
	end
	setProperty('boobs.scale.y', getProperty('boobs.scale.y') + (difference / 50 * deltafps))
	if getProperty('boobs.scale.y') > getProperty('boobs2.scale.y') - 0.1 and getProperty('boobs.scale.y') < getProperty('boobs2.scale.y') + 0.1 then
		setProperty('boobs.scale.y', getProperty('boobs2.scale.y'))
		maxDiff = 250
	end
	if atkcounter == 250 and getProperty('boobs.scale.y') == getProperty('boobs2.scale.y') then
		if getProperty('boobs2.alpha') < 1 then
			setProperty('boobs2.alpha', getProperty('boobs2.alpha') + (getProperty('boobs2.alpha') / 100 * deltafps))
		end
	else
		setProperty('boobs2.alpha', 0.8)
	end
	alphys = math.abs(difference) + (alphys + 0.1) / (5 * deltafps) - 0.1
	setProperty('boobs.alpha', alphys)
end
