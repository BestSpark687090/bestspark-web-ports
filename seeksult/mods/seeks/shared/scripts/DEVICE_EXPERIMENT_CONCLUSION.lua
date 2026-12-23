local subStateName = "DEVICE_RESULTS"

local massParts = {}

local massX = 7
local massY = 4
local massName = "resultStarBoard_"
local scale = 2.8

local bounceStarted = false
local bounces = 4
local acceleration = 15
local currentVelocity = 0

local massTotalWidth = 0
local massTotalHeight = 0

local massXPos = 0
local massYPos = 0

local massXOffset = 0
local massYOffset = -155

local massSegmentWidth = 0
local massSegmentHeight = 0

local lastFrame = 0

local massXMovement = 0
local massYMovement = 0

local massDiagonalMovement = 120
local lastSubstate = ''

local rankSounds = {
	['t-rank'] = 'punch', -- Also cheer
	['s-rank'] = 'punch', -- Also cheer
	['a-rank'] = 'coin',
	['b-rank'] = 'coin',
	['c-rank'] = 'splat',
	['z-rank'] = 'splat',
}

function makeMass()
	massSegmentWidth = 0
	massSegmentHeight = 0

	massXPos = 0
	massYPos = 0
	massTotalWidth = 0
	massTotalHeight = 0
	massXMovement = 0
	massYMovement = 0

	for i = 1, massX do
		for v = 1, massY do
			local massObject = massName..'x'..i..'y'..v
			makeAnimatedLuaSprite(massObject, 'StarBg', (massSegmentWidth-1) * (i-1) + massXOffset, (massSegmentHeight-1) * (v-1) + massYOffset)
			addAnimationByPrefix(massObject, 'star', 'star', 10, true)
			addLuaSprite(massObject)
			setObjectCamera(massObject, "other")
			playAnim(massObject, 'star', true, false, lastFrame)
			setProperty(massObject..'.antialiasing', false)
			scaleObject(massObject, scale, scale)
			insertToCustomSubstate(massObject)

			massSegmentWidth = getProperty(massObject..'.frameWidth') * scale
			massSegmentHeight = getProperty(massObject..'.frameHeight') * scale

			massTotalWidth = massTotalWidth + massSegmentWidth

			table.insert(massParts, massObject)
		end
		massTotalHeight = massTotalHeight + massSegmentHeight
	end
end

function cleanMass()
	for _,i in pairs(massParts) do
		lastFrame = getProperty(i..'.animation.frameIndex')
		removeLuaSprite(i, true)
	end
	massParts = {}
end

local scoreScreenTimer = 0
local scoreScreenFlags = {}

function getDeltaruneTime(frames)
	return (1/30) * frames
end

function onCustomSubstateCreate(stateName)
	lastSubstate = stateName
	if stateName == subStateName then
		scoreScreenTimer = 0
		scoreScreenFlags = {}
		lastFrame = 0
		massX = 7
		massY = 4

		makeMass()

		bounceStarted = false
		bounces = 4
	end
end

function onCustomSubstateDestroy(stateName)
	if stateName == subStateName then
		cancelTween("ANY BUTTON COLOR TWEEN WHITE")
		cancelTween("ANY BUTTON COLOR TWEEN YELLOW")
	end
	lastSubstate = ''
end

function moveMass(x, y)
	x = math.floor(x)
	y = math.floor(y)

	massXPos = massXPos + x
	massYPos = massYPos + y

	for _,i in pairs(massParts) do
		setProperty(i..'.x', getProperty(i..'.x') + x)
		setProperty(i..'.y', getProperty(i..'.y') + y)
	end
end

local longestCombo = 0
local sickNotes = 0
local normalNotes = 0

function goodNoteHit(id, dir, noteType, isSus)
	if isSus == false then
		if getPropertyFromGroup('notes', id, 'rating') == 'sick' then
			sickNotes = sickNotes + 1
		else
			normalNotes = normalNotes + 1
		end
	end
end

function onUpdate()
	if combo > longestCombo then
		longestCombo = combo
	end
end

local fadeToBlackTime = 1

function onCustomSubstateUpdate(stateName, delta)
	if stateName == subStateName then
		if bounceStarted == false then
			bounceStarted = true
			moveMass(0, -1000)
		end

		if bounces > 0 then
			currentVelocity = currentVelocity - (acceleration*delta)

			moveMass(0, -currentVelocity)

			if massYPos >= 0 then
				moveMass(0, -massYPos)
				currentVelocity = -currentVelocity * 0.5
				bounces = bounces - 1
				playSound('Results/impact')
				if bounces == 0 then
					cleanMass()
					massX = massX + 1
					massY = massY + 1
					makeMass()
				end
			end
		else
			moveMass(-massXPos, -massYPos)

			massXMovement = massXMovement + massDiagonalMovement * delta
			if massXMovement > massSegmentWidth then
				massXMovement = massXMovement - massSegmentWidth
			end
			massYMovement = massYMovement + massDiagonalMovement * delta
			if massYMovement > massSegmentHeight then
				massYMovement = massYMovement - massSegmentHeight
			end

			moveMass(-massXMovement, massYMovement - massSegmentHeight)

			scoreScreenTimer = scoreScreenTimer + delta

			if not scoreScreenFlags["ResultsText"] and scoreScreenTimer >= getDeltaruneTime(25) then
				scoreScreenFlags["ResultsText"] = true
				playSound("Results/closeimpact")
				makeLuaText('ResultsScreen_ResultText', 'CONCERT RESULTS', getProperty('camOther.viewWidth'), 0, 150)
				setTextFont('ResultsScreen_ResultText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_ResultText', 26)
				setTextBorder('ResultsScreen_ResultText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_ResultText')
				setObjectCamera('ResultsScreen_ResultText', "other")
				insertToCustomSubstate('ResultsScreen_ResultText')

				makeLuaSprite('ResultsScreen_ResultLinesLeftDark', '', (getProperty('camOther.viewWidth') * 0.5) - 400, 162)
				makeGraphic('ResultsScreen_ResultLinesLeftDark', 200, 5, '000000')
				addLuaSprite('ResultsScreen_ResultLinesLeftDark')
				setObjectCamera('ResultsScreen_ResultLinesLeftDark', "other")
				insertToCustomSubstate('ResultsScreen_ResultLinesLeftDark')

				makeLuaSprite('ResultsScreen_ResultLinesLeft', '', (getProperty('camOther.viewWidth') * 0.5) - 400, 160)
				makeGraphic('ResultsScreen_ResultLinesLeft', 200, 5, 'FFFFFF')
				addLuaSprite('ResultsScreen_ResultLinesLeft')
				setObjectCamera('ResultsScreen_ResultLinesLeft', "other")
				insertToCustomSubstate('ResultsScreen_ResultLinesLeft')

				makeLuaSprite('ResultsScreen_ResultLinesRightDark', '', (getProperty('camOther.viewWidth') * 0.5) + 200, 162)
				makeGraphic('ResultsScreen_ResultLinesRightDark', 200, 5, '000000')
				addLuaSprite('ResultsScreen_ResultLinesRightDark')
				setObjectCamera('ResultsScreen_ResultLinesRightDark', "other")
				insertToCustomSubstate('ResultsScreen_ResultLinesRightDark')

				makeLuaSprite('ResultsScreen_ResultLinesRight', '', (getProperty('camOther.viewWidth') * 0.5) + 200, 160)
				makeGraphic('ResultsScreen_ResultLinesRight', 200, 5, 'FFFFFF')
				addLuaSprite('ResultsScreen_ResultLinesRight')
				setObjectCamera('ResultsScreen_ResultLinesRight', "other")
				insertToCustomSubstate('ResultsScreen_ResultLinesRight')
			end

			if not scoreScreenFlags["ResultsMissedSound"] and scoreScreenTimer >= getDeltaruneTime(53) then
				scoreScreenFlags["ResultsMissedSound"] = true
				playSound("Results/punch")
			end
			if not scoreScreenFlags["ResultsMissed"] and scoreScreenTimer >= getDeltaruneTime(54) then
				scoreScreenFlags["ResultsMissed"] = true
	
				makeLuaText('ResultsScreen_MissedText', 'MISSED   NOTES', 650, (getProperty('camOther.viewWidth') * 0.5)-325, 198)
				setTextFont('ResultsScreen_MissedText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_MissedText', 24)
				setTextAlignment('ResultsScreen_MissedText', "Left")
				setTextColor('ResultsScreen_MissedText', '9633FF')
				setTextBorder('ResultsScreen_MissedText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_MissedText')
				setObjectCamera('ResultsScreen_MissedText', "other")
				insertToCustomSubstate('ResultsScreen_MissedText')
	
				makeLuaText('ResultsScreen_MissedNumber', tostring(misses), 650, (getProperty('camOther.viewWidth') * 0.5)-325, 198)
				setTextFont('ResultsScreen_MissedNumber', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_MissedNumber', 24)
				setTextAlignment('ResultsScreen_MissedNumber', "Right")
				setTextColor('ResultsScreen_MissedNumber', '9633FF')
				setTextBorder('ResultsScreen_MissedNumber', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_MissedNumber')
				setObjectCamera('ResultsScreen_MissedNumber', "other")
				insertToCustomSubstate('ResultsScreen_MissedNumber')
			end

			if not scoreScreenFlags["ResultsHitSound"] and scoreScreenTimer >= getDeltaruneTime(67) then
				scoreScreenFlags["ResultsHitSound"] = true
				playSound("Results/punch")
			end
			if not scoreScreenFlags["ResultsHit"] and scoreScreenTimer >= getDeltaruneTime(68) then
				scoreScreenFlags["ResultsHit"] = true
	
				makeLuaText('ResultsScreen_HitText', 'NORMAL   NOTES', 650, (getProperty('camOther.viewWidth') * 0.5)-325, 246)
				setTextFont('ResultsScreen_HitText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_HitText', 24)
				setTextAlignment('ResultsScreen_HitText', "Left")
				setTextBorder('ResultsScreen_HitText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_HitText')
				setObjectCamera('ResultsScreen_HitText', "other")
				insertToCustomSubstate('ResultsScreen_HitText')
	
				makeLuaText('ResultsScreen_HitNumber', tostring(normalNotes), 650, (getProperty('camOther.viewWidth') * 0.5)-325, 246)
				setTextFont('ResultsScreen_HitNumber', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_HitNumber', 24)
				setTextAlignment('ResultsScreen_HitNumber', "Right")
				setTextBorder('ResultsScreen_HitNumber', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_HitNumber')
				setObjectCamera('ResultsScreen_HitNumber', "other")
				insertToCustomSubstate('ResultsScreen_HitNumber')
			end

			if not scoreScreenFlags["ResultsGoodHitSound"] and scoreScreenTimer >= getDeltaruneTime(81) then
				scoreScreenFlags["ResultsGoodHitSound"] = true
				playSound("Results/punch")
			end
			if not scoreScreenFlags["ResultsGoodHit"] and scoreScreenTimer >= getDeltaruneTime(82) then
				scoreScreenFlags["ResultsGoodHit"] = true
	
				makeLuaText('ResultsScreen_GoodHitText', 'GOLD   NOTES', 650, (getProperty('camOther.viewWidth') * 0.5)-325, 294)
				setTextFont('ResultsScreen_GoodHitText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_GoodHitText', 24)
				setTextAlignment('ResultsScreen_GoodHitText', "Left")
				setTextColor('ResultsScreen_GoodHitText', 'FFFF00')
				setTextBorder('ResultsScreen_GoodHitText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_GoodHitText')
				setObjectCamera('ResultsScreen_GoodHitText', "other")
				insertToCustomSubstate('ResultsScreen_GoodHitText')
	
				makeLuaText('ResultsScreen_GoodHitNumber', tostring(sickNotes), 650, (getProperty('camOther.viewWidth') * 0.5)-325, 294)
				setTextFont('ResultsScreen_GoodHitNumber', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_GoodHitNumber', 24)
				setTextAlignment('ResultsScreen_GoodHitNumber', "Right")
				setTextColor('ResultsScreen_GoodHitNumber', 'FFFF00')
				setTextBorder('ResultsScreen_GoodHitNumber', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_GoodHitNumber')
				setObjectCamera('ResultsScreen_GoodHitNumber', "other")
				insertToCustomSubstate('ResultsScreen_GoodHitNumber')
			end

			if not scoreScreenFlags["ResultsComboSound"] and scoreScreenTimer >= getDeltaruneTime(95) then
				scoreScreenFlags["ResultsComboSound"] = true
				playSound("Results/punch")
			end
			if not scoreScreenFlags["ResultsCombo"] and scoreScreenTimer >= getDeltaruneTime(96) then
				scoreScreenFlags["ResultsCombo"] = true
	
				makeLuaText('ResultsScreen_ComboText', 'LONGEST   COMBO', 650, (getProperty('camOther.viewWidth') * 0.5)-325, 342)
				setTextFont('ResultsScreen_ComboText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_ComboText', 24)
				setTextAlignment('ResultsScreen_ComboText', "Left")
				setTextBorder('ResultsScreen_ComboText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_ComboText')
				setObjectCamera('ResultsScreen_ComboText', "other")
				insertToCustomSubstate('ResultsScreen_ComboText')
	
				makeLuaText('ResultsScreen_ComboNumber', tostring(longestCombo), 650, (getProperty('camOther.viewWidth') * 0.5)-325, 342)
				setTextFont('ResultsScreen_ComboNumber', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_ComboNumber', 24)
				setTextAlignment('ResultsScreen_ComboNumber', "Right")
				setTextBorder('ResultsScreen_ComboNumber', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_ComboNumber')
				setObjectCamera('ResultsScreen_ComboNumber', "other")
				insertToCustomSubstate('ResultsScreen_ComboNumber')
			end

			if not scoreScreenFlags["ResultsScoreSound"] and scoreScreenTimer >= getDeltaruneTime(109) then
				scoreScreenFlags["ResultsScoreSound"] = true
				playSound("Results/punch")
			end
			if not scoreScreenFlags["ResultsScoreCreate"] and scoreScreenTimer >= getDeltaruneTime(110) then
				scoreScreenFlags["ResultsScoreCreate"] = true
				scoreScreenFlags["ResultsScoreLast"] = scoreScreenTimer
				scoreScreenFlags["ResultsScoreLastAmount"] = 0
	
				makeLuaText('ResultsScreen_ScoreText', 'TOTAL   SCORE', 650, (getProperty('camOther.viewWidth') * 0.5)-325, 390)
				setTextFont('ResultsScreen_ScoreText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_ScoreText', 24)
				setTextAlignment('ResultsScreen_ScoreText', "Left")
				setTextBorder('ResultsScreen_ScoreText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_ScoreText')
				setObjectCamera('ResultsScreen_ScoreText', "other")
				insertToCustomSubstate('ResultsScreen_ScoreText')
	
				makeLuaText('ResultsScreen_ScoreNumber', '', 650, (getProperty('camOther.viewWidth') * 0.5)-325, 390)
				setTextFont('ResultsScreen_ScoreNumber', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_ScoreNumber', 24)
				setTextAlignment('ResultsScreen_ScoreNumber', "Right")
				setTextBorder('ResultsScreen_ScoreNumber', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_ScoreNumber')
				setObjectCamera('ResultsScreen_ScoreNumber', "other")
				insertToCustomSubstate('ResultsScreen_ScoreNumber')
			end
			if scoreScreenFlags["ResultsScoreCreate"] == true and scoreScreenTimer >= scoreScreenFlags["ResultsScoreLast"] + getDeltaruneTime(2) then
				scoreScreenFlags["ResultsScoreLast"] = scoreScreenTimer

				if not scoreScreenFlags["Change"] then
					scoreScreenFlags["Change"] = 200
				end
				
				local change = scoreScreenFlags["Change"] or 200
				if score < 0 then
					change = -change
				end

				scoreScreenFlags["Changed"] = (scoreScreenFlags["Changed"] or 0) + math.abs(change)
				if scoreScreenFlags["Changed"] >= scoreScreenFlags["Change"] * 10 then
					scoreScreenFlags["Changed"] = 0
					scoreScreenFlags["Change"] = math.floor(scoreScreenFlags["Change"]*2)
				end
				
				scoreScreenFlags["ResultsScoreLastAmount"] = scoreScreenFlags["ResultsScoreLastAmount"] + change

				local reached = (scoreScreenFlags["ResultsScoreLastAmount"] > score and score > 0) or (scoreScreenFlags["ResultsScoreLastAmount"] < score and score < 0)

				if reached or score == 0 or keyPressed('accept') then
					scoreScreenFlags["ResultsScoreLastAmount"] = score
					scoreScreenFlags["ResultsScoreCreate"] = 'End'
				end

				stopSound("ScoreBump")
				playSound("Results/bump", 0.8, "ScoreBump")

				setProperty('ResultsScreen_ScoreNumber.text', tostring(math.floor(scoreScreenFlags["ResultsScoreLastAmount"])))
			end

			if not scoreScreenFlags["DrumrollSound"] and scoreScreenTimer >= scoreScreenFlags["ResultsScoreLast"] + getDeltaruneTime(14) then
				scoreScreenFlags["DrumrollSound"] = true
				playSound("Results/drums")
			end
			if not scoreScreenFlags["FinalText"] and scoreScreenTimer >= scoreScreenFlags["ResultsScoreLast"] + getDeltaruneTime(29) then
				scoreScreenFlags["FinalText"] = true
				local finalSound = rankSounds[string.lower(ratingName)] or 'splat'
				playSound("Results/" .. finalSound)

				if finalSound == 'punch' then
					playSound("Results/cheer", 1.2)
				end

				if string.lower(ratingName) == 'z-rank' then
					scoreScreenFlags["RankSong"] = 'ChangeSong'
					scoreScreenFlags["RankSongVolume"] = 0.8
				else
					scoreScreenFlags["RankSong"] = 'NesSong'
					scoreScreenFlags["RankSongVolume"] = 0.5
				end

				makeLuaText('ResultsScreen_FinalText', string.upper(ratingName), getProperty('camOther.viewWidth'), 0, 453)
				setTextFont('ResultsScreen_FinalText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_FinalText', 100)
				setTextColor('ResultsScreen_FinalText', 'FFFF00')
				setTextBorder('ResultsScreen_FinalText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_FinalText')
				setObjectCamera('ResultsScreen_FinalText', "other")
				insertToCustomSubstate('ResultsScreen_FinalText')
			end
			if not scoreScreenFlags["FinalSong"] and scoreScreenTimer >= scoreScreenFlags["ResultsScoreLast"] + getDeltaruneTime(59) then
				scoreScreenFlags["FinalSong"] = true
				playSound("Results/" .. scoreScreenFlags["RankSong"], scoreScreenFlags["RankSongVolume"], 'ResultsScreen_Song', true)

				makeLuaText('ResultsScreen_StartText', "PRESS   ANY   BUTTON", getProperty('camOther.viewWidth'), 0, 573)
				setTextFont('ResultsScreen_StartText', 'fnt_8bit.ttf')
				setTextSize('ResultsScreen_StartText', 23)
				setTextColor('ResultsScreen_StartText', 'FFFF00')
				setTextBorder('ResultsScreen_StartText', 2, 'Black', 'Shadow')
				addLuaText('ResultsScreen_StartText')
				setObjectCamera('ResultsScreen_StartText', "other")
				insertToCustomSubstate('ResultsScreen_StartText')
				scoreScreenFlags["AnyButtonTweenSpeed"] = 0.33
				doTweenColor("ANY BUTTON COLOR TWEEN WHITE", 'ResultsScreen_StartText', 'FFFFFF', scoreScreenFlags["AnyButtonTweenSpeed"])
			end

			if scoreScreenFlags["FinalSong"] and not scoreScreenFlags["EndingSong"] then
				if keyJustPressed("back") or keyJustPressed("pause") or keyJustPressed("accept") then
					scoreScreenFlags["EndingSong"] = true

					makeLuaSprite("ResultsScreenEndFade", '', 0, 0)
					makeGraphic("ResultsScreenEndFade", getProperty("camOther.viewWidth")+10, getProperty("camOther.viewHeight")+10, '000000')
					addLuaSprite("ResultsScreenEndFade")
					insertToCustomSubstate("ResultsScreenEndFade")
					setObjectCamera("ResultsScreenEndFade", "other")
					setProperty("ResultsScreenEndFade.alpha", 0)
					doTweenAlpha("ResultsScreenEndFade", "ResultsScreenEndFade", 1, fadeToBlackTime)

					makeLuaSprite("ResultsScreenEndFadeOther", '', 0, 0)
					makeGraphic("ResultsScreenEndFadeOther", getProperty("camOther.viewWidth")+10, getProperty("camOther.viewHeight")+10, '000000')
					addLuaSprite("ResultsScreenEndFadeOther", true)
					setObjectCamera("ResultsScreenEndFadeOther", "other")
					setProperty("ResultsScreenEndFadeOther.alpha", 0)
					doTweenAlpha("ResultsScreenEndFadeOther", "ResultsScreenEndFadeOther", 1, fadeToBlackTime)

					soundFadeOut('ResultsScreen_Song', fadeToBlackTime, 0)

					runTimer("ResultsScreenSongEndFade")
				end
			end
		end
	end
end

function onTimerCompleted(tag)
	if tag == "ResultsScreenSongEndFade" then
		endSong()
	end
end

function onTweenCompleted(tag)
	if tag == "ANY BUTTON COLOR TWEEN WHITE" then
		doTweenColor("ANY BUTTON COLOR TWEEN YELLOW", 'ResultsScreen_StartText', 'FFFF00', scoreScreenFlags["AnyButtonTweenSpeed"])
	elseif tag == "ANY BUTTON COLOR TWEEN YELLOW" then
		doTweenColor("ANY BUTTON COLOR TWEEN WHITE", 'ResultsScreen_StartText', 'FFFFFF', scoreScreenFlags["AnyButtonTweenSpeed"])
	end
end

function onEndSong()
	if lastSubstate == '' then
		openCustomSubstate(subStateName, true)
		return Function_Stop
	end
end