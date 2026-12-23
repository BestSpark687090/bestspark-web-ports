function onEvent(name, value1, value2)
	if name == 'Set Property+' then
		if value2 == 'true' then
			value2 = true
		elseif value2 == 'false' then
			value2 = false
		elseif tonumber(value2) then
			value2 = tonumber(value2)
		end
		setProperty(value1, value2)
	end
end