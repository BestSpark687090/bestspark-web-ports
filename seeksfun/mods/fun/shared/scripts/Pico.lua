local soundNames = {'Ca','Go','Oh','Pi'}
local soundNamesHold = {'Au','Il','Ow','Ah'}

local soundId = 0

function noteHitYah(id, dir, sus)
	local may = false
	if getPropertyFromGroup('notes', id, 'gfNote') == false then
	if getPropertyFromGroup('notes', id, 'mustPress') == true then
		if boyfriendName == 'pico' or boyfriendName == 'pico-player' then
			may = true
		end
	else
		if dadName == 'pico' or dadName == 'pico-player' then
			may = true
		end
	end 
	else
		if gfName == 'pico' or gfName == 'pico-player' then
			may = true
		end
	end
	if getPropertyFromGroup('notes', id, 'noAnimation') == true then
		may = false
	end

	if may == true then
		if getPropertyFromGroup('notes', id, 'mustPress') == true then
			if dir == 0 then
				dir = 3
			elseif dir == 3 then
				dir = 0
			end
		end

		soundId = soundId + 1

		if sus == false then
			playSound('ProPico/'..soundNames[dir+1], 1, 'PicoSing'..soundId)
		else
			--playSound('ProPico/'..soundNamesHold[dir+1], 1, 'PicoSing'..soundId)
		end
	end
end

function goodNoteHit(id,dir,nt,sus)
	noteHitYah(id, dir, sus)
end
function opponentNoteHit(id,dir,nt,sus)
	noteHitYah(id, dir, sus)
end

function onCreate()
	precacheSound('ProPico/Ca')
	precacheSound('ProPico/Go')
	precacheSound('ProPico/Oh')
	precacheSound('ProPico/Pi')
	precacheSound('ProPico/Au')
	precacheSound('ProPico/Il')
	precacheSound('ProPico/Ow')
	precacheSound('ProPico/Ah')
end