local boyfriendLosing = false
local dadLosing = false
function onStartCountdown()
setProperty('health', 2)
end

function onUpdate(elapsed)
function onMoveCamera(focus)
	if focus == 'boyfriend' then
		-- called when the camera focus on boyfriend
	elseif focus == 'dad' then
		setProperty('camFollowPos.y',getProperty('camFollowPos.y') + (math.sin(currentBeat) * 0.6))
	end
end
songPos = getSongPosition()
local currentBeat = (songPos/5000)*(curBpm/60)
local currentBeat2 = (songPos/500)*(curBpm/60)
setCharacterY('dad',getCharacterY('dad') + (math.sin(currentBeat) * 0.3))
setPropertyFromClass('ClientPrefs', 'ghostTapping', true)
noteTweenY('defaultPlayerStrumY0', 4, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 0) * 150), 0.001)
noteTweenY('defaultPlayerStrumY1', 5, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 1) * 150), 0.001)
noteTweenY('defaultPlayerStrumY2', 6, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 2) * 150), 0.001)
noteTweenY('defaultPlayerStrumY3', 7, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 3) * 150), 0.001)

noteTweenY('defaultPlayerStrumY0', 0, ((screenHeight / 2) - (150 / 1)) + (math.cos((currentBeat2) + 4) * 150), 0.001)
noteTweenY('defaultPlayerStrumY1', 1, ((screenHeight / 2) - (150 / 1)) + (math.cos((currentBeat2) + 5) * 150), 0.001)
noteTweenY('defaultPlayerStrumY2', 2, ((screenHeight / 2) - (150 / 1)) + (math.cos((currentBeat2) + 6) * 150), 0.001)
noteTweenY('defaultPlayerStrumY3', 3, ((screenHeight / 2) - (150 / 1)) + (math.cos((currentBeat2) + 7) * 150), 0.001)

noteTweenX(defaultPlayerStrumX0, 4, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 0) * 350), 0.001)
noteTweenX(defaultPlayerStrumX1, 5, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 1) * 350), 0.001)
noteTweenX(defaultPlayerStrumX2, 6, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 2) * 350), 0.001)
noteTweenX(defaultPlayerStrumX3, 7, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 3) * 350), 0.001)

noteTweenX('fake1', 0, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (4) * 2) * 350), 0.001)
noteTweenX('fake2', 1, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (5) * 2) * 350), 0.001)
noteTweenX('fake3', 2, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (6) * 2) * 350), 0.001)
noteTweenX('fake4', 3, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (7) * 2) * 350), 0.001)

noteTweenAngle('lk1', 0,  ((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 0) * 360), 0.001)
noteTweenAngle('lk2', 1,((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 1) * 360), 0.001)
noteTweenAngle('lk3', 2, ((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 2) * 360), 0.001)
noteTweenAngle('lk4', 3, ((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 3) * 360), 0.001)

noteTweenAngle('defaultPlayerStrumX0', 4,  ((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 4) * 360), 0.001)
noteTweenAngle('defaultPlayerStrumX1', 5,((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 5) * 360), 0.001)
noteTweenAngle('defaultPlayerStrumX2', 6, ((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 6) * 360), 0.001)
noteTweenAngle('defaultPlayerStrumX3', 7, ((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 7) * 360), 0.001)
setPropertyFromClass('PlayState', 'SONG.speed', 2.8 + (math.sin(currentBeat) * 0.6));
if nothing or nothing or nothing then
endSong()
end
setPropertyFromClass('ClientPrefs', 'downScroll', true)
setPropertyFromClass('ClientPrefs', 'middleScroll', false)
function opponentNoteHit(id, direction, noteType, isSustainNote)
cameraShake(game, 0.015, 0.2)
cameraSetTarget('dad')
characterPlayAnim('gf', 'scared', true)
doTweenZoom('camerazoom','camGame',1.05,0.15,'quadInOut')
setProperty('health', getProperty('health') - 1 * ((getProperty('health')/22))/6)
end
function goodNoteHit(id, direction, noteType, isSustainNote)
if direction == 0 then
noteTweenX('defaultPlayerStrumX0', 4, defaultPlayerStrumX3, 0.001)
noteTweenX('defaultPlayerStrumX1', 7, defaultPlayerStrumX0, 0.001)
elseif direction == 1 then
noteTweenX('defaultPlayerStrumX2', 5, defaultPlayerStrumX2, 0.001)
noteTweenX('defaultPlayerStrumX3', 6, defaultPlayerStrumX1, 0.001)
elseif direction == 2 then
noteTweenX('defaultPlayerStrumX4', 6, defaultPlayerStrumX2, 0.001)
noteTweenX('defaultPlayerStrumX5', 5, defaultPlayerStrumX1, 0.001)
elseif direction == 3 then
noteTweenX('defaultPlayerStrumX6', 4, defaultPlayerStrumX0, 0.001)
noteTweenX('defaultPlayerStrumX7', 7, defaultPlayerStrumX3, 0.001)
end
end
function noteMiss(direction)
setProperty('health', getProperty('health') + 0.025)
end
function noteMissPress(direction)
setProperty('health', getProperty('health') + 0.025)
end
if getProperty('health') > 1.6 then
doTweenAlpha('iconDadFadeEventTween', 'iconP2', 0, 0.25, 'linear');
dadLosing = true
else
if dadLosing == true then
doTweenAlpha('iconDadFadeEventTween', 'iconP2', 1, 0.25, 'linear');
dadLosing = false
end
end
if getProperty('health') < 0.4 then
doTweenAlpha('iconBFFadeEventTween', 'iconP1', 0, 0.25, 'linear');
boyfriendLosing = true
else
if boyfriendLosing == true then
doTweenAlpha('iconBFFadeEventTween', 'iconP1', 1, 0.25, 'linear');
boyfriendLosing = false
end
end
end

function onCreatePost()
	makeLuaText("message", "Song by hortas", 500, 30, 50)
	setTextAlignment("message", "left")
	addLuaText("message")
 
	makeLuaText("engineText", "delirium - Manny Engine (PE 0.5.2h)", 500, 30, 30)
	setTextAlignment("engineText", "left")
	addLuaText("engineText")
 
	if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
		setProperty('message.y', 680)
		setProperty('engineText.y', 660)
	end
 end