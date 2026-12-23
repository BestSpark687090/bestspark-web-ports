function onCreatePost()
	setProperty('debugKeysChart', null);
end

function onUpdate()
	if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.SEVEN') then
		setProperty('health', 0)
		startVideo('dog')
    end
end

function onCreatePost()
	makeLuaText("message", "Why....... (Song by TPTF)", 500, 30, 50)
	setTextAlignment("message", "left")
	addLuaText("message")
  
	makeLuaText("engineText", "ommetaphobia - Manny Engine (PE 0.5.2h)", 500, 30, 30)
	setTextAlignment("engineText", "left")
	addLuaText("engineText")
  
	if getPropertyFromClass('ClientPrefs', 'downScroll') == true then
		setProperty('message.y', 680)
		setProperty('engineText.y', 660)
	end
  end
  