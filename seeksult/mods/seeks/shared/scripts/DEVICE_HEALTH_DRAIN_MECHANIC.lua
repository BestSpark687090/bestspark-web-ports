function noteMiss(id, noteData, noteType, isSustainNote)
    playSound('hurt', 0.7);
end

if getModSetting("heal") == false then return; end

health = getProperty('health')

function onCreate()
    setProperty('health', 2);
    setProperty('healthGain', 0);
end

--function goodNoteHit()
    --health = getProperty('health')
    --setProperty('health', health- 0.018);
--end