// The minifier (minify.js) is the one thing between the scripts as written and the scripts as sent,
// so it is tested three ways: on the awkward corners of the language, on every file the page loads
// (each must still parse, with every line where it was), and by running the engines' own tests
// against minified copies of the engines. Those tests run only here, never on the engines as
// written: the minified ones are what players get, and with every line kept where it was a failure
// still points at the right line of the source.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');
const M = require('../minify.js');
const ROOT = path.join(__dirname, '..');

// ---------- the language's corners ----------
const same = (src) => assert.strictEqual(M.js(src), src, src);
const becomes = (src, out) => assert.strictEqual(M.js(src), out, src);

becomes('  const a = 1; // one\n  let b = [ 1, 2 ];\n', 'const a=1;\nlet b=[1,2];\n');
becomes('a /* note */ b', 'a b');
becomes('a = 1; /* two\n lines */ b = 2;', 'a=1;\nb=2;');                 // a comment's line break stays
becomes('x = {\n  a: 1,\n\n  // gone\n  b: 2,\n};', 'x={\na:1,\n\n\nb:2,\n};');
// Marks that would join up with their neighbour keep their space.
same('a + +b'); same('a - -b'); same('a - --b'); same('a++ + b'); same('1 .toString()'); same('a < !--b');
same('return -1'); same('typeof x'); same("'a' in b"); same('a / /x/.test(b)');
becomes('a ? .5 : 1', 'a ? .5:1');
becomes('( a ) => b', '(a)=> b');
becomes('let [ a, b ] = c', 'let[a,b]=c');
// Strings, templates and patterns go through untouched, whatever they hold.
same("'// not a comment'"); same('"/* nor this */  two  spaces"'); same("'it\\'s  //  fine'");
becomes('`a  ${ x }  // b`', '`a  ${x}  // b`');                           // inside ${ } it is code again
becomes('`a ${ b ? `c  ${ d }  e` : { f : 1 }.f }  g`  ;', '`a ${b ? `c  ${d}  e`:{f:1}.f}  g`;');
becomes('`${ a }${ b }`  // tail', '`${a}${b}`');
same('x=/[/"\'] {2}\\/\\//g'); same("s.replace(/\\s+ \\/\\/ '/g,'  ')");
becomes('x = a / b / c; // both divisions', 'x=a / b / c;');
becomes('x = (a) / 2 + b[0] / 3  // divisions after brackets', 'x=(a)/ 2 + b[0]/ 3');
becomes('i++ / 2 // division after ++', 'i++ / 2');
becomes('if (a) /b  c/.test(d)  // a pattern after a condition', 'if(a)/b  c/.test(d)');
becomes('return /a  b/.test(c)', 'return /a  b/.test(c)');
becomes('f(  /a  ,  b/  ,  1  )', 'f(/a  ,  b/,1)');
becomes('const ok = (s) => /^ {2}x$/.test(s);  // after an arrow', 'const ok=(s)=> /^ {2}x$/.test(s);');
// Every result above must still be the same program: check the ones that are whole statements.
for (const src of ['a = 1; /* two\n lines */ b = 2;', 'x = a / b / c;', 'var s = `a ${ 1 ? `c  ${ 2 }  e` : { f : 1 }.f }  g`  ;', 'var r = "a  b".replace(/a {2}b/, "/* c */");']) {
  const run = (code) => { const box = { a: 8, b: 4, c: 2 }; vm.runInNewContext(code, box); return JSON.stringify(box); };
  assert.strictEqual(run(M.js(src)), run(src), src);
}

const css = (src, out) => assert.strictEqual(M.css(src), out, src);
css('a , b {\n  color : red ;  /* why */\n  margin: 0 auto;\n}\n', 'a,b{\ncolor :red;\nmargin:0 auto;\n}\n');
css('a :hover { x: calc( 1px + 2px ) }', 'a :hover{x:calc( 1px + 2px )}');   // "a :hover" is not "a:hover"
css('@media (min-width: 600px) and (max-width: 900px) { a { b: c } }', '@media (min-width:600px) and (max-width:900px){a{b:c}}');
css('a::after { content: "  /* kept */ ; { " ; }', 'a::after{content:"  /* kept */ ; { ";}');
css('/* one\n   two */\na { b: c !important }', '\n\na{b:c !important}');
console.log('minify   ok  comments, spaces, strings, templates, patterns, style rules');

// ---------- every file the page loads ----------
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = Array.from(page.matchAll(/src="([^"]+\.js)"/g), (m) => m[1]);
assert(scripts.length >= 15);
let before = 0, after = 0;
for (const name of scripts.concat('css/style.css')) {
  const src = fs.readFileSync(path.join(ROOT, name), 'utf8');
  const out = name.endsWith('.css') ? M.css(src) : M.js(src);
  if (name.endsWith('.js')) new vm.Script(out, { filename: name }); // throws if it no longer parses
  assert.strictEqual(out.split('\n').length, src.split('\n').length, name + ': every line is where it was');
  if (name.endsWith('.css')) assert(!/^[ \t]|[ \t]$/m.test(out), name + ': no white space at either end of a line');
  // (logo.js is nearly all drawing, and guidetext.js nearly all words: less to take out of either.)
  assert(out.length < src.length * ({ 'js/logo.js': 1, 'engine/guide.js': 0.97, 'engine/guidetext.js': 0.97 }[name] || 0.9), name + ' got smaller');
  // What is left once every space and line break is gone must be the source's own characters, in
  // order, with some left out: nothing added, nothing moved.
  const squeezed = out.replace(/\s+/g, '');
  let at = 0;
  for (const ch of src) if (ch === squeezed[at]) at++;
  assert.strictEqual(at, squeezed.length, name + ': nothing but removals');
  before += src.length; after += out.length;
}
console.log(`minify   ok  ${scripts.length} scripts and the style sheet: ${before} characters down to ${after}, lines kept`);

// ---------- the engines' own tests, against minified engines ----------
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-min-'));
fs.mkdirSync(path.join(dir, 'engine')); fs.mkdirSync(path.join(dir, 'test'));
for (const name of fs.readdirSync(path.join(ROOT, 'engine'))) {
  fs.writeFileSync(path.join(dir, 'engine', name), M.js(fs.readFileSync(path.join(ROOT, 'engine', name), 'utf8')));
}
const suites = ['sim.js', 'room.js', 'patience.js'];
for (const name of suites) fs.copyFileSync(path.join(__dirname, name), path.join(dir, 'test', name));
const run = (name) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(dir, 'test', name)], { cwd: dir });
  let text = '';
  child.stdout.on('data', (d) => { text += d; }); child.stderr.on('data', (d) => { text += d; });
  child.on('close', (code) => resolve({ name, code, text }));
});
Promise.all(suites.map(run)).then((done) => {
  fs.rmSync(dir, { recursive: true, force: true });
  for (const r of done) {
    assert.strictEqual(r.code, 0, `${r.name} against the minified engines:\n${r.text.slice(-2000)}`);
    process.stdout.write(r.text.replace(/^all good\n?/m, '')); // each suite's own lines, as if run alone
  }
  console.log('minify   ok  the engine and table tests pass against the minified engines');
  console.log('all good');
});
