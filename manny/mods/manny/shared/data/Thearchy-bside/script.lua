function opponentNoteHit()
       health = getProperty('health')
    if getProperty('health') > 1 then
       setProperty('health', health- 0.0050);
	end
end

function onCreatePost()
  makeLuaText("message", "Song by hortas,IM GONNA FUCKING BREAK YOUR FINGERS!!!!!", 500, 30, 50)
  setTextAlignment("message", "left")
  addLuaText("message")

  makeLuaText("engineText", "Thearchy-bside - Manny Engine (PE 0.5.1)", 500, 30, 30)
  setTextAlignment("engineText", "left")
  addLuaText("engineText")

  if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
      setProperty('message.y', 680)
      setProperty('engineText.y', 660)
  end
end