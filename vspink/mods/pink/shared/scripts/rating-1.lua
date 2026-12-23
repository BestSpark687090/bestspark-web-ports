disappearTime = 0.68
isPixelStage = false;

function onCreate()
    createInstance('ratingGroup', 'flixel.group.FlxTypedSpriteGroup', {})
    setScrollFactor('ratingGroup', 0, 0)
    addInstance('ratingGroup')

    createInstance('fadeTimer', 'flixel.util.FlxTimer')

    makeLuaSprite('disappearTime')
    setProperty('disappearTime', disappearTime)
end

function onCreatePost()
     isPixelStage = getPropertyFromClass('states.PlayState', 'isPixelStage')

    setObjectCamera('ratingGroup', 'hud')

    setProperty('showRating', false)
    setProperty('showComboNum', false)
end

function goodNoteHit(index, noteData, noteType, isSustain)
    if isSustain then return end

    if getProperty('fadeTween') ~= nil then
        runHaxeCode([[
            var fadeTween = getLuaObject('fadeTween');
            fadeTween.cancel();
        ]])
    end
    if getProperty('fadeTimer.active') then
        runHaxeCode([[
            var fadeTimer = getLuaObject('fadeTimer');
            fadeTimer.cancel();
        ]])
    end

    runHaxeCode([[
        var ratingGroup = getLuaObject('ratingGroup');
        FlxTween.cancelTweensOf(ratingGroup);
    ]])
    setProperty('ratingGroup.alpha', 1)

    delRating()

    rating = getPropertyFromGroup('notes', index, 'rating')
    spawnScore(rating)

    runHaxeCode([[
        var ratingGroup = getLuaObject('ratingGroup');
        var fadeTimer = getLuaObject('fadeTimer');
        var disappearTime = getLuaObject('disappearTime');
        fadeTimer.start(disappearTime, function(tmr:FlxTimer) {
            var fadeTween:FlxTween;
            fadeTween = FlxTween.tween(ratingGroup, {alpha: 0}, 0.2, {ease: FlxEase.linear});
            setVar('fadeTween', fadeTween);
        });
    ]])
end

function spawnScore(rating)
    if getPropertyFromClass('backend.ClientPrefs', 'data.hideHud') then return end

    spawnRating(rating)
    spawnCombo()

end

function delRating()
    runHaxeCode([[
        var ratingGroup = getLuaObject('ratingGroup');
        while (ratingGroup.length > 0) {
            var spr = ratingGroup.members[0];
            FlxTween.cancelTweensOf(spr);
            FlxTween.cancelTweensOf(spr.scale);
            spr.destroy();
            ratingGroup.remove(spr, true);
        }
    ]])
end


function spawnRating(rating)
    path = rating

    if isPixelStage then
        path = 'pixelUI/'..rating..'-pixel'
    end

    runHaxeCode([[
        var ratingGroup = getLuaObject('ratingGroup');

        var path:String = ']]..path..[[';
        var isPixel:Bool = PlayState.isPixelStage;
        
        var spr:FlxSprite = new FlxSprite().loadGraphic(Paths.image(path));

        var xPos:Float = ClientPrefs.data.middleScroll ? FlxG.width * 0.84 : FlxG.width * 0.498;
        var yPos:Float = FlxG.camera.height * 0.45 - 235;
        if (ClientPrefs.data.downScroll) yPos += 550;

        spr.setPosition(xPos, yPos);

        if (isPixel)
        {
            spr.setGraphicSize(Std.int(spr.width * 6 * 0.48));
            spr.antialiasing = false;
        } 
        else
        {
            spr.setGraphicSize(Std.int(spr.width * 0.44));
            spr.antialiasing = ClientPrefs.data.antialiasing;   
        }

        spr.updateHitbox();
        spr.x -= spr.width * 0.5;
        spr.y -= spr.height * 0.5;

        ratingGroup.add(spr);
    
        var baseScale:Float = 0;

        if (PlayState.isPixelStage)
        {
            baseScale = 6 * 0.5;
        }
        else
        {
            baseScale = 0.44;
        }

        spr.scale.set(baseScale * 1.14, baseScale * 1.14);
        FlxTween.tween(spr.scale, {x: baseScale, y: baseScale}, 0.3, {ease: FlxEase.circOut});
    ]])
end

function spawnCombo()
    runHaxeCode([[
        var ratingGroup = getLuaObject('ratingGroup');

        var isPixel:Bool = PlayState.isPixelStage;
        var prefix:String = isPixel ? 'pixelUI/' : '';
        var suffix:String = isPixel ? '-pixel' : '';

        var xPos:Float = ClientPrefs.data.middleScroll ? FlxG.width * 0.916 : FlxG.width * 0.574;
        var yPos:Float = ClientPrefs.data.downScroll ? 569 : FlxG.camera.height * 0.17;

        var separatedScore:Array<Int> = [];
        var temp = game.combo;
        while (temp >= 1)
        {
            separatedScore.push(temp % 10);
            temp = Std.int(temp / 10);
        }
        while (separatedScore.length < 3) separatedScore.push(0);

        for (i in 0...separatedScore.length)
        {
            var num = separatedScore[i];
            var offset:Float = isPixel ? 27 : 30;

            var numScore:FlxSprite = new FlxSprite
            (
                xPos - (offset * (i + 1)) - 65,
                yPos
            ).loadGraphic(Paths.image(prefix + 'num' + num + suffix));

            if (isPixel)
            {
                numScore.setGraphicSize(Std.int(numScore.width * 6 * 0.5));
                numScore.antialiasing = false;
            }
            else
            {
                numScore.setGraphicSize(Std.int(numScore.width * 0.34));
                numScore.antialiasing = ClientPrefs.data.antialiasing;
            }

            numScore.updateHitbox();
            ratingGroup.add(numScore);

            var baseScale:Float = 0;

            if (PlayState.isPixelStage)
            {
                baseScale = 6 * 0.5;
            }
            else
            {
                baseScale = 0.34;
            }

            numScore.scale.set(baseScale * 1.06, baseScale * 1.06);
            FlxTween.tween(numScore.scale, {x: baseScale, y: baseScale}, 0.3, {ease: FlxEase.circOut});
        }
    ]])
end