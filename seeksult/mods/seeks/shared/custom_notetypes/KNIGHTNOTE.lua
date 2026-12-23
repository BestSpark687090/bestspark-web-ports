function onCreate()
	--Iterate over all notes
	for i = 0, getProperty('unspawnNotes.length')-1 do
		--Check if the note is an KNIGHTNOTE
		if getPropertyFromGroup('unspawnNotes', i, 'noteType') == 'KNIGHTNOTE' then
			setPropertyFromGroup('unspawnNotes', i, 'texture', 'KNIGHTNOTE'); --Change texture
			setPropertyFromGroup('unspawnNotes', i, 'hitCausesMiss', false);

			setPropertyFromGroup('unspawnNotes', i, 'noAnimation', true); -- make it so original character doesn't sing these notes

			if getPropertyFromGroup('unspawnNotes', i, 'mustPress') then --Doesn't let Dad/Opponent notes get ignored
				setPropertyFromGroup('unspawnNotes', i, 'ignoreNote', false); --Miss has no penalties
			end
		end
	end
	--debugPrint('Script started!')
end

-- Function called when you hit a note (after note hit calculations)
-- id: The note member id, you can get whatever variable you want from this note, example: "getPropertyFromGroup('notes', id, 'strumTime')"
-- noteData: 0 = Left, 1 = Down, 2 = Up, 3 = Right
-- noteType: The note type string/tag
-- isSustainNote: If it's a hold note, can be either true or false
function goodNoteHit(id, noteData, noteType, isSustainNote)
	if noteType == 'KNIGHTNOTE' then
		setProperty('health',getProperty('health')+0.02);
	end
end

-- Called after the note miss calculations
-- Player missed a note by letting it go offscreen
function noteMiss(id, noteData, noteType, isSustainNote)
	if noteType == 'KNIGHTNOTE' then
		setProperty('health',getProperty('health')-0.35);
		triggerEvent('Screen Shake','0.5,0.02','0.5,0.02');
	end
end