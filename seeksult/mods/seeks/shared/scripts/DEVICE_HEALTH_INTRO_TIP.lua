
--script by yumii (hehe#6969) 
------options

local color = "FFFFFF" --color of the text in hex
--local composer = --composers name
local icon = "no" --image for icon (image must be in credits/ICON and image size must be atleast 150x150 or else it will look ugly)
local card = "credit" --image for card bg/healtip (image needs to be 400x50px and it should be in healtips/CARDhealtip.)

if getModSetting("heal") == false then return; end
if isStoryMode == false then return; end

------end of options

function onCreatePost()

  makeLuaSprite('healtip', 'heal indicator', 85, 446)
  setProperty('healtip.scale.y', 2)
  setProperty('healtip.scale.x', 2);
  setObjectCamera('healtip', 'camHUD')
  setProperty('healtip.alpha', 0)
  addLuaSprite('healtip', true)
  setPropertyLuaSprite('healtip', 'antialiasing', false);

  doTweenAlpha('things3', 'healtip', 1, 1, 'linear');


end
function onBeatHit()
    if curBeat == 4 % 16 then
      doTweenAlpha('things3', 'healtip', 0, 1, 'linear');
    end
end

function onUpdate()
  if (getPropertyFromClass('flixel.FlxG', 'keys.justPressed.SPACE'))
  or (getPropertyFromClass('flixel.FlxG', 'keys.justPressed.UP') and curBeat > 2)
  or (getPropertyFromClass('flixel.FlxG', 'keys.justPressed.DOWN') and curBeat > 2)
  or (getPropertyFromClass('flixel.FlxG', 'keys.justPressed.LEFT') and curBeat > 2)
  or (getPropertyFromClass('flixel.FlxG', 'keys.justPressed.RIGHT') and curBeat > 2) then
    doTweenAlpha('things3', 'healtip', 0, 0.2, 'linear');
  end
end