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
    noteTweenY('defaultPlayerStrumY1', 5, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 1) * 220), 0.001)
    noteTweenY('defaultPlayerStrumY2', 6, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 2) * 500), 0.001)
    noteTweenY('defaultPlayerStrumY3', 7, ((screenHeight / 2) - (78.5 / 1.5)) + (math.cos((currentBeat2) + 3) * 221), 0.001)
    
    noteTweenX(defaultPlayerStrumX0, 4, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 0) * 450), 0.001)
    noteTweenX(defaultPlayerStrumX1, 5, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 1) * 372), 0.002)
    noteTweenX(defaultPlayerStrumX2, 6, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 2) * 503), 0.004)
    noteTweenX(defaultPlayerStrumX3, 7, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + 3) * 254), 0.003)
    
    noteTweenX('fake1', 0, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (4) * 2) * 35545340), 0.001)
    noteTweenX('fake2', 1, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (5) * 2) * 355435340), 0.001)
    noteTweenX('fake3', 2, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (6) * 2) * 355435430), 0.001)
    noteTweenX('fake4', 3, ((screenWidth/1.5) - (350/1.5)) + (math.sin((currentBeat2) + (7) * 2) * 355433450), 0.001)
    
    noteTweenAngle('lk1', 0,  ((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 0) * 365435430), 0.001)
    noteTweenAngle('lk2', 1,((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 1) * 360543453), 0.001)
    noteTweenAngle('lk3', 2, ((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 2) * 365435340), 0.001)
    noteTweenAngle('lk4', 3, ((screenWidth/1.5) - (360/1.5)) + (math.sin((currentBeat2) + 3) * 365435430), 0.001)
    
    noteTweenAngle('defaultPlayerStrumX0', 4,  ((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 4) * 360), 0.001)
    noteTweenAngle('defaultPlayerStrumX1', 5,((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 5) * 360), 0.001)
    noteTweenAngle('defaultPlayerStrumX2', 6, ((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 6) * 360), 0.001)
    noteTweenAngle('defaultPlayerStrumX3', 7, ((screenWidth / 3) - (360 / 3)) + (math.sin((currentBeat2) + 7) * 360), 0.001)
    setPropertyFromClass('PlayState', 'SONG.speed', 2.8 + (math.sin(currentBeat) * 0.6));
end

function onCreatePost()
	makeLuaText("message", "Fuck you. You're done. (Song by Maevings)", 500, 30, 50)
	setTextAlignment("message", "left")
	addLuaText("message")
 
	makeLuaText("engineText", "opposition - Manny Engine (PE 0.5.2h)", 500, 30, 30)
	setTextAlignment("engineText", "left")
	addLuaText("engineText")
 
	if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
		setProperty('message.y', 680)
		setProperty('engineText.y', 660)
	end
 end