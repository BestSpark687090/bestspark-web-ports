--Customization--
local targetCharacter = 'knight' -- Target character to have a trail (Should name it after script)
local trailSpeed = 0.17 -- Trail spawn rate in seconds (in the case of the default value every 1/10 of a second)
local trailColor = 'ffffff' -- The trail's color (in the case of the default value it's black because of the mode being "subtract")
local trailAlpha = 0.5 -- The trail's default alpha
local trailFade = true -- Should the trail fade out
local trailLife = 1 -- How long until the trail fades / despawns
local trailMode = "normal" -- Seems like only "add" and "subtract" work because psych
local velocity = {150, -1} -- Trail's velocity (automatically reverses X and Y if the characters are flipped on those axis)
local specialVelocity = { -- Change the velocity for specific animations
	["preproar"] = {100, -1},
	["roar"] = {700, 300},
}
--Customization--

local trailIds = {}
local trails = {}

local totalDelta = 0
local currentTime = 0

local trailName = "afterImageFor" .. targetCharacter

function newId(target)
	local id = (trailIds[target] or 0) + 1
	trailIds[target] = id

	return id
end

function spawnTrail(target)
	local myId = newId(target)
	local spriteName = trailName .. "_" .. target .. myId
	local imageName = getProperty(target .. '.imageFile')

	local animation = callMethod(target .. ".getAnimationName")
	local offsets = callMethod(target .. ".animOffsets.get", {animation})

	--debugPrint(getProperty(target .. ".animation.frameName"))

	makeAnimatedLuaSprite(spriteName, imageName, 0, 0)

	addAnimationByPrefix(spriteName, 'afterImage', getProperty(target .. ".animation.frameName"), 1, true);
	addOffset(spriteName, 'afterImage', offsets[1], offsets[2])

	local flipX = getProperty(target .. ".flipX")
	local flipY = getProperty(target .. ".flipY")

	setProperty(spriteName .. ".x", getProperty(target .. ".x"))
	setProperty(spriteName .. ".y", getProperty(target .. ".y"))
	setProperty(spriteName .. ".antialiasing", getProperty(target .. ".antialiasing"))
	setProperty(spriteName .. ".flipX", flipX)
	setProperty(spriteName .. ".flipY", flipY)

	local goalVelocity = specialVelocity[animation] or velocity

	if flipX == true then
		setProperty(spriteName .. ".velocity.x", -goalVelocity[1])
	else
		setProperty(spriteName .. ".velocity.x", goalVelocity[1])
	end	
	if flipY == true then
		setProperty(spriteName .. ".velocity.y", -goalVelocity[2])
	else
		setProperty(spriteName .. ".velocity.y", goalVelocity[2])
	end

	setProperty(spriteName .. ".alpha", trailAlpha)
	setProperty(spriteName .. ".color", FlxColor('#FF'..trailColor))
	setObjectOrder(spriteName, getObjectOrder(target)-1)
	setBlendMode(spriteName, trailMode)
	scaleObject(spriteName, getProperty(target .. ".scale.x"), getProperty(target .. ".scale.y"))
	if trailFade == true then
		doTweenAlpha(spriteName .. "AlphaTween", spriteName, 0, trailLife)
	end

	addLuaSprite(spriteName, false)
	playAnim(spriteName, 'afterImage', true)

	trails[spriteName] = currentTime + trailLife


	--debugPrint("spawned trail on " .. target)
end

function onUpdate(dt)
	currentTime = currentTime + dt
	totalDelta = totalDelta + dt

	if trailSpeed < totalDelta then
		totalDelta = totalDelta - trailSpeed
		
		if dadName == targetCharacter then
			spawnTrail('dad')
		end
		if gfName == targetCharacter then
			spawnTrail('gf')
		end
		if boyfriendName == targetCharacter then
			spawnTrail('boyfriend')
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