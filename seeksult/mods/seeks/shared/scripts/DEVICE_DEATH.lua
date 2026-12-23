local characters = {
	['kris'] = "UndertaleSoul",
	['ralsei'] = "UndertaleSoul",
	['ralseich1'] = "UndertaleSoul",
	['susie'] = "UndertaleSoul",
	['bf'] = "FNF",
}
local defaultAnimation = "UndertaleSoul" -- Animation that plays if there's no specified one
local alwaysUseDefaultAnimation = false -- Force this to play no matter what
local tortureMode = false -- If on, the animation can not be skipped.
local fadeToBlackTime = 1 -- How long it takes for the screen to fade to black and restart

-- Anything past this point is not a setting >:( --

local assetFolder = "youactuallydiedinfnf"
local deathAnimation = defaultAnimation
local animationInfo = {}
local endingByDeath = false
local subStateName = "DEVICE_DEFEAT"
local lastSubstate = ''

local deathTime = 0

function getAnimation()
	if alwaysUseDefaultAnimation == true then
		return defaultAnimation
	end
	return characters[string.lower(boyfriendName)] or defaultAnimation
end

function onCustomSubstateCreate(stateName)
	lastSubstate = stateName
end

function onCustomSubstateDestroy()
	lastSubstate = ''
end

function onCustomSubstateUpdate(stateName, delta)
	if stateName == subStateName then
		deathTime = deathTime + delta

		local animationFinished = not tortureMode

		if deathAnimation == "Soul" or deathAnimation == "UndertaleSoul" then
			setProperty("camGame.followLerp", math.huge)

			local soulScale = animationInfo["SoulScale"]

			local speedMult = 3 * soulScale
			local velocityMult = 5 * speedMult
			local acceleration = 100 * speedMult

			if deathAnimation == "UndertaleSoul" then
				if deathTime > 0.8 and animationInfo["Break"] ~= true then
					animationInfo["Break"] = true
					playSound("break", 2)
					playAnim('SoulGameover', 'dead')
				elseif deathTime > 2 and animationInfo["Shatter"] ~= true then
					animationInfo["Shatter"] = true
					playSound("break2", 2)
					local soulX = getProperty("SoulGameover.x")
					local soulY = getProperty("SoulGameover.y")

					playSound("GameoverStuff/SoulGameoverLoop", 0, "CustomGameoverSong", true)
					soundFadeIn("CustomGameoverSong", 2, 0, 0.7)

					for i = 1, 4 do
						makeAnimatedLuaSprite("SoulGameoverShard"..i, assetFolder.."/soulgameoverpiece", soulX, soulY)

						addAnimationByPrefix("SoulGameoverShard"..i, 'shard', 'idle', 1, true)
		
						setProperty("SoulGameoverShard"..i..".antialiasing", false)
						scaleObject("SoulGameoverShard"..i, soulScale, soulScale)

						addLuaSprite("SoulGameoverShard"..i, true)
						insertToCustomSubstate("SoulGameoverShard"..i)
						setObjectCamera("SoulGameoverShard"..i, "other")
						playAnim("SoulGameoverShard"..i, 'shard', true, false, i-1)
						animationInfo["Shards"][i] = "SoulGameoverShard"..i

						if i == 1 then
							setProperty("SoulGameoverShard"..i..".velocity.x", -6 * velocityMult)
							setProperty("SoulGameoverShard"..i..".velocity.y", -13 * velocityMult)
						elseif i == 2 then
							setProperty("SoulGameoverShard"..i..".velocity.x", -5 * velocityMult)
							setProperty("SoulGameoverShard"..i..".velocity.y", -16 * velocityMult)
						elseif i == 3 then
							setProperty("SoulGameoverShard"..i..".velocity.x", 8 * velocityMult)
							setProperty("SoulGameoverShard"..i..".velocity.y", -13 * velocityMult)
						elseif i == 4 then
							setProperty("SoulGameoverShard"..i..".velocity.x", 7 * velocityMult)
							setProperty("SoulGameoverShard"..i..".velocity.y", -16 * velocityMult)
						end
					end
					removeLuaSprite("SoulGameover", true)
				elseif deathTime > 2 + (1 / speedMult) then
					animationFinished = true
					for entryNumber, spriteName in pairs(animationInfo["Shards"]) do
						setProperty(spriteName .. '.velocity.y', getProperty(spriteName .. '.velocity.y') + (acceleration * delta))
					end
				end
			end

			if animationFinished == true and keyPressed('accept') and endingByDeath == false then
				endingByDeath = true

				makeLuaSprite("GameoverEndFade", '', 0, 0)
				makeGraphic("GameoverEndFade", getProperty("camOther.viewWidth")+10, getProperty("camOther.viewHeight")+10, '000000')
				addLuaSprite("GameoverEndFade")
				insertToCustomSubstate("GameoverEndFade")
				setObjectCamera("GameoverEndFade", "other")
				setProperty("GameoverEndFade.alpha", 0)
				doTweenAlpha("GameoverEndingFade", "GameoverEndFade", 1, fadeToBlackTime)

				soundFadeOut("CustomGameoverSong", fadeToBlackTime, 0)
			elseif keyPressed('back') and endingByDeath == false then
				exitSong(false)
				endingByDeath = true
			end
		end
	end
end

function onTweenCompleted(tag)
	if tag == "GameoverEndingFade" and endingByDeath == true then
		restartSong(false)
	end
end

function onGameOver()
	deathAnimation = getAnimation()

	if deathAnimation ~= "FNF" and lastSubstate == '' then
		openCustomSubstate(subStateName, true)

		if deathAnimation == "Soul" or deathAnimation == "UndertaleSoul" then
			local soulX = getProperty("camOther.viewWidth")*0.5
			local soulY = getProperty("camOther.viewHeight")*0.5
			local soulScale = 3
			animationInfo["SoulScale"] = 3

			makeLuaSprite("SoulGameoverBackground", '', 0, 0)
			makeGraphic("SoulGameoverBackground", getProperty("camOther.viewWidth")+10, getProperty("camOther.viewHeight")+10, '000000')
			addLuaSprite("SoulGameoverBackground")
			insertToCustomSubstate("SoulGameoverBackground")
			setObjectCamera("SoulGameoverBackground", "other")

			makeAnimatedLuaSprite("SoulGameover", assetFolder.."/soulgameover", soulX, soulY)

			addAnimationByPrefix('SoulGameover', 'safe', 'alive', 1, true)
			addAnimationByPrefix('SoulGameover', 'dead', 'dead', 1, true)
		
			setProperty("SoulGameover.antialiasing", false)
			scaleObject("SoulGameover", soulScale, soulScale)

			animationInfo["Shards"] = {}

			addLuaSprite("SoulGameover")
			insertToCustomSubstate("SoulGameover")
			setObjectCamera("SoulGameover", "other")
			playAnim('SoulGameover', 'safe')

			setProperty("SoulGameover.x", soulX - (getProperty("SoulGameover.frameWidth") * soulScale * 0.5))
			setProperty("SoulGameover.y", soulY - (getProperty("SoulGameover.frameHeight") * soulScale * 0.5))
		end

		return Function_Stop
	end
end