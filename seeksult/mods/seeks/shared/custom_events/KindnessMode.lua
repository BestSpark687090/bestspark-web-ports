luaDebugMode = true

local enabled = false -- If kindness mode is enabled immediately
local doTween = true -- Looks fancy but if you want turn this off

local currentState = not enabled
local isTweening = false
local tweenTime = 0
local tweenStart = 0
local elapsedTime = 0
local ease = "sineIn"

local countdownHit = false

local tweenPrefix = "KindnessModeEventTween_"
local objectPrefix = "KindnessModeObject_"

local noteSize = 77.5
local noteDistance = 2
local xOffs = 0
local yOffs = -50
local strumPositions = {
	Player = {
		{X = 640 + xOffs - (noteSize * (noteDistance + 1)), Y = 368 + yOffs, R = 90},
		{X = 563 + xOffs, Y = 368 + (noteSize * (noteDistance)) + yOffs, R = 0},
		{X = 563 + xOffs, Y = 368 - (noteSize * (noteDistance)) + yOffs, R = 180},
		{X = 640 + xOffs + (noteSize * (noteDistance - 1)), Y = 368 + yOffs, R = -90},
	},
	Opponent = {
		{X = 1280 + noteSize, Y = 60, R = 0},
		{X = 1280 + (noteSize * 2), Y = 60, R = 0},
		{X = 1280 + (noteSize * 3), Y = 60, R = 0},
		{X = 1280 + (noteSize * 4), Y = 60, R = 0},
	},
}
local defaultStrumPositions = {}
local kindnessSprites = {}

function onCountdownStarted()
	countdownHit = true

	local bounds = noteSize * noteDistance * 2
	makeLuaSprite(objectPrefix.."BattleBG", '', 640 - (bounds*0.5) - (noteSize*0.5) + xOffs, 368 - (bounds*0.5) + (noteSize*0.5) + yOffs)
	makeGraphic(objectPrefix.."BattleBG", bounds + (noteSize*0.5), bounds + (noteSize*0.5), '000000')
	setObjectCamera(objectPrefix.."BattleBG", 'hud')
	setProperty(objectPrefix.."BattleBG.alpha", getKindnessObjectAlpha(objectPrefix.."BattleBG"))
	addLuaSprite(objectPrefix.."BattleBG")

	makeLuaSprite(objectPrefix.."BattleFrame", 'BattleFrame', getProperty(objectPrefix.."BattleBG.x"), getProperty(objectPrefix.."BattleBG.y"))
	setProperty(objectPrefix.."BattleFrame.antialiasing", false)
	setObjectCamera(objectPrefix.."BattleFrame", 'hud')
	scaleObject(objectPrefix.."BattleFrame", getProperty(objectPrefix.."BattleBG.frameWidth")/32, getProperty(objectPrefix.."BattleBG.frameHeight")/32)
	addLuaSprite(objectPrefix.."BattleFrame")

	makeLuaSprite(objectPrefix.."BattleSoul", 'soul', getProperty(objectPrefix.."BattleBG.x"), getProperty(objectPrefix.."BattleBG.y"))
	setProperty(objectPrefix.."BattleSoul.antialiasing", false)
	setProperty(objectPrefix.."BattleSoul.color", FlxColor('#00a200'))
	setObjectCamera(objectPrefix.."BattleSoul", 'hud')
	scaleObject(objectPrefix.."BattleSoul", getProperty(objectPrefix.."BattleBG.frameWidth")/32, getProperty(objectPrefix.."BattleBG.frameHeight")/32)
	setProperty(objectPrefix.."BattleSoul.x", getProperty(objectPrefix.."BattleSoul.x") + (getProperty(objectPrefix.."BattleBG.frameWidth")*0.25))
	setProperty(objectPrefix.."BattleSoul.y", getProperty(objectPrefix.."BattleSoul.y") + (getProperty(objectPrefix.."BattleBG.frameHeight")*0.25))
	addLuaSprite(objectPrefix.."BattleSoul", true)

	kindnessSprites = {
		"BattleBG",
		"BattleFrame",
		"BattleSoul",
	}
end

function onEvent(eventName, value1, value2)
	if eventName == "KindnessMode" then
		local enable = string.lower(value1)
		if enable == 'true' then
			enabled = true
		elseif enable == 'false' then
			enabled = false
		else
			enabled = not enabled
		end
		local tweenDuration = tonumber(value2) or 0.8
		if doTween then
			tweenTime = tweenDuration
		else
			tweenTime = 0
		end
	end
end

function getKindnessObjectAlpha(target)
	if target == objectPrefix .. "BattleBG" then
		return 0.7
	end 
	return 1
end

function onUpdate(delta)
	if not countdownHit then return end

	defaultStrumPositions = {
		Player = {
			{X = defaultPlayerStrumX0, Y = defaultPlayerStrumY0, R = 0},
			{X = defaultPlayerStrumX1, Y = defaultPlayerStrumY1, R = 0},
			{X = defaultPlayerStrumX2, Y = defaultPlayerStrumY2, R = 0},
			{X = defaultPlayerStrumX3, Y = defaultPlayerStrumY3, R = 0},
		},
		Opponent = {
			{X = defaultOpponentStrumX0, Y = defaultOpponentStrumY0, R = 0},
			{X = defaultOpponentStrumX1, Y = defaultOpponentStrumY1, R = 0},
			{X = defaultOpponentStrumX2, Y = defaultOpponentStrumY2, R = 0},
			{X = defaultOpponentStrumX3, Y = defaultOpponentStrumY3, R = 0},
		},
	}

	elapsedTime = elapsedTime + delta

	if isTweening == true and tweenStart + tweenTime < elapsedTime then
		isTweening = false
		currentState = enabled
	end

	if currentState ~= enabled and isTweening == false then
		local goals = strumPositions
		local targetAlpha = 1
		if not enabled then
			goals = defaultStrumPositions
			targetAlpha = 0
		end

		debugPrint("Tween started")

		tweenStart = elapsedTime

		if tweenTime == 0 or not doTween then
			for i = 0, 3 do
				setPropertyFromGroup('playerStrums', i, 'x', goals.Player[i+1].X)
				setPropertyFromGroup('playerStrums', i, 'y', goals.Player[i+1].Y)
				setPropertyFromGroup('playerStrums', i, 'angle', goals.Player[i+1].R)
			end
			for i = 0, 3 do
				setPropertyFromGroup('opponentStrums', i, 'x', goals.Opponent[i+1].X)
				setPropertyFromGroup('opponentStrums', i, 'y', goals.Opponent[i+1].Y)
				setPropertyFromGroup('opponentStrums', i, 'angle', goals.Opponent[i+1].R)
			end

			for _,i in pairs(kindnessSprites) do
				setProperty(objectPrefix .. i .. '.alpha', getKindnessObjectAlpha(objectPrefix..i) * targetAlpha)
			end
			currentState = enabled
		else
			isTweening = true
			local tweenOptions = {['ease'] = ease}
			for i = 0, 3 do
				local targetX = goals.Player[i+1].X
				local targetY = goals.Player[i+1].Y
				local targetDirection = goals.Player[i+1].R
				local object = 'playerStrums.members[' .. i .. ']'
				local properties = {x = targetX, y = targetY, direction = targetDirection+90}

				startTween(tweenPrefix .. "Player" .. i, object, properties, tweenTime, tweenOptions)

				local targetX = goals.Opponent[i+1].X
				local targetY = goals.Opponent[i+1].Y
				local targetDirection = goals.Opponent[i+1].R
				local object = 'opponentStrums.members[' .. i .. ']'
				local properties = {x = targetX, y = targetY, direction = targetDirection+90}

				startTween(tweenPrefix .. "Opponent" .. i, object, properties, tweenTime, tweenOptions)
			end

			for _,i in pairs(kindnessSprites) do
				startTween(tweenPrefix .. "Object" .. i, objectPrefix..i, {alpha = getKindnessObjectAlpha(objectPrefix..i) * targetAlpha}, tweenTime)
			end
		end
	end

	for i = 0, getProperty('notes.length')-1 do
		local mustPress = getPropertyFromGroup('notes', i, 'mustPress')
		if mustPress then
			local noteDir = getPropertyFromGroup('notes', i, 'noteData')
			local sustain = getPropertyFromGroup('notes', i, 'isSustainNote')
			local newAngle = -(getPropertyFromGroup('playerStrums', noteDir, 'direction') - 90)
			if sustain then
				--setPropertyFromGroup('notes', i, 'copyX', false)
				--setPropertyFromGroup('notes', i, 'copyY', false)
				--setPropertyFromGroup('notes', i, 'copyAngle', false)
				setPropertyFromGroup('notes', i, 'offsetAngle', newAngle + 180)
				--setPropertyFromGroup('notes', i, 'angle', newAngle + 180)
			else
				setPropertyFromGroup('notes', i, 'offsetAngle', newAngle)
			end
		end
	end
end