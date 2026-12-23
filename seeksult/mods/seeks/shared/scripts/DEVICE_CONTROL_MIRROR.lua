function onUpdatePost()
	local health = getProperty('healthBar.percent')
	local iconOffset = 26
	local healthbarx = getProperty('healthBar.x')
	local healthbarwidth = getProperty('healthBar.width')

	setProperty('iconP2.x', healthbarx + (healthbarwidth * health*0.01) + (150 * getProperty('iconP2.scale.x') - 150) / 2 - iconOffset)
	setProperty('iconP1.x', healthbarx + (healthbarwidth * health*0.01) - (150 * getProperty('iconP1.scale.x')) / 2 - iconOffset * 2)

	setProperty('iconP2.flipX', true)	
	setProperty('iconP1.flipX', true)
	setProperty('healthBar.flipX', true)
end