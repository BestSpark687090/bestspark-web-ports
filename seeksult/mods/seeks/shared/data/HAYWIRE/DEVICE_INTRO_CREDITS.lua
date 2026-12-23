
--script by yumii (hehe#6969) 
------options

local color = "FFFFFF" --color of the text in hex
local composer = "Philliplol" --composers name
local icon = "no" --image for icon (image must be in credits/ICON and image size must be atleast 150x150 or else it will look ugly)
local card = "credit" --image for card bg/heading (image needs to be 400x50px and it should be in headings/CARDheading.)

------end of options

function onCreatePost()

  makeLuaSprite('heading', 'headings/'..card, 50, 175 + 333)
  setProperty('heading.scale.y', 1.5)
  setProperty('heading.scale.x', 1.5);
  setObjectCamera('heading', 'camHUD')
  setProperty('heading.alpha', 0)
  addLuaSprite('heading', true)

  makeLuaSprite('icon', 'credits/'..icon..'', 5, 125 + 333)
  setProperty('icon.scale.y', 0.8)
  setProperty('icon.scale.x', 0.8);
  setObjectCamera('icon', 'camHUD')
  setProperty('icon.alpha', 0)
  addLuaSprite('icon', true)

  makeLuaText('composer', 'Song by: '..composer..'',0,0,0)
  setTextSize('composer', 30)
  setProperty('composer.y', 175 + 333)
  setProperty('composer.x', 125)
  setProperty('composer.alpha', 0)
  setTextColor('composer',''..color..'');
  addLuaText('composer', true)

  doTweenAlpha('things1', 'composer', 1, 1, 'linear');
  doTweenAlpha('things2', 'icon', 1, 1, 'linear');
  doTweenAlpha('things3', 'heading', 1, 1, 'linear');
end
function onBeatHit()
    if curBeat == 2 % 8 then
        doTweenAlpha('things1', 'composer', 0, 0.9, 'linear');

        doTweenAlpha('things2', 'icon', 0, 0.9, 'linear');
        doTweenAlpha('things3', 'heading', 0, 0.9, 'linear');
    end
end