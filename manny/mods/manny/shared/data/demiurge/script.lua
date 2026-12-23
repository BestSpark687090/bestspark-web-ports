function opponentNoteHit()
       health = getProperty('health')
    if getProperty('health') > 0.05 then
       setProperty('health', health- 0.001);
	end
end

function onCreatePost()
   makeLuaText("message", "Song by hortas", 500, 30, 50)
   setTextAlignment("message", "left")
   addLuaText("message")

   makeLuaText("engineText", "demiurge - Manny Engine (PE 0.5.2h)", 500, 30, 30)
   setTextAlignment("engineText", "left")
   addLuaText("engineText")

   if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
       setProperty('message.y', 680)
       setProperty('engineText.y', 660)
   end
end