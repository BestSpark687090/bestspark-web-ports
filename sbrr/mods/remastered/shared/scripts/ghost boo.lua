if not getPropertyFromClass('backend.ClientPrefs', 'data.loadingshit') then
	
	oppXML_l = 'ElLeftBIG' 		-- Left Sing
	oppXML_d = 'ElDownBIG' 		-- Down Sing
	oppXML_u = 'ElUpBIG' 			-- Up Sing
	oppXML_r = 'ElRightBIG' 		-- Right Sing
	

	opplOs = {'111', '30'}		-- Left Sing
	oppdOs = {'20', '-129'}	-- Down Sing
	oppuOs = {'166', '275'}		-- Up Sing
	opprOs = {'-10', '27'}		-- Right Sing	
	

	oppoffX = 0		-- X Positon Offset
	oppoffY = 15		-- Y Position Offset
	
	oppdoubleNoteName = 'No Animation'		

	oppghostMove = 300 

	oppghostAlpha = 0.7 

	oppghostDelay = 0.3 
	
	function onCreatePost()
		makeAnimatedLuaSprite('ghostDad', getProperty('dad.imageFile'), getProperty('dad.x') + oppoffX, getProperty('dad.y')- oppoffY)
		addAnimationByPrefix('ghostDad', '0', oppXML_l, 24, false)
		addAnimationByPrefix('ghostDad', '1', oppXML_d, 24, false)
		addAnimationByPrefix('ghostDad', '2', oppXML_u, 24, false)
		addAnimationByPrefix('ghostDad', '3', oppXML_r, 24, false)
		setProperty('ghostDad.alpha', 0)
		addLuaSprite('ghostDad', true)
	end
	
	function opponentNoteHit(id, noteData, noteType, isSustainNote)
		if (noteType == oppdoubleNoteName) then
			setProperty('ghostDad.alpha', oppghostAlpha)
			cancelTween('doubleNoteOppTweenBack')
			cancelTween('doubleNoteOppTweenBackAlpha')
			runTimer('ghostOppSings', oppghostDelay)
	
			doTweenX('doubleNoteTween', 'ghostDad', getProperty('dad.x') - oppoffX - oppghostMove, 0.25, 'sineOut' )
			
			objectPlayAnimation('ghostDad', noteData, true)
			if noteData == 0 then
				setProperty('ghostDad.offset.x', opplOs[1])
				setProperty('ghostDad.offset.y', opplOs[2])
			elseif noteData == 1 then
				setProperty('ghostDad.offset.x', oppdOs[1])
				setProperty('ghostDad.offset.y', oppdOs[2])
			elseif noteData == 2 then
				setProperty('ghostDad.offset.x', oppuOs[1])
				setProperty('ghostDad.offset.y', oppuOs[2])
			elseif noteData == 3 then
				setProperty('ghostDad.offset.x', opprOs[1])
				setProperty('ghostDad.offset.y', opprOs[2])
			end
	
		end
	end
	
	function onTimerCompleted(tag)
		if tag == 'ghostOppSings' then
			doTweenX('doubleNoteOppTweenBack', 'ghostDad', getProperty('dad.x') + oppoffX, 0.5, 'quartIn')
			doTweenAlpha('doubleNoteOppTweenBackAlpha', 'ghostDad', 0, 0.5, 'quartIn')
		end
	end
	
	function onSongStart()
		setObjectOrder('ghostDad', getObjectOrder('dadGroup') - 1)
	end
end
			