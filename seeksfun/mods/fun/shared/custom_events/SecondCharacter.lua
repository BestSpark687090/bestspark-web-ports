local charEventDebug = true

local newId = 0

local chars = {}

local json = require("mods/scripts/jsonlua")

function onEvent(name, value1, value2)
	if name == "SecondCharacter" then
		local char =  value1
		local data = stringSplit(value2,',')

		if checkFileExists('characters/'..char..'.json') then
			if data[1] ~= nil and data[2] ~= nil then
				newId = newId + 1
				local charId = newId
				if charEventDebug == true then debugPrint(char .. ' exists') end

				local jsonData = getTextFromFile('characters/'..char..'.json')
			
				charData = json.parse(jsonData)

				if checkFileExists('images/'..charData['image']..'.png') == true then
					if charEventDebug == true then debugPrint(char .. " has a valid image") end
					
					makeAnimatedLuaSprite('cchar'..charId,charData['image'],data[1],data[2])

					if charData['flip_x'] ~= nil then
						setProperty('cchar'..charId .. '.flipX', charData['flip_x'])
					end
					if charData['flip_y'] ~= nil then
						setProperty('cchar'..charId .. '.flipY', charData['flip_y'])
					end
					if charData['position'] ~= nil then
						if charData['position'][1] ~= nil then
							setProperty('cchar'..charId..'.offset.x',charData['position'][1])
						end
						if charData['position'][2] ~= nil then
							setProperty('cchar'..charId..'.offset.y',charData['position'][2])
						end
					end
					if charData['scale'] ~= nil then
						setProperty('cchar'..charId..'.scale.x',charData['scale'])
						setProperty('cchar'..charId..'.scale.y',charData['scale'])
					end
					if charData['no_antialiasing'] ~= nil then
						if getPropertyFromClass('ClientPrefs', 'globalAntialiasing') == true then
							setProperty('cchar'..charId..'.antialiasing',not charData['no_antialiasing'])
						end
					end

					if charEventDebug == true then debugPrint("Properties set") end

					local myDataTable = {
						CharName = char,
						CharId = charId,
						Animations = {},
						JSONData = charData,
						RAWJSONData = jsonData,
					}

					for _,i in pairs(charData['animations']) do
						local ins = i['indices']
						if #ins == 0 then
							addAnimationByPrefix('cchar'..charId, i['anim'], i['name'], i['fps'], i['loop'])
						else
							if i['loop'] == true then
								addAnimationByIndices('cchar'..charId, i['anim'], i['name'], ins, i['fps'])
							else
								addAnimationByIndicesLoop('cchar'..charId, i['anim'], i['name'], ins, i['fps'])
							end
						end
						addOffset('cchar'..charId, i['anim'], i['offsets'][1], i['offsets'][2])

						myDataTable['Animations'][i['anim']] = true
					end

					if charEventDebug == true then debugPrint("Animations Loaded") end

					playAnim('cchar'..charId, 'idle', true, false)

					addLuaSprite('cchar'..charId, true)
					
					table.insert(chars, myDataTable)
				else
					if charEventDebug == true then debugPrint(char .. "'s missing a image file") end
 				end
			else
				if charEventDebug == true then debugPrint(char .. ' is missing X and Y') end
			end
		else
			if charEventDebug == true then debugPrint(char .. ' does not exist') end
		end
	end
end

local isSecondBeat = true

function getCurIdle()
	return 'idle'
end

function onBeatHit()
	isSecondBeat = not isSecondBeat
	if isSecondBeat == true then
		for _,i in pairs(chars) do
			if getProperty('cchar'..i['CharId']..'.animation.curAnim.name') == getCurIdle() then
				playAnim('cchar'..i['CharId'], getCurIdle(), true, false)
			end
		end
	end
end