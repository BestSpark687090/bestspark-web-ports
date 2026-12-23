function onCreatePost()
   makeLuaText("message", "HAHAHHAHAHAHHAHAHHAHAHHAHHAHAHAHA", 500, 30, 50)
   setTextAlignment("message", "left")
   addLuaText("message")

   makeLuaText("engineText", "vs-dave-new-year - Manny Engine (PE 0.5.2h)", 500, 30, 30)
   setTextAlignment("engineText", "left")
   addLuaText("engineText")

   if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
       setProperty('message.y', 680)
       setProperty('engineText.y', 660)
   end
end