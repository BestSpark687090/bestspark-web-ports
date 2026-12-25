function onCreate()
    --[[
    makeLuaSprite('posref', 'real/posref', 75, 0);
    makeLuaSprite('posrefalt', 'real/alt/posref', 0, 0);
    addLuaSprite('posrefalt');
    ]]--

    precacheImage("real/juno");

    if not lowQuality then
        makeLuaSprite('sky', 'real/sky', -700, 0);
        setScrollFactor('sky', 0.5, 0.95)
        makeLuaSprite('city', 'real/city_bg', -260, 30);
        setScrollFactor('city', 0.6, 0.96);
        makeLuaSprite('buildings_b', 'real/buildings_b', 822, 213);
        setScrollFactor('buildings_b', 0.7, 0.97);
        makeLuaSprite('buildings_a', 'real/buildings_a', 245, 370);
        setScrollFactor('buildings_a', 0.8, 0.98);
        makeLuaSprite('lamp_posts', 'real/lamp_posts', 432, 500);
        setScrollFactor('lamp_posts', 0.9, 0.99);
        makeLuaSprite('rails', 'real/rails', 316, 1278);
        makeLuaSprite('ground', 'real/ground', 75, 1559);
        makeLuaSprite('altsky', 'real/alt/sky', -1280, -720);
        setScrollFactor('altsky', 0, 0);
        makeLuaSprite('altsun', 'real/alt/sun', 300, -130);
        setScrollFactor('altsun', 0.7, 0.5);
        makeLuaSprite('mountains', 'real/alt/mountains', -39, 640);
        setScrollFactor('mountains', 0.8, 0.98);
        makeLuaSprite('altground', 'real/alt/floor', 148, 1445);
        makeLuaSprite('bgtrees', 'real/alt/bgTrees', 160, 675);
        makeLuaSprite('fgtrees', 'real/alt/fgTrees', 360, 500);
        setScrollFactor('fgtrees', 1.25, 1);
           
        addLuaSprite('sky', false);
        addLuaSprite('city', false);
        addLuaSprite('buildings_b', false);
        addLuaSprite('buildings_a', false);
        addLuaSprite('lamp_posts', false);
        addLuaSprite('rails', false);
        addLuaSprite('ground', false);
    else
        makeLuaSprite('lq', 'real/lowquality', 0, 0);
        makeLuaSprite('lqalt', 'real/alt/lowquality', 0, 250);
        makeLuaSprite('fgtrees', 'real/alt/fgTrees', 200, 250);
        setScrollFactor('fgtrees', 1.25, 1);
        addLuaSprite('lq', false);
    end

    makeAnimatedLuaSprite('juno', 'real/juno', 1100, 600);
    addAnimationByPrefix('juno', 'idle', 'theproto', 24, false);
    addLuaSprite('juno', false);
end

function onEvent(name, v1, v2)
    if (name == "Swap Stage") then
        cameraFlash("game", "ffffff", 1, false);
        if (v1 == '1') then
            if (not lowQuality) then
                removeLuaSprite('sky', false);
                removeLuaSprite('city', false);
                removeLuaSprite('buildings_b', false);
                removeLuaSprite('buildings_a', false);
                removeLuaSprite('lamp_posts', false);
                removeLuaSprite('rails', false);
                removeLuaSprite('ground', false);
                removeLuaSprite('juno', false);

                addLuaSprite('altsky', false);
                addLuaSprite('altsun', false);
                addLuaSprite('mountains', false);
                addLuaSprite('altground', false);
                addLuaSprite('bgtrees', false);
                addLuaSprite('fgtrees', true);
                addLuaSprite('juno', false);
            else
                removeLuaSprite('lq', false);
                removeLuaSprite('juno', false);
                addLuaSprite('lqalt', false);
                addLuaSprite('altfgtrees', true);
                addLuaSprite('juno', false);
            end
        elseif (v1 == '0') then
            if (not lowQuality) then
                removeLuaSprite('altsky', true);
                removeLuaSprite('altsun', true);
                removeLuaSprite('mountains', true);
                removeLuaSprite('bgtrees', true);
                removeLuaSprite('altground', true);
                removeLuaSprite('fgtrees', true);
                removeLuaSprite('juno', false);

                addLuaSprite('sky', false);
                addLuaSprite('city', false);
                addLuaSprite('buildings_b', false);
                addLuaSprite('buildings_a', false);
                addLuaSprite('lamp_posts', false);
                addLuaSprite('rails', false);
                addLuaSprite('ground', false);
                addLuaSprite('juno', false);
            else
                removeLuaSprite('lqalt', true);
                removeLuaSprite('altfgtrees', true);
                removeLuaSprite('juno', false);
                addLuaSprite('lq', false);
                addLuaSprite('juno', false);
            end
        end
    end
end

function onBeatHit()
-- triggered 1 time per section
    if curBeat % 2 == 0 then
        objectPlayAnimation('juno', 'idle', true);
    end
end
