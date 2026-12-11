// Gamepad bridge: Boxedwine's web build has no joystick support.
//
// XInput mode (when the overlay ships xinput1_3.dll and the launcher mounted the in-memory G: drive at /gpad): up to 4
// connected pads, in browser order, are written to /gpad/pad, /gpad/pad1, /gpad/pad2 and
// /gpad/pad3, which the overlay's xinput1_3.dll serves to the game as XInput controllers 0-3,
// so the game's own controller support and button layout work.
// File layout (little endian): u32 connected, u32 packet, u16 buttons, u8 LT, u8 RT,
// s16 LX, LY, RX, RY.
//
// Keyboard mode (otherwise): pad buttons become key presses, to bind in the game's KEY CONFIG.
// Both use the browser's "standard" mapping.
(function() {
    var BUTTON_KEYS = {
        0: ['KeyZ', 'z', 90],          // A / Cross
        1: ['KeyX', 'x', 88],          // B / Circle
        2: ['KeyA', 'a', 65],          // X / Square
        3: ['KeyS', 's', 83],          // Y / Triangle
        4: ['KeyD', 'd', 68],          // LB / L1
        5: ['KeyC', 'c', 67],          // RB / R1
        6: ['KeyQ', 'q', 81],          // LT / L2
        7: ['KeyW', 'w', 87],          // RT / R2
        8: ['Backspace', 'Backspace', 8], // Back / Select
        9: ['Enter', 'Enter', 13],     // Start
        12: ['ArrowUp', 'ArrowUp', 38],
        13: ['ArrowDown', 'ArrowDown', 40],
        14: ['ArrowLeft', 'ArrowLeft', 37],
        15: ['ArrowRight', 'ArrowRight', 39]
    };
    // standard mapping button index -> XINPUT_GAMEPAD_* bit
    var XINPUT_BITS = {
        12: 0x0001, 13: 0x0002, 14: 0x0004, 15: 0x0008,   // d-pad up, down, left, right
        9: 0x0010, 8: 0x0020, 10: 0x0040, 11: 0x0080,      // start, back, left/right stick press
        4: 0x0100, 5: 0x0200,                              // LB, RB
        0: 0x1000, 1: 0x2000, 2: 0x4000, 3: 0x8000         // A, B, X, Y
    };
    var STICK_DEADZONE = 0.5;
    var held = {};  // code -> true while any pad holds it
    var XINPUT_SLOTS = 4;
    var SLOT_FILES = ['/gpad/pad', '/gpad/pad1', '/gpad/pad2', '/gpad/pad3'];
    var padFile = new ArrayBuffer(20), padView = new DataView(padFile), lastPad = [], packet = [0, 0, 0, 0];

    function send(type, k) {
        var ev = new KeyboardEvent(type, { code: k[0], key: k[1], keyCode: k[2], which: k[2], bubbles: true, cancelable: true });
        window.dispatchEvent(ev);
    }

    function xinputMode() {
        try {
            return !!window.ggxxXInputBridge && typeof FS !== 'undefined' && FS.analyzePath('/gpad').exists;
        } catch (e) {
            return false;
        }
    }

    function axis(v) {
        return Math.max(-32768, Math.min(32767, Math.round((v || 0) * 32767)));
    }

    function writePad(slot, pad) {
        var buttons = 0, lt = 0, rt = 0;
        if (pad) {
            for (var b in XINPUT_BITS) {
                var btn = pad.buttons[b];
                if (btn && (btn.pressed || btn.value > 0.5)) buttons |= XINPUT_BITS[b];
            }
            lt = pad.buttons[6] ? Math.round(pad.buttons[6].value * 255) : 0;
            rt = pad.buttons[7] ? Math.round(pad.buttons[7].value * 255) : 0;
        }
        var lx = pad ? axis(pad.axes[0]) : 0, ly = pad ? axis(-(pad.axes[1] || 0)) : 0;   // XInput: up is positive
        var rx = pad ? axis(pad.axes[2]) : 0, ry = pad ? axis(-(pad.axes[3] || 0)) : 0;
        var key = [pad ? 1 : 0, buttons, lt, rt, lx, ly, rx, ry].join(',');
        if (key === lastPad[slot]) return;
        padView.setUint32(0, pad ? 1 : 0, true);
        padView.setUint32(4, ++packet[slot], true);
        padView.setUint16(8, buttons, true);
        padView.setUint8(10, lt);
        padView.setUint8(11, rt);
        padView.setInt16(12, lx, true);
        padView.setInt16(14, ly, true);
        padView.setInt16(16, rx, true);
        padView.setInt16(18, ry, true);
        try {
            FS.writeFile(SLOT_FILES[slot], new Uint8Array(padFile));
            lastPad[slot] = key;   // only once written, so a write before the FS is ready is retried
        } catch (e) {
            // the file system is not ready yet
        }
    }

    var loggedMode = null;
    function poll() {
        var pads = navigator.getGamepads ? navigator.getGamepads() : [];
        var mode = xinputMode();
        if (mode !== loggedMode) {
            loggedMode = mode;
            console.log('gamepad.js: pads go to the game as ' + (mode ? 'XInput controllers 1-4' : 'keyboard keys'));
        }
        if (mode) {
            var slot = 0;
            for (var i = 0; i < pads.length && slot < XINPUT_SLOTS; i++) if (pads[i] && pads[i].connected) writePad(slot++, pads[i]);
            for (; slot < XINPUT_SLOTS; slot++) writePad(slot, null);
            requestAnimationFrame(poll);
            return;
        }
        var want = {};
        for (var p = 0; p < pads.length; p++) {
            var pad = pads[p];
            if (!pad || !pad.connected) continue;
            for (var b in BUTTON_KEYS) {
                var btn = pad.buttons[b];
                if (btn && (btn.pressed || btn.value > 0.5)) want[BUTTON_KEYS[b][0]] = BUTTON_KEYS[b];
            }
            var x = pad.axes[0] || 0, y = pad.axes[1] || 0;
            if (x < -STICK_DEADZONE) want.ArrowLeft = BUTTON_KEYS[14];
            if (x > STICK_DEADZONE) want.ArrowRight = BUTTON_KEYS[15];
            if (y < -STICK_DEADZONE) want.ArrowUp = BUTTON_KEYS[12];
            if (y > STICK_DEADZONE) want.ArrowDown = BUTTON_KEYS[13];
        }
        for (var code in held) {
            if (!want[code]) { send('keyup', held[code]); delete held[code]; }
        }
        for (var c in want) {
            if (!held[c]) { held[c] = want[c]; send('keydown', want[c]); }
        }
        requestAnimationFrame(poll);
    }

    window.addEventListener('gamepadconnected', function(e) {
        console.log('Gamepad connected: ' + e.gamepad.id + (xinputMode() ? ' (as an XInput controller)' : ' (mapped to keyboard keys)'));
    });
    requestAnimationFrame(poll);
})();
