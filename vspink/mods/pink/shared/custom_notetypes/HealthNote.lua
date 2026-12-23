function onCreate()
    for i = 0, getProperty('unspawnNotes.length') - 1 do
        if getPropertyFromGroup('unspawnNotes', i, 'noteType') == 'HealthNote' then
            setPropertyFromGroup('unspawnNotes', i, 'texture', 'health_assets');
            setPropertyFromGroup('unspawnNotes', i, 'ignoreNote', true);
        end
    end
end

function goodNoteHit(id, noteData, noteType, isSustainNote)
    if noteType == 'HealthNote' then
        setProperty('health', math.min(getProperty('health') + 0.2, 2));
        playSound('health');
    end
end