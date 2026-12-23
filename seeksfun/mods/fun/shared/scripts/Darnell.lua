local soundNames = {'Ca','Go','Oh','Pi'}

local soundId = 0

function noteHitYah(id, dir, sus)
	local may = false
	if getPropertyFromGroup('notes', id, 'gfNote') == false then
	if getPropertyFromGroup('notes', id, 'mustPress') == true then
		if boyfriendName == 'darnell' or boyfriendName == 'darnell-player' then
			may = true
		end
	else
		if dadName == 'darnell' or dadName == 'darnell-player' then
			may = true
		end
	end 
	else
		if gfName == 'darnell' or gfName == 'darnell-player' then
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
			playSound('Prodarnell/'..soundNames[dir+1], 1, 'DarnellSing'..soundId)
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
	precacheSound('Prodarnell/Ca')
	precacheSound('Prodarnell/Go')
	precacheSound('Prodarnell/Oh')
	precacheSound('Prodarnell/Pi')
	precacheSound('Prodarnell/Au')
	precacheSound('Prodarnell/Il')
	precacheSound('Prodarnell/Ow')
	precacheSound('Prodarnell/Ah')
end