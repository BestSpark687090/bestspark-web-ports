function onSpawnNote(skibidi){
    if(skibidi.mustPress != true){
        FlxTween.num(0.5, 1.6, 1.8, {ease: FlxEase.quartIn, onUpdate:(t) -> {
                skibidi.multSpeed = t.value;
            }
        });
    }
}