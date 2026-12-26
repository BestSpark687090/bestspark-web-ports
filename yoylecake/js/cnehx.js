// Codename Engine script source -> hscript 2.7 source. Kept free of DOM use: the parse-all check runs it in node.
import { preprocess } from './hx.js';

// Returns { code, pub, stat, imports, classes }: names declared `public` / `static` at the top level, imported class
// paths, and the source of classes declared inside a script (cut out of code, only with splitClasses).
export function prepare(src, splitClasses = false) {
  const pub = new Set(), stat = new Set(), imports = [];
  src = src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  // comments go first (line count kept), so the rewrites below never see quotes or keywords inside them
  src = stripComments(src);
  src = src.replace(/^[ \t]*package\b[^;\n]*;/gm, '').replace(/^([ \t]*)import\s+([\w.*]+)(?:\s+(?:as|in)\s+(\w+))?\s*;/gm, (m, i, p, as) => { imports.push({ path: p, as: as || p.split('.').pop() }); return i; });
  src = src.replace(/^([ \t]*)((?:(?:public|static|override|private|inline|dynamic|final)\s+)+)(var|function)\s+(\w+)/gm, (m, i, mods, kind, name) => {
    if (/\bstatic\b/.test(mods)) stat.add(name); else if (/\bpublic\b/.test(mods)) pub.add(name);
    return i + kind + ' ' + name;
  });
  src = src.replace(/^([ \t]*)(?:(?:public|static|private)\s+)*final\s+(\w+)/gm, '$1var $2');
  // `var x:Map<..> = []` declares a map, not an array
  src = src.replace(/:\s*Map\s*<[^=;]*>\s*=\s*\[\s*\]/g, ' = new Map()');
  let code = preprocess(src);
  // flixel.util.FlxColor.RED -> FlxColor.RED (outside strings)
  code = code.replace(/"(?:[^"\\]|\\[\s\S])*"|\b(?:flixel|funkin|openfl|haxe|hxvlc|lime|sys)\.(?:[a-z]\w*\.)*(?=[A-Z])/g, m => m[0] === '"' ? m : '');
  const classes = []; if (splitClasses) code = cutClasses(code, classes);
  return { code, pub, stat, imports, classes };
}
function cutClasses(code, out) {
  for (let m; (m = /^class\s+\w+[^{]*\{/m.exec(code));) {
    let i = m.index + m[0].length, d = 1;
    for (; i < code.length && d; i++) { const c = code[i]; if (c === '"') { for (i++; i < code.length && code[i] !== '"'; i++) if (code[i] === '\\') i++; } else if (c === '{') d++; else if (c === '}') d--; }
    const part = code.slice(m.index, i); out.push(part); code = code.slice(0, m.index) + part.replace(/[^\n]/g, '') + code.slice(i);
  }
  return code;
}
function stripComments(s) {
  return s.replace(/"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, m => m[0] === '/' ? m.replace(/[^\n]/g, '') : m);
}
