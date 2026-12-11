// MBAA controls: rebinding menu + key/gamepad translation for the Boxedwine page.
//
// MBAA reads a fixed keyboard layout through DirectInput (table at 0x54d2c0 in MBAA.exe):
//   P1: down S, up W, left A, right D, A C, B V, C B, D F, FN E, Start Q
//   P2: down K, up I, left J, right L, A Left, B Down, C Right, D Up, FN O, Start U
// This script turns the player's own keys and gamepad buttons into those keys. Real key
// presses that are bound are swallowed and replaced by a synthetic press of the game key;
// unbound keys pass through untouched. Synthetic events (isTrusted false) always pass, so the
// replacements, and the page's own Startup Menu Enter, reach Boxedwine.
// Replaces gamepad.js on this page (that one maps the D-pad to arrows, which MBAA reads as
// P2's attack buttons). Bindings are kept in localStorage.
(function() {
    var ACTIONS = ['up', 'down', 'left', 'right', 'a', 'b', 'c', 'd', 'start', 'fn'];
    var LABELS = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', a: 'A', b: 'B', c: 'C', d: 'D', start: 'FN', fn: 'Start' }; // the E/O slot is FN and the Q/U slot is Start in game
    // [code, key, keyCode] of the key the game reads for each player/action
    var GAME_KEYS = [
        { down: ['KeyS', 's', 83], up: ['KeyW', 'w', 87], left: ['KeyA', 'a', 65], right: ['KeyD', 'd', 68],
          a: ['KeyC', 'c', 67], b: ['KeyV', 'v', 86], c: ['KeyB', 'b', 66], d: ['KeyF', 'f', 70],
          start: ['KeyE', 'e', 69], fn: ['KeyQ', 'q', 81] },
        { down: ['KeyK', 'k', 75], up: ['KeyI', 'i', 73], left: ['KeyJ', 'j', 74], right: ['KeyL', 'l', 76],
          a: ['ArrowLeft', 'ArrowLeft', 37], b: ['ArrowDown', 'ArrowDown', 40], c: ['ArrowRight', 'ArrowRight', 39],
          d: ['ArrowUp', 'ArrowUp', 38], start: ['KeyO', 'o', 79], fn: ['KeyU', 'u', 85] }
    ];
    // pad bindings: "<pad>:b<button>" or "<pad>:a<axis>+" / "-" (standard mapping)
    function padDefaults(pad) {
        return { up: pad + ':b12', down: pad + ':b13', left: pad + ':b14', right: pad + ':b15',
                 a: pad + ':b0', b: pad + ':b1', c: pad + ':b2', d: pad + ':b3', start: pad + ':b9', fn: pad + ':b8' };
    }
    // Keyboard defaults are the game's own keys, so out of the box every key does what it
    // does in MBAA itself; the menu only changes what the player rebinds.
    function gameKeyDefaults(player) {
        var keys = {};
        ACTIONS.forEach(function(action) { keys[action] = GAME_KEYS[player][action][0]; });
        return keys;
    }
    var DEFAULTS = [
        { keys: gameKeyDefaults(0), pad: padDefaults(0) },
        { keys: gameKeyDefaults(1), pad: padDefaults(1) }
    ];
    var STORE = 'mbaa-controls-v2';
    var STICK = 0.5;
    var binds;

    function load() {
        try {
            var saved = JSON.parse(localStorage.getItem(STORE));
            if (saved && saved.length === 2) return saved;
        } catch (e) {}
        return JSON.parse(JSON.stringify(DEFAULTS));
    }
    function save() {
        try { localStorage.setItem(STORE, JSON.stringify(binds)); } catch (e) {}
        rebuildKeyIndex();
    }
    binds = load();

    // code -> [player, action]
    var keyIndex = {};
    function rebuildKeyIndex() {
        keyIndex = {};
        binds.forEach(function(p, player) {
            ACTIONS.forEach(function(action) {
                var code = p.keys[action];
                if (code) keyIndex[code] = [player, action];
            });
        });
    }
    rebuildKeyIndex();

    // How many sources (keys, pad inputs) hold each game key, so overlapping inputs
    // don't release it early.
    var holds = {};
    function send(type, k) {
        window.dispatchEvent(new KeyboardEvent(type, { code: k[0], key: k[1], keyCode: k[2], which: k[2], bubbles: true, cancelable: true }));
    }
    function press(player, action, down) {
        var k = GAME_KEYS[player][action], id = k[0];
        var n = holds[id] || 0;
        if (down) {
            holds[id] = n + 1;
            if (n === 0) send('keydown', k);
        } else if (n > 0) {
            holds[id] = n - 1;
            if (n === 1) send('keyup', k);
        }
    }
    var physicalDown = {};
    // Lets go of every game key we are holding (menu opened, tab lost focus).
    function releaseAll() {
        GAME_KEYS.forEach(function(keys) {
            ACTIONS.forEach(function(action) {
                if (holds[keys[action][0]] > 0) send('keyup', keys[action]);
            });
        });
        holds = {};
        physicalDown = {};
        padState = {};
    }

    var capturing = null; // { player, action, kind: 'key' | 'pad', cell }
    var menuOpen = false;

    function onKey(e) {
        if (!e.isTrusted) return; // our own or the page's synthetic presses
        if (menuOpen) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.type === 'keydown' && capturing && capturing.kind === 'key') {
                if (e.code === 'Escape') { stopCapture(); return; }
                // a key can drive one action only
                binds.forEach(function(p) { ACTIONS.forEach(function(a) { if (p.keys[a] === e.code) delete p.keys[a]; }); });
                binds[capturing.player].keys[capturing.action] = e.code;
                save();
                stopCapture();
            }
            return;
        }
        var target = keyIndex[e.code];
        if (e.type === 'keydown') {
            if (!target) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.repeat || physicalDown[e.code]) return;
            physicalDown[e.code] = target;
            press(target[0], target[1], true);
        } else {
            var held = physicalDown[e.code];
            if (!held && !target) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (held) {
                delete physicalDown[e.code];
                press(held[0], held[1], false);
            }
        }
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('blur', releaseAll);

    // gamepads
    var padState = {}; // binding string -> pressed
    function padInputs(pads) {
        var out = {};
        for (var i = 0; i < pads.length; i++) {
            var pad = pads[i];
            if (!pad) continue;
            for (var b = 0; b < pad.buttons.length; b++) {
                var btn = pad.buttons[b];
                out[i + ':b' + b] = !!(btn && (btn.pressed || btn.value > 0.5));
            }
            for (var a = 0; a < pad.axes.length; a++) {
                out[i + ':a' + a + '+'] = pad.axes[a] > STICK;
                out[i + ':a' + a + '-'] = pad.axes[a] < -STICK;
            }
            // left stick doubles as the D-pad
            out[i + ':b12'] = out[i + ':b12'] || out[i + ':a1-'];
            out[i + ':b13'] = out[i + ':b13'] || out[i + ':a1+'];
            out[i + ':b14'] = out[i + ':b14'] || out[i + ':a0-'];
            out[i + ':b15'] = out[i + ':b15'] || out[i + ':a0+'];
        }
        return out;
    }
    var lastInputs = {};
    function pollPads() {
        var pads = navigator.getGamepads ? navigator.getGamepads() : [];
        var inputs = padInputs(pads || []);
        if (menuOpen) {
            if (capturing && capturing.kind === 'pad') {
                for (var id in inputs) {
                    if (inputs[id] && !lastInputs[id] && !/:a[01][+-]$/.test(id)) {
                        binds.forEach(function(p) { ACTIONS.forEach(function(a) { if (p.pad[a] === id) delete p.pad[a]; }); });
                        binds[capturing.player].pad[capturing.action] = id;
                        save();
                        stopCapture();
                        break;
                    }
                }
            }
        } else {
            binds.forEach(function(p, player) {
                ACTIONS.forEach(function(action) {
                    var id = p.pad[action];
                    if (!id) return;
                    var key = player + ':' + action;
                    var now = !!inputs[id];
                    if (now !== !!padState[key]) {
                        padState[key] = now;
                        press(player, action, now);
                    }
                });
            });
        }
        lastInputs = inputs;
        requestAnimationFrame(pollPads);
    }
    requestAnimationFrame(pollPads);

    // menu
    function keyName(code) {
        if (!code) return '—';
        return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '') + (/^Arrow/.test(code) ? ' arrow' : '');
    }
    var PAD_NAMES = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Back', 9: 'Start',
                      10: 'L3', 11: 'R3', 12: 'D-pad up', 13: 'D-pad down', 14: 'D-pad left', 15: 'D-pad right', 16: 'Home' };
    function padName(id) {
        if (!id) return '—';
        var m = /^(\d+):b(\d+)$/.exec(id);
        if (m) return 'Pad ' + (+m[1] + 1) + ' ' + (PAD_NAMES[m[2]] || 'button ' + m[2]);
        m = /^(\d+):a(\d+)([+-])$/.exec(id);
        return m ? 'Pad ' + (+m[1] + 1) + ' axis ' + m[2] + m[3] : id;
    }

    var css = document.createElement('style');
    css.textContent =
        '#mbaa-ctl-btn{position:fixed;top:8px;right:8px;z-index:9999;padding:6px 12px;border-radius:6px;border:1px solid #555;background:rgba(20,20,24,.85);color:#eee;font:13px system-ui,sans-serif;cursor:pointer}' +
        '#mbaa-ctl-btn:hover{border-color:#e5483e}' +
        '#mbaa-ctl{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6);font:14px system-ui,sans-serif;color:#eee}' +
        '#mbaa-ctl .box{background:#1b1b1f;border:1px solid #444;border-radius:10px;padding:16px 18px;min-width:420px;max-height:90vh;overflow:auto}' +
        '#mbaa-ctl h2{margin:0 0 4px;font-size:17px}#mbaa-ctl p{margin:0 0 12px;color:#aaa;font-size:12px}' +
        '#mbaa-ctl .tabs button,#mbaa-ctl .foot button{background:#2a2a30;color:#eee;border:1px solid #444;border-radius:6px;padding:5px 12px;cursor:pointer;margin-right:6px}' +
        '#mbaa-ctl .tabs button.on{border-color:#e5483e;background:#3a2020}' +
        '#mbaa-ctl table{border-collapse:collapse;width:100%;margin:10px 0}#mbaa-ctl td,#mbaa-ctl th{padding:4px 6px;text-align:left;border-bottom:1px solid #333}' +
        '#mbaa-ctl th{color:#999;font-weight:normal;font-size:12px}' +
        '#mbaa-ctl td.cell{cursor:pointer;color:#fff}#mbaa-ctl td.cell:hover{background:#2c2c34}#mbaa-ctl td.wait{background:#3a2020;color:#ffb}' +
        '#mbaa-ctl .x{color:#777;cursor:pointer;margin-left:6px}#mbaa-ctl .x:hover{color:#e5483e}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.id = 'mbaa-ctl-btn';
    btn.textContent = 'Controls';
    var overlay = document.createElement('div');
    overlay.id = 'mbaa-ctl';
    overlay.innerHTML = '<div class="box"><h2>Controls</h2>' +
        '<p>Click a box, then press a key or a gamepad button. Esc cancels. Changes apply immediately and are saved in this browser.</p>' +
        '<div class="tabs"><button data-p="0" class="on">Player 1</button><button data-p="1">Player 2</button></div>' +
        '<table><thead><tr><th>Game button</th><th>Keyboard</th><th>Gamepad</th></tr></thead><tbody></tbody></table>' +
        '<div class="foot"><button data-act="reset">Reset this player</button><button data-act="close">Done</button></div></div>';
    var player = 0;

    function render() {
        var rows = ACTIONS.map(function(action) {
            var p = binds[player];
            return '<tr><td>' + LABELS[action] + '</td>' +
                '<td class="cell" data-kind="key" data-a="' + action + '">' + keyName(p.keys[action]) +
                (p.keys[action] ? '<span class="x" data-clear="key" data-a="' + action + '">✕</span>' : '') + '</td>' +
                '<td class="cell" data-kind="pad" data-a="' + action + '">' + padName(p.pad[action]) +
                (p.pad[action] ? '<span class="x" data-clear="pad" data-a="' + action + '">✕</span>' : '') + '</td></tr>';
        });
        overlay.querySelector('tbody').innerHTML = rows.join('');
        overlay.querySelectorAll('.tabs button').forEach(function(b) { b.className = +b.dataset.p === player ? 'on' : ''; });
    }
    function stopCapture() {
        capturing = null;
        render();
    }
    function open() {
        releaseAll();
        menuOpen = true;
        overlay.style.display = 'flex';
        render();
    }
    function close() {
        capturing = null;
        menuOpen = false;
        overlay.style.display = 'none';
        btn.blur();
    }
    overlay.addEventListener('click', function(e) {
        var t = e.target;
        if (t.dataset.clear) {
            delete binds[player][t.dataset.clear === 'key' ? 'keys' : 'pad'][t.dataset.a];
            save();
            render();
        } else if (t.dataset.p !== undefined) {
            player = +t.dataset.p;
            capturing = null;
            render();
        } else if (t.dataset.act === 'reset') {
            binds[player] = JSON.parse(JSON.stringify(DEFAULTS[player]));
            save();
            capturing = null;
            render();
        } else if (t.dataset.act === 'close' || t === overlay) {
            close();
        } else if (t.classList.contains('cell')) {
            render();
            var cell = overlay.querySelector('td.cell[data-kind="' + t.dataset.kind + '"][data-a="' + t.dataset.a + '"]');
            cell.className = 'cell wait';
            cell.textContent = t.dataset.kind === 'key' ? 'Press a key…' : 'Press a pad button…';
            capturing = { player: player, action: t.dataset.a, kind: t.dataset.kind };
        }
    });
    btn.addEventListener('click', open);
    function attach() {
        document.body.appendChild(btn);
        document.body.appendChild(overlay);
    }
    if (document.body) attach(); else document.addEventListener('DOMContentLoaded', attach);
})();
