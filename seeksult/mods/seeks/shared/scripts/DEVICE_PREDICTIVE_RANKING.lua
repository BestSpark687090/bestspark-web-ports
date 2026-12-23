local ratingMessages = { -- Set accuracy ranks
	[98] = "T-RANK",
	[90] = "S-RANK",
	[75] = "A-RANK",
	[65] = "B-RANK",
	[50] = "C-RANK",
}
local lowestRank = "Z-Rank" -- You suck if you see this naturally

local tobyFoxJank = true -- If you wanna recreate that thing in Deltarune where it says ?-Rank if you get exact score
local tobyFoxJankRank = "?-Rank" -- The name of the Toby Fox rank
local displayFC = true -- Incase you just wanted the rank purely

function onUpdatePost()
	local highestRank = -1
	local highestRankName = lowestRank

	local accuracy = rating * 100
	
	for rankNumber, rankName in pairs(ratingMessages) do
		if rankNumber <= accuracy and rankNumber > highestRank then
			highestRank = rankNumber
			highestRankName = rankName
		end
	end

	if tobyFoxJank == true and ratingMessages[math.floor(accuracy * 100) / 100] and highestRankName ~= lowestRank then
		highestRankName = tobyFoxJankRank
	end

	setRatingName(highestRankName) -- Redundant but leave it anyway

	if displayFC == true then
		highestRankName = highestRankName .. ' - (' .. ratingFC .. ')'
	end

	if instakillOnMiss ~= true then
		setProperty('scoreTxt.text', getTranslationPhrase('score_text', 'Score: {1} | Misses: {2} | Rating: {3}', {score, misses, highestRankName}))
	else
		setProperty('scoreTxt.text', getTranslationPhrase('score_text_instakill', 'Score: {1} | Rating: {2}', {score, highestRankName}))
	end
end