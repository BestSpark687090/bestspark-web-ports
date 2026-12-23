local savedPosX = 0
local savedPosY = 0
local savedZoom = 1
local PosX = 0
local PosY = 0
local Zoom = 1
local shiftZoom = 1
local alreadyActive = 'apple'
local lastmouseX = 0
local lastmouseY = 0
local bfClicked = false
local gfClicked = false
local dadClicked = false
local startRotX = 0
local startRotY = 0

function calculatezoomdistance(obj, isY)
	local mult = Zoom * 1000
	if Zoom >= 1 then
		mult = Zoom / 1000
	end
	mult = mult / 2
	local pos = getProperty(obj .. '.x') - mult
	local pos2 = getProperty(obj .. '.y') - mult
	local whatreturn = pos
	if isY == false then
		whatreturn = pos2
	end
	return whatreturn
end

function rotObj(obj, amt)
	local ah = getProperty(obj .. '.angle')
	setProperty(obj .. '.angle', ah + amt)
end

function moveObj(obj, x, y, scale)
	local bonus = ''
	if scale == nil then
		scale = false
	end
	if scale == true then
		bonus = '.scale'
	end
	local ah = getProperty(obj .. bonus .. '.x')
	setProperty(obj .. bonus .. '.x', ah + x)
	local ah = getProperty(obj .. bonus .. '.y')
	setProperty(obj .. bonus .. '.y', ah + y)
end

function isHovered(obj)
	local objwidth = getProperty(obj .. '.width') 
	local objheight = getProperty(obj .. '.height') 
	local xPos = calculatezoomdistance(obj)
	local yPos = calculatezoomdistance(obj, true)
	local inobj = false
	--getProperty(obj .. '.x')
	if getMouseX('camGame') < xPos + objwidth + 1 and getMouseX('camGame') > xPos - 1 then
		inobj = true
	end
	if getMouseY('camGame') < yPos + objheight + 1 and getMouseY('camGame') > yPos - 1 then
		inobj = true
	end
	return inobj
end

local justChanged = false

function printAll()
	local boyfriendX = math.floor(getProperty('boyfriend.scale.x') * 10) / 10
	local boyfriendY = math.floor(getProperty('boyfriend.scale.y') * 10) / 10
	local dadX =math.floor(getProperty('dad.scale.x') * 10) / 10
	local dadY = math.floor(getProperty('dad.scale.y') * 10) / 10
	local gfX = math.floor(getProperty('gf.scale.x') * 10) / 10
	local gfY = math.floor(getProperty('gf.scale.y') * 10) / 10
	debugPrint('BF Size | X: ' .. boyfriendX .. ' Y: ' .. boyfriendY)
	debugPrint('Dad Size | X: ' .. dadX .. ' Y: ' .. dadY)
	debugPrint('GF Size | X: ' .. gfX .. ' Y: ' .. gfY)
	local boyfriendX = math.floor(getProperty('boyfriend.x') * 10) / 10
	local boyfriendY = math.floor(getProperty('boyfriend.y') * 10) / 10
	local dadX = math.floor(getProperty('dad.x') * 10) / 10
	local dadY = math.floor(getProperty('dad.y') * 10) / 10
	local gfX = math.floor(getProperty('gf.x') * 10) / 10
	local gfY = math.floor(getProperty('gf.y') * 10) / 10
	local boyfriendstun = getProperty('boyfriend.stunned')
	local dadstun = getProperty('dad.stunned')
	local gfstun = getProperty('gf.stunned')
	debugPrint('BF Info | X: ' .. boyfriendX .. ' Y: ' .. boyfriendY .. ' Stunned: ' .. tostring(boyfriendstun))
	debugPrint('Dad Info | X: ' .. dadX .. ' Y: ' .. dadY .. ' Stunned: ' .. tostring(dadstun))
	debugPrint('GF Info | X: ' .. gfX .. ' Y: ' .. gfY .. ' Stunned: ' .. tostring(gfstun))
end

local songFrozen = false
local vocalsWereOn = true
local posSongOnPause = 0

function onUpdatePost()
if alreadyActive == 'false' then
	alreadyActive = 'true'
	makeLuaText('thanksdevtool', "Thanks for using RayK_iv's DevTool", 300, 20, 150)
	setObjectCamera('thanksdevtool', 'camOther')
	addLuaText('thanksdevtool')
	makeLuaText('xdevtool', 'X: 0', 300, 20, 190)
	setObjectCamera('xdevtool', 'camOther')
	addLuaText('xdevtool')
	makeLuaText('xdevtoolFREEZE', 'Freeze Song: R', 300, 300, 615)
	setObjectCamera('xdevtoolFREEZE', 'camOther')
	addLuaText('xdevtoolFREEZE')
	makeLuaText('ydevtool', 'Y: 0', 300, 20, 210)
	setObjectCamera('ydevtool', 'camOther')
	addLuaText('ydevtool')
	makeLuaText('zdevtool', 'Zoom: 1', 300, 20, 250)
	setObjectCamera('zdevtool', 'camOther')
	addLuaText('zdevtool')
	makeLuaText('controlsdevtool', 'Controls', 300, 20, 500)
	setObjectCamera('controlsdevtool', 'camOther')
	addLuaText('controlsdevtool')
	makeLuaText('controlsupdevtool', 'Up: U', 300, 20, 520)
	setObjectCamera('controlsupdevtool', 'camOther')
	addLuaText('controlsupdevtool')
	makeLuaText('controlsupdevtoolmb', 'Move Character: LMB', 300, 300, 530)
	setObjectCamera('controlsupdevtoolmb', 'camOther')
	addLuaText('controlsupdevtoolmb')
	makeLuaText('controlsupdevtoolmbr', 'Resize Character: RMB', 200, 350, 550)
	setObjectCamera('controlsupdevtoolmbr', 'camOther')
	addLuaText('controlsupdevtoolmbr')
	makeLuaText('controlsupdevtoolmbra', '(Hold RMB while moving Char)', 280, 320, 580)
	setObjectCamera('controlsupdevtoolmbra', 'camOther')
	addLuaText('controlsupdevtoolmbra')
	makeLuaText('controlsldevtool', 'Left: H', 300, -75, 540)
	setObjectCamera('controlsldevtool', 'camOther')
	addLuaText('controlsldevtool')
	makeLuaText('controlsrdevtool', 'Right: K', 300, 110, 540)
	setObjectCamera('controlsrdevtool', 'camOther')
	addLuaText('controlsrdevtool')
	makeLuaText('controlsddevtool', 'Down: J', 300, 20, 540)
	setObjectCamera('controlsddevtool', 'camOther')
	addLuaText('controlsddevtool')
	makeLuaText('controlsupsdevtool', 'Faster: Shift', 300, -45, 570)
	setObjectCamera('controlsupsdevtool', 'camOther')
	addLuaText('controlsupsdevtool')
	makeLuaText('controlsuupsdevtool', 'Slower: Ctrl', 300, 95, 570)
	setObjectCamera('controlsuupsdevtool', 'camOther')
	addLuaText('controlsuupsdevtool')
	makeLuaText('controlsupstdevtool', 'Save: T', 300, -25, 600)
	setObjectCamera('controlsupstdevtool', 'camOther')
	addLuaText('controlsupstdevtool')
	makeLuaText('controlsupstedevtool', 'Load: Y', 300, 65, 600)
	setObjectCamera('controlsupstedevtool', 'camOther')
	addLuaText('controlsupstedevtool')
	makeLuaText('controlsupsteedevtool', 'Zoom In: P', 300, -45, 630)
	setObjectCamera('controlsupsteedevtool', 'camOther')
	addLuaText('controlsupsteedevtool')
	makeLuaText('controlsupsteedevtoolpah', 'Print Basic Info: X', 300, 20, 660)
	setObjectCamera('controlsupsteedevtoolpah', 'camOther')
	addLuaText('controlsupsteedevtoolpah')
	makeLuaText('controlsupsteddevtool', 'Zoom Out: O', 300, 85, 630)
	setObjectCamera('controlsupsteddevtool', 'camOther')
	addLuaText('controlsupsteddevtool')
end

if getProperty('health') >= 0 or practice == true then

			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.CONTROL') and getPropertyFromClass('flixel.FlxG', 'keys.justPressed.F') and alreadyActive == 'apple' and justChanged == false then
				alreadyActive = 'false'
				PosX = cameraX
				PosY = cameraY
				savedPosX = cameraX
				savedPosY = cameraY
				local bfX = getMouseX('camGame')
				local bfY = getMouseY('camGame')
				lastmouseX = bfX
				lastmouseY= bfY
			end
			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.CONTROL') and getPropertyFromClass('flixel.FlxG', 'keys.justPressed.F') and alreadyActive == 'true' and justChanged == false then
				songFrozen = false
				removeLuaText('thanksdevtool', true)
				removeLuaText('xdevtool', true)
				removeLuaText('ydevtool', true)
				removeLuaText('xdevtoolFREEZE', true)
				removeLuaText('zdevtool', true)
				removeLuaText('controlsdevtool', true)
				removeLuaText('controlsupdevtool', true)
				removeLuaText('controlsupdevtoolmb', true)
				removeLuaText('controlsupdevtoolmbr', true)
				removeLuaText('controlsupdevtoolmbra', true)
				removeLuaText('controlsldevtool', true)
				removeLuaText('controlsrdevtool', true)
				removeLuaText('controlsddevtool', true)
				removeLuaText('controlsupsdevtool', true)
				removeLuaText('controlsupstdevtool', true)
				removeLuaText('controlsupstedevtool', true)
				removeLuaText('controlsupsteedevtool', true)
				removeLuaText('controlsupsteedevtoolpah', true)
				removeLuaText('controlsupsteddevtool', true)
				removeLuaText('controlsuupsdevtool', true)

			end

if alreadyActive == 'true' and not getProperty('endingSong') then
		setPropertyFromClass('flixel.FlxG', 'mouse.visible', true);

			if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.T') then
				savedPosX = PosX
				savedPosY = PosY
				savedZoom = Zoom
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.Y') then
				PosX = savedPosX
				PosY = savedPosY
				Zoom = savedZoom
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.R') then
				songFrozen = not songFrozen
				if songFrozen == true then
					posSongOnPause = getPropertyFromClass('Conductor', 'songPosition')
				end
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.justPressed.X') then
				printAll()
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.J') then
				PosY = PosY + (3 * shiftZoom)
			end
			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.U') then
				PosY = PosY - (3 * shiftZoom)
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.K') then
				PosX = PosX + (3 * shiftZoom)
			end
			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.H') then
				PosX= PosX - (3 * shiftZoom)
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.P') then
				Zoom = Zoom + (0.005 * (shiftZoom / 3))
			end
			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.O') then
				Zoom = Zoom - (0.005 * (shiftZoom / 3))
			end

			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.SHIFT') then
				shiftZoom = 5
			else
				shiftZoom = 1
			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.CONTROL') then
				shiftZoom = 0.1
			end
			end

			if PosX <= (111 * 6) and PosX >= (111 * 6) + 1 then
				PosX = 667
			end
			if PosY == (111 * 6) and PosY >= (111 * 6) + 1 then
				PosY = 667
			end

			if Zoom < 0.001 then
				Zoom = 0.001
			end

			local themouseX = getMouseX('camGame')
			local themouseY = getMouseY('camGame')

			local isScaleMove = false
			local movex = themouseX - lastmouseX
			local movey = themouseY - lastmouseY
			if mousePressed('right') == true and mousePressed('middle') == false then
				isScaleMove = true
				movex = movex / 350
				movey = movey / 350
			end
			if mouseClicked('middle') then
				startRotX = getMouseX('camGame')
				startRotT = getMouseT('camGame')
			end
			if mousePressed('right') == false and mousePressed('middle') == true then
local moveamt = 0
if movex + math.abs(lastmouseX) > math.abs(startRotX) then
moveamt = moveamt + 2
end

				if bfClicked == true then
--rotObj('boyfriend', moveamt)
				end
				if dadClicked == true then
--rotObj('dad', (movex + movey) / 100)
				end
				if gfClicked == true then
--rotObj('gf', (movex + movey) / 100)
				end
				isScaleMove = true
				movex = 0
				movey = 0
			end
			
			if dadName ~= gfName then
				if mousePressed() == true and dadClicked == true then
					moveObj('dad', movex, movey, isScaleMove)
				elseif isHovered('dad') == true and mouseClicked() then
					dadClicked = true
				end
			end

			if mousePressed() == true and bfClicked == true and dadClicked == false then
				moveObj('boyfriend', movex, movey, isScaleMove)
			elseif isHovered('boyfriend') == true and mouseClicked() then
				bfClicked = true
			end

			if dadName == gfName then
				if mousePressed() == true and dadClicked == true and bfClicked == false then
					moveObj('dad', movex, movey, isScaleMove)
				elseif isHovered('dad') == true and mouseClicked() then
					dadClicked = true
				end
			end

			if mousePressed() == true and gfClicked == true and bfClicked == false and dadClicked == false then
				moveObj('gf', movex, movey, isScaleMove)
			elseif isHovered('gf') == true and mouseClicked() then
				gfClicked = true
			end

			if mouseReleased() then
				bfClicked = false
				dadClicked = false
				gfClicked = false
			end
			
			setTextString('xdevtool', 'X: ' .. math.floor(PosX))
			setTextString('ydevtool', 'Y: ' .. math.floor(PosY))
			setTextString('zdevtool', 'Zoom: ' .. (math.floor(Zoom * 1000) / 1000))


			doTweenZoom('devtoolszoom', 'camGame', Zoom, 0.001)
			triggerEvent('Camera Follow Pos', PosX, PosY)
			lastmouseX = themouseX
			lastmouseY = themouseY

			if songFrozen == true then
				setPropertyFromClass('Conductor', 'songPosition', posSongOnPause)
				setPropertyFromClass('flixel.FlxG', 'sound.music.time', getPropertyFromClass('Conductor', 'songPosition'))
				setProperty('vocals.time', getPropertyFromClass('Conductor', 'songPosition'))
				setPropertyFromClass('flixel.FlxG', 'sound.music.volume', 0)
				if getProperty('vocals.volume') > 0 then
vocalsWereOn = true
else
vocalsWereOn = false
				end
				setProperty('vocals.volume', 0)
else
				setPropertyFromClass('flixel.FlxG', 'sound.music.volume', 1)
				if vocalsOn == true then
					setProperty('vocals.volume', 1)
				end
			end
			end
	end
			if getPropertyFromClass('flixel.FlxG', 'keys.pressed.CONTROL') and getPropertyFromClass('flixel.FlxG', 'keys.justPressed.F') and alreadyActive == 'true' and justChanged == false then
				alreadyActive = 'apple'
				justChanged = true
triggerEvent('Camera Follow Pos', '', '')
end
justChanged = false
end