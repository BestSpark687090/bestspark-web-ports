--easy script configs
IntroTextSize = 25	--Size of the text for the Now Playing thing.
IntroSubTextSize = 30 --size of the text for the Song Name.
IntroComTextSize = 20
IntroCommersTextSize = 20 --size of the text for the Composed by.
IntroTagColor = 'd7fc03'--Color of the tag at the end of the box.
IntroTagWidth = 15	--Width of the box's tag thingy.
--easy script configs

--actual script
function onCreate()
	--the tag at the end of the box
	makeLuaSprite('JukeBoxTag', 'empty', -305-IntroTagWidth, 15+70)
	makeGraphic('JukeBoxTag', 300+IntroTagWidth, 135, IntroTagColor)
	setObjectCamera('JukeBoxTag', 'other')
	addLuaSprite('JukeBoxTag', true)

	--the box
	makeLuaSprite('JukeBox', 'empty', -305-IntroTagWidth, 15+70)
	makeGraphic('JukeBox', 300, 135, '000000')
	setObjectCamera('JukeBox', 'other')
	addLuaSprite('JukeBox', true)
	
	--the text for the "Now Playing" bit
	makeLuaText('JukeBoxText', 'Now Playing:', 300, -305-IntroTagWidth, 30+70)
	setTextAlignment('JukeBoxText', 'left')
	setObjectCamera('JukeBoxText', 'other')
	setTextSize('JukeBoxText', IntroTextSize)
	addLuaText('JukeBoxText')
	
	--text for the song name
	makeLuaText('JukeBoxSubText', 'Lore', 300, -305-IntroTagWidth, 60+70)
	setTextAlignment('JukeBoxSubText', 'left')
	setObjectCamera('JukeBoxSubText', 'other')
	setTextSize('JukeBoxSubText', IntroSubTextSize)
	addLuaText('JukeBoxSubText')

	makeLuaText('JukeBoxComText', 'Original By: kiwiquest', 300, -305-IntroTagWidth, 90+70)
	setTextAlignment('JukeBoxComText', 'left')
	setObjectCamera('JukeBoxComText', 'other')
	setTextSize('JukeBoxComText', IntroComTextSize)
	addLuaText('JukeBoxComText')

	makeLuaText('JukeBoxCommersText', 'Remix By: TheGabiM and EthanAwoke', 300, -305-IntroTagWidth, 90+90)
	setTextAlignment('JukeBoxCommersText', 'left')
	setObjectCamera('JukeBoxCommersText', 'other')
	setTextSize('JukeBoxCommersText', IntroComTextSize)
	addLuaText('JukeBoxCommersText')
end


--motion functions
function onSongStart()
	-- Inst and Vocals start playing, songPosition = 0
	doTweenX('MoveInOne', 'JukeBoxTag', 0, 1, 'CircInOut')
	doTweenX('MoveInTwo', 'JukeBox', 0, 1, 'CircInOut')
	doTweenX('MoveInThree', 'JukeBoxText', 0, 1, 'CircInOut')
	doTweenX('MoveInFour', 'JukeBoxSubText', 0, 1, 'CircInOut')
	doTweenX('MoveInFive', 'JukeBoxComText', 0, 1, 'CircInOut')
	doTweenX('MoveInSix', 'JukeBoxCommersText', 0, 1, 'CircInOut')
	
	runTimer('JukeBoxWait', 3, 1)
end

function onTimerCompleted(tag, loops, loopsLeft)
	-- A loop from a timer you called has been completed, value "tag" is it's tag
	-- loops = how many loops it will have done when it ends completely
	-- loopsLeft = how many are remaining
	if tag == 'JukeBoxWait' then
		doTweenX('MoveOutOne', 'JukeBoxTag', -450, 1.5, 'CircInOut')
		doTweenX('MoveOutTwo', 'JukeBox', -450, 1.5, 'CircInOut')
		doTweenX('MoveOutThree', 'JukeBoxText', -450, 1.5, 'CircInOut')
		doTweenX('MoveOutFour', 'JukeBoxSubText', -450, 1.5, 'CircInOut')
		doTweenX('MoveOutFive', 'JukeBoxComText', -450, 1.5, 'CircInOut')
		doTweenX('MoveOutSix', 'JukeBoxCommersText', -450, 1.5, 'CircInOut')
	end
end