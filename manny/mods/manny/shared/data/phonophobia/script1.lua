function opponentNoteHit()
triggerEvent('Screen Shake', '0.1, 0.01', '0.1, 0.01');
health = getProperty('health')
setProperty('health', health- 0.000);	
end

function onUpdate(elapsed)
	if curStep == 0 then
		started = true
	end
songPos = getSongPosition()
local currentBeat = (songPos/5000)*(curBpm/60)
doTweenY('opponentmove', 'dad', -400 - 400*math.sin((currentBeat+12*12)*math.pi), 2)
doTweenX('disruptor2', 'disruptor2.scale', 0 - 50*math.sin((currentBeat+1*0.1)*math.pi), 6)
doTweenY('disruptor2', 'disruptor2.scale', 0 - 31*math.sin((currentBeat+1*1)*math.pi), 6)
	if started == true then
		noteTweenY('player1', 4, defaultPlayerStrumY3 - 300*math.sin((currentBeat+2*0.5)*math.pi), 4)
		noteTweenY('player2', 5, defaultPlayerStrumY1 + 300*math.sin((currentBeat+1*0.2)*math.pi), 3)
		noteTweenY('player3', 6, defaultPlayerStrumY0 - 300*math.sin((currentBeat+-1*0.1)*math.pi), 2)
		noteTweenY('player4', 7, defaultPlayerStrumY2 +	300*math.sin((currentBeat+-2*0.3)*math.pi), 1)
		noteTweenY('opponent1', 0, defaultOpponentStrumY3 + 300*math.sin((currentBeat+8*0.1)*math.pi), 1)
		noteTweenY('opponent2', 1, defaultOpponentStrumY1 - 300*math.sin((currentBeat+7*0.4)*math.pi), 2)
		noteTweenY('opponent3', 2, defaultOpponentStrumY0 + 300*math.sin((currentBeat+6*0.2)*math.pi), 3)
		noteTweenY('opponent4', 3, defaultOpponentStrumY2 - 300*math.sin((currentBeat+5*0.7)*math.pi), 4)
		noteTweenX('playerx1', 4, defaultPlayerStrumX0 + 600*math.sin((currentBeat+2*0.3)*math.pi), 4)
		noteTweenX('playerx2', 5, defaultPlayerStrumX1 - 600*math.sin((currentBeat+1*0.5)*math.pi), 3)
		noteTweenX('playerx3', 6, defaultPlayerStrumX2 + 600*math.sin((currentBeat+-1*0.8)*math.pi), 2)
		noteTweenX('playerx4', 7, defaultPlayerStrumX3 - 600*math.sin((currentBeat+-2*0.2)*math.pi), 1)
		noteTweenX('opponentx1', 0, defaultOpponentStrumX0 - 600*math.sin((currentBeat+8*0.1)*math.pi), 1)
		noteTweenX('opponentx2', 1, defaultOpponentStrumX1 + 600*math.sin((currentBeat+7*0.9)*math.pi), 2)
		noteTweenX('opponentx3', 2, defaultOpponentStrumX2 - 600*math.sin((currentBeat+6*0.1)*math.pi), 3)
		noteTweenX('opponentx4', 3, defaultOpponentStrumX3 + 600*math.sin((currentBeat+5*0.2)*math.pi), 4)
	end
end

function onCreatePost()
	makeLuaText("message", "Fuck you. (Song by TPTF)", 500, 30, 50)
	setTextAlignment("message", "left")
	addLuaText("message")
 
	makeLuaText("engineText", "phonophobia - Manny Engine (PE 0.5.1)", 500, 30, 30)
	setTextAlignment("engineText", "left")
	addLuaText("engineText")
 
	if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
		setProperty('message.y', 680)
		setProperty('engineText.y', 660)
	end
end


 function onStartCountdown()
    setProperty('health', 2)
 end