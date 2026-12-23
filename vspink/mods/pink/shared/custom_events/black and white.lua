function onEvent(name, value1, value2)
	if name == 'black and white' and value1 == 'a' then
		makeLuaSprite('whitebg', '', -1500, -300)
               scaleObject('whitebg', 8, 8);
               makeGraphic('whitebg',5000,5000,'ffffff')
               addLuaSprite('whitebg', false)
                setProperty('boyfriend.color', '000000')
		setProperty('dad.color', '000000')
	end
	if name == 'black and white' and value1 == 'b' then
		setProperty('whitebg.alpha', 0)
                setProperty('boyfriend.color', getColorFromHex('FFFFFF'))
		setProperty('dad.color', getColorFromHex('FFFFFF'))
		setProperty('Pillars.color', getColorFromHex('FFFFFF'))
	end
end