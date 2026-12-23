--Customization--
local trailColor = 'ffffff' -- The trail's color (in the case of the default value it's black because of the mode being "subtract")
local trailAlpha = 0.5 -- The trail's default alpha
local trailFade = true -- Should the trail fade out
local trailLife = 1 -- How long until the trail fades / despawns
local trailMode = "normal" -- Seems like only "add" and "subtract" work because psych
local velocity = {0, -150} -- Trail's velocity (automatically reverses X and Y if the characters are flipped on those axis)
--Customization--

local trailId = 0
local trails = {}

local currentTime = 0
local disabledNoteTypes = {}

local trailName = "afterImageForKnife"
local imageName = "blackknife"

function newId()
	trailId = trailId + 1
	return trailId
end

function isNoteDisabled(targetType)
	for index, noteType in pairs(disabledNoteTypes) do
		if noteType == targetType or (targetType == '' and noteType == "Default") then
			return true
		end
	end
	return false
end

function goodNoteHitPre(id)
	if isNoteDisabled(getPropertyFromGroup('notes', id, 'noteType')) then
		return Function_Stop
	end
end

function resetAnimation(targetSprite)
	if targetSprite ~= 'boyfriend' and targetSprite ~= 'gf' and targetSprite ~= 'dad' and targetSprite ~= 'susie' and luaSpriteExists(targetSprite) then
		playAnim(targetSprite, 'idle')
	else
		if getProperty(targetSprite..".idleSuffix") == '-dead' then
			setProperty(targetSprite..".idleSuffix", '')
			callMethod(targetSprite..'.dance')
		end
	end
end

function onHealSpell()
	if not luaSpriteExists("swoonKnife") then
		if #disabledNoteTypes > 0 then
			table.remove(disabledNoteTypes, 1)
		end
		resetAnimation('boyfriend')
		resetAnimation('gf')
		resetAnimation('susie')
	end
end

function spawnTrail(target, alt)
	local myId = newId()
	local spriteName = trailName .. "_" .. target .. myId

	makeLuaSprite(spriteName, imageName, 0, 0)

	local flipX = getProperty(target .. ".flipX")
	local flipY = getProperty(target .. ".flipY")

	setProperty(spriteName .. ".x", getProperty(target .. ".x"))
	setProperty(spriteName .. ".y", getProperty(target .. ".y"))
	setProperty(spriteName .. ".antialiasing", getProperty(target .. ".antialiasing"))
	setProperty(spriteName .. ".flipX", flipX)
	setProperty(spriteName .. ".flipY", flipY)
	setObjectCamera(spriteName, 'hud')

	if alt == true then
		setProperty(spriteName .. ".alpha",  getProperty(target .. ".alpha"))
	else
		setProperty(spriteName .. ".alpha", trailAlpha)
		if flipX == true then
			setProperty(spriteName .. ".velocity.x", -velocity[1])
		else
			setProperty(spriteName .. ".velocity.x", velocity[1])
		end	
		if flipY == true then
			setProperty(spriteName .. ".velocity.y", -velocity[2])
		else
			setProperty(spriteName .. ".velocity.y", velocity[2])
		end
	end

	setProperty(spriteName .. ".color", FlxColor('#FF'..trailColor))
	setObjectOrder(spriteName, getObjectOrder(target)-1)
	setBlendMode(spriteName, trailMode)
	scaleObject(spriteName, getProperty(target .. ".scale.x"), getProperty(target .. ".scale.y"))
	if trailFade == true then
		doTweenAlpha(spriteName .. "AlphaTween", spriteName, 0, trailLife)
	end

	addLuaSprite(spriteName, false)

	trails[spriteName] = currentTime + trailLife
end

local lastPercent = 0
local knifeDown = false

function onUpdate(dt)
	currentTime = currentTime + dt

	if luaSpriteExists("swoonKnife") then
		if getHealth() > lastPercent*2 and knifeDown == true and getModSetting("heal") then
			setHealth(lastPercent*2)
		end
	end

	for entryName, entry in pairs(trails) do
		if entry < currentTime then
			removeLuaSprite(entryName, true)
			trails[entryName] = nil
		end
	end
end


function onGameOverStart()
    for entryName, entry in pairs(trails) do
        removeLuaSprite(entryName, true)
        trails[entryName] = nil
    end
    trailSpeed = math.huge
end

local targetKnife = 0

function onEvent(name, value1, value2)
	local spriteName = "swoonKnife"

	if name == "Swoon" and not luaSpriteExists(spriteName) then
		local knifeX = 0
		local percent = tonumber(value1) or 20
		if percent > 100 then
			percent = 100
		elseif percent < 0 then
			percent = 0
		end
		percent = percent / 100
		lastPercent = percent

		if getProperty('healthBar.flipX') == true then
			knifeX = getProperty('healthBar.x') + (getProperty('healthBar.barWidth') * percent)
		else
			knifeX = getProperty('healthBar.x') + getProperty('healthBar.barWidth') - (getProperty('healthBar.barWidth') * percent)
		end

		knifeDown = false

		makeLuaSprite(spriteName, imageName, knifeX - 80, 0)
		scaleObject(spriteName, 3, 3)

		local factor = 0.7

		if downscroll then
			setProperty(spriteName..".flipY", true)
			local knifeHeight = getProperty(spriteName..".frameHeight") * getProperty(spriteName..".scale.y")
			setProperty(spriteName..".y", getProperty('camHUD.scroll.y') + getProperty('camHUD.viewHeight') - knifeHeight)

			factor = 1 - factor
		end
		addLuaSprite(spriteName, true)
		setProperty(spriteName..".antialiasing", false)
		setProperty(spriteName..".x", getProperty(spriteName..".x") + (getProperty(spriteName..".frameWidth") * getProperty(spriteName..".scale.x") * 0.5))
		setObjectCamera(spriteName, 'hud')

		local targetX = getProperty(spriteName..'.x')
		local targetY = getProperty('healthBar.y') - (getProperty(spriteName..".frameHeight") * getProperty(spriteName..".scale.y") * factor)

		doTweenColor(spriteName.."Redify", spriteName, 'RED', 0.5)
		targetKnife = targetY

		if value2 ~= '' and getModSetting("heal") then
			if isNoteDisabled(value2) == false then
				table.insert(disabledNoteTypes, value2)
			end
		end

		callOnLuas("onSwoon", {value2}, true, true)
	elseif name == "Swoon" and luaSpriteExists(spriteName) then
		cancelTween(spriteName.."Redify")
		spawnTrail(spriteName, true)
		knifeDown = false
		removeLuaSprite(spriteName, true)
		removeLuaSprite(spriteName.."flash", true)
		if not getModSetting("heal") then
			onHealSpell()
			triggerEvent("DoHealAnimation", "", "")
		end
	end
end

function onTweenCompleted(tag)
	local spriteName = "swoonKnife"

	if tag == spriteName .. 'Redify' then
		knifeDown = true

		setProperty('swoonKnife.color', FlxColor("WHITE"))

		playSound('knight_cut')

		local currentY = getProperty(spriteName..'.y')
		local distance = targetKnife - currentY
		local images = 5
		local width = getProperty(spriteName..".frameWidth")
		local flashWidth = 10
		local flashOffset = 10
		local flashX = getMidpointX(spriteName) - (flashWidth*0.5)
		local flashY = currentY + flashOffset

		if downscroll then
			local knifeHeight = getProperty(spriteName..".frameHeight") * getProperty(spriteName..".scale.y")
			flashY = targetKnife - flashOffset + knifeHeight
		end

		makeLuaSprite(spriteName.."flash", '', flashX, flashY)
		makeGraphic(spriteName.."flash", flashWidth, math.abs(distance), 'WHITE')
		addLuaSprite(spriteName.."flash", true)
		setObjectCamera(spriteName.."flash", 'hud')
		setObjectOrder(spriteName.."flash", getObjectOrder(spriteName)-1)

		doTweenAlpha(spriteName.."flashTween", spriteName.."flash", 0, 0.2)

		spawnTrail(spriteName)
		for i = 1, images do
			setProperty(spriteName..'.y', currentY + (distance * (i/5)))
			spawnTrail(spriteName)
		end
		triggerEvent('Screen Shake','0,0','0.15,0.02')
	elseif tag == spriteName .. "flashTween" then
		removeLuaSprite(spriteName.."flash", true)
	end
end