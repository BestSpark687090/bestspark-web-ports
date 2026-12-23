function opponentNoteHit()
       health = getProperty('health')
    if getProperty('health') > 0.050 then
       setProperty('health', health- 0.025);
	end
end

function onUpdate(elapsed)
  if curStep >= 0 then
    songPos = getSongPosition()
    local currentBeat = (songPos/1000)*(bpm/120)
    doTweenY(dadTweenY, 'dad', 190-130*math.sin((currentBeat*0.25)*math.pi),0.001)
  end
end

function onCreatePost()
  makeLuaText("message", "Song by Joolian", 500, 30, 50)
  setTextAlignment("message", "left")
  addLuaText("message")

  makeLuaText("engineText", "clamorous-bside - Manny Engine (PE 0.5.2h)", 500, 30, 30)
  setTextAlignment("engineText", "left")
  addLuaText("engineText")

  if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
      setProperty('message.y', 680)
      setProperty('engineText.y', 660)
  end
end