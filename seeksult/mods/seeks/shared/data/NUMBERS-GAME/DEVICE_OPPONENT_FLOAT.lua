function onUpdate(elapsed)
	if dadName == 'jevil' then --replace the name for your character name
	  if curStep >= 0 then
  
		songPos = getSongPosition()
  
		local currentBeat = (songPos/1000)*(bpm/110)
  
		doTweenY(dadTweenY, 'dad', 680+10*math.sin((currentBeat*0.8)*math.pi),0.001);

	  end
	end
end
