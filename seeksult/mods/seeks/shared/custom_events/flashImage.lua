local spriteName = "flashImageEventSprite"

function findCameraPosition()
	return getProperty('camGame.viewLeft'), getProperty('camGame.viewTop')
end

function onUpdate()
	if luaSpriteExists(spriteName .. "Graphic") then
		local camX, camY = findCameraPosition()
		setProperty(spriteName .. "Graphic.x", camX)
		setProperty(spriteName .. "Graphic.y", camY)
	end
end

function onEvent(name, value1, value2)
	if name == "flashImage" and value1 and value2 and not luaSpriteExists(spriteName) then
		local splitValue1 = string.find(value1, ',')
		local splitValue2 = string.find(value2, ',')

		if splitValue1 and splitValue2 then
			local spriteImage = string.sub(value1, 1, splitValue1-1)
			local graphicColor = string.sub(value1, splitValue1+1, #value1)

			local theX = string.sub(value2, 1, splitValue2-1)
			local theY = string.sub(value2, splitValue2+1, #value2)

			local camX, camY = findCameraPosition()

			makeLuaSprite(spriteName .. "Graphic", '', camX, camY)
			makeGraphic(spriteName .. "Graphic", getProperty('camGame.viewWidth')+10, getProperty('camGame.viewHeight')+10, graphicColor)
			addLuaSprite(spriteName .. "Graphic", true)

			makeLuaSprite(spriteName, spriteImage, theX, theY)
			setProperty(spriteName .. ".antialiasing", false) -- What's a deltarune mod with pixels without a little LESS antialiasing
			scaleObject(spriteName, 6, 6)
			addLuaSprite(spriteName, true)
		end
	elseif name == "flashImage" and luaSpriteExists(spriteName) then
		removeLuaSprite(spriteName, true)
		removeLuaSprite(spriteName .. "Graphic", true)
	end
end