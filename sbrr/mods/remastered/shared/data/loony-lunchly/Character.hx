var characters = [ 
    {
        charName: 'gopico',
        characterName: 'pico-player',
        x: -250,
        y: 350,
        group: 'dadGroup',
        isPlayer: false,
        noteTypes: [ 
            { name: 'char Sing', animSuffix: '' }
        ],
        appearStep: 1677, // Étape à laquelle le personnage apparaît
        disappearStep: 1937 // Étape à laquelle le personnage disparaît
    }
];

// Création des personnages
function onCreatePost() { 
    for (char in characters) { 
        // Crée et ajoute le personnage dans son groupe
        setVar(char.charName, new Character(char.x, char.y, char.characterName, char.isPlayer));
        final curGroup = (char.group == 'boyfriendGroup' ? game.boyfriendGroup : (char.group == 'gfGroup' ? game.gfGroup : game.dadGroup));
        curGroup.add(getVar(char.charName));

        // Par défaut, on rend le personnage invisible
        var curChar = getVar(char.charName);
        curChar.visible = false;
    }
    game.callOnScripts('onCharacterCreated', []);
}

// Gestion de l'apparition/disparition avec animation active
function onStepHit() {
    for (char in characters) {
        var curChar = getVar(char.charName);
        if (curChar == null) continue;

        if (curStep == char.appearStep) {
            curChar.visible = true; // Rendre visible
            curChar.dance(); // Lancer une animation par défaut (danse)
        } else if (curStep == char.disappearStep) {
            curChar.visible = false; // Cacher le personnage
        }
    }
}

// Animation pendant les temps actifs
function onBeatHit() {
    for (char in characters) {
        var curChar = getVar(char.charName);
        if (curChar != null && curChar.visible && curChar.animation.curAnim != null) {
            // Animation de danse entre les beats (si aucune autre animation active)
            if (!StringTools.startsWith(curChar.animation.curAnim.name, 'sing')) {
                curChar.dance();
            }
        }
    }
}

// Gestion des animations des personnages quand une note est jouée
function noteHit(note:Note, isMiss:Bool, isPlayer:Bool) { 
    for (char in characters) { 
        if (char.isPlayer == isPlayer) { 
            for (noteType in char.noteTypes) { 
                if (note.noteType == noteType.name) { 
                    var curChar = getVar(char.charName);
                    if (curChar == null) continue;

                    // Joue l'animation correspondante (par exemple, chanter ou rater)
                    var animToPlay = game.singAnimations[note.noteData] + 
                                     (isMiss && curChar.hasMissAnimations ? 'miss' : '') + 
                                     noteType.animSuffix;
                    curChar.playAnim(animToPlay, true);
                    if (!isMiss) curChar.holdTimer = 0;
                }
            }
        }
    }
}

// Animation pendant les notes manquées
function goodNoteHit(note) noteHit(note, false, true);
function opponentNoteHit(note) noteHit(note, false, false);
function noteMiss(note) noteHit(note, true, true);
