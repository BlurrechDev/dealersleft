// Every name the site's scripts use is defined somewhere they can see it. A function renamed in one
// place and not another (agoText, December 2026) only fails when that line runs, which for the
// Solitaire page was only on a device with a game in progress: the page never opened there, and
// nothing else noticed. This reads each script with the parser Node carries (acorn, behind
// --expose-internals, so no packages), notes what every function, block and file declares, and fails
// on any name that is neither declared where it is used nor one of the browser's or Node's own.
// Run: node test/scope.js
'use strict';
if (!process.execArgv.includes('--expose-internals')) {
  const run = require('child_process').spawnSync(process.execPath, ['--expose-internals', __filename, ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(run.status === null ? 1 : run.status);
}
const fs = require('fs');
const path = require('path');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

const ROOT = path.join(__dirname, '..');
const FILES = [
  ...['js', 'engine'].flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`)),
  'server.js', 'results.js', 'stats.js', 'minify.js',
];

// Names the scripts may take from where they run. Node's own come from Node itself; the browser's
// are listed, so a new one is a decision rather than an accident.
const BROWSER = ['window', 'self', 'document', 'location', 'history', 'navigator', 'localStorage', 'sessionStorage',
  'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'EventSource', 'AudioContext',
  'webkitAudioContext', 'OfflineAudioContext', 'innerWidth', 'innerHeight', 'scrollTo', 'devicePixelRatio', 'screen',
  'Element', 'HTMLElement', 'Node', 'PointerEvent', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent',
  'ResizeObserver', 'MutationObserver', 'IntersectionObserver', 'Image', 'CSS', 'getSelection', 'visualViewport'];
const UMD = ['module', 'exports', 'require', 'define', '__dirname', '__filename'];
const GLOBAL = new Set([...Object.getOwnPropertyNames(globalThis), ...BROWSER, ...UMD, 'arguments', 'undefined']);

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const SCOPES = new Set([...FUNCTIONS, 'Program', 'BlockStatement', 'StaticBlock', 'ForStatement', 'ForInStatement',
  'ForOfStatement', 'CatchClause', 'SwitchStatement', 'ClassDeclaration', 'ClassExpression']);

function check(file) {
  const tree = acorn.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowHashBang: true });
  const scopes = new Map();
  const scopeOf = (node, parent) => {
    if (!scopes.has(node)) scopes.set(node, { parent, names: new Set(), fn: node.type === 'Program' || FUNCTIONS.has(node.type) });
    return scopes.get(node);
  };
  const fnScope = (s) => { while (!s.fn) s = s.parent; return s; };
  const missing = [];

  // The names a pattern declares (const { a, b: [c] = d } = e declares a and c).
  function declare(p, s) {
    if (!p) return;
    if (p.type === 'Identifier') s.names.add(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach((q) => declare(q.type === 'RestElement' ? q.argument : q.value, s));
    else if (p.type === 'ArrayPattern') p.elements.forEach((q) => declare(q, s));
    else if (p.type === 'AssignmentPattern') declare(p.left, s);
    else if (p.type === 'RestElement') declare(p.argument, s);
  }
  // What a declared pattern reads: its defaults and computed keys.
  function readPattern(p, s, pass) {
    if (!p || p.type === 'Identifier') return;
    if (p.type === 'ObjectPattern') p.properties.forEach((q) => { if (q.type === 'RestElement') readPattern(q.argument, s, pass); else { if (q.computed) visit(q.key, s, pass); readPattern(q.value, s, pass); } });
    else if (p.type === 'ArrayPattern') p.elements.forEach((q) => readPattern(q, s, pass));
    else if (p.type === 'AssignmentPattern') { readPattern(p.left, s, pass); visit(p.right, s, pass); }
    else if (p.type === 'RestElement') readPattern(p.argument, s, pass);
    else visit(p, s, pass); // an assignment target such as a.b
  }

  // Pass 1 notes every declaration; pass 2, with all of them known, checks every name read.
  function visit(node, scope, pass) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach((n) => visit(n, scope, pass)); return; }
    const s = SCOPES.has(node.type) ? scopeOf(node, scope) : scope;
    switch (node.type) {
      case 'Identifier':
        if (pass === 2) {
          let at = s;
          while (at && !at.names.has(node.name)) at = at.parent;
          if (!at && !GLOBAL.has(node.name)) missing.push(`${file}:${node.loc.start.line}  ${node.name}`);
        }
        return;
      case 'VariableDeclaration':
        for (const d of node.declarations) {
          if (pass === 1) declare(d.id, node.kind === 'var' ? fnScope(s) : s);
          readPattern(d.id, s, pass);
          visit(d.init, s, pass);
        }
        return;
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        if (pass === 1 && node.id) {
          if (node.type === 'FunctionDeclaration') { scope.names.add(node.id.name); fnScope(scope).names.add(node.id.name); } else s.names.add(node.id.name);
        }
        for (const p of node.params) { if (pass === 1) declare(p, s); readPattern(p, s, pass); }
        visit(node.body, s, pass);
        return;
      case 'ClassDeclaration':
      case 'ClassExpression':
        if (pass === 1 && node.id) (node.type === 'ClassDeclaration' ? scope : s).names.add(node.id.name);
        visit(node.superClass, s, pass); visit(node.body, s, pass);
        return;
      case 'CatchClause':
        if (pass === 1) declare(node.param, s);
        readPattern(node.param, s, pass); visit(node.body, s, pass);
        return;
      case 'MemberExpression':
        visit(node.object, s, pass); if (node.computed) visit(node.property, s, pass);
        return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition':
        if (node.computed) visit(node.key, s, pass);
        visit(node.value, s, pass);
        return;
      case 'AssignmentExpression':
        readPattern(node.left, s, pass); visit(node.right, s, pass);
        return;
      case 'ForInStatement': case 'ForOfStatement':
        if (node.left.type === 'VariableDeclaration') visit(node.left, s, pass); else readPattern(node.left, s, pass);
        visit(node.right, s, pass); visit(node.body, s, pass);
        return;
      case 'LabeledStatement': visit(node.body, s, pass); return;
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': case 'PrivateIdentifier': return;
      default:
        for (const key of Object.keys(node)) if (key !== 'type' && key !== 'loc' && key !== 'start' && key !== 'end') visit(node[key], s, pass);
    }
  }
  visit(tree, null, 1);
  visit(tree, null, 2);
  return missing;
}

// The check itself must catch the fault it is for.
{
  const tmp = path.join(ROOT, 'test', '.scope-probe.js');
  fs.writeFileSync(tmp, "(function () { function whenText(at) { return at; } const shown = (sv) => [sv.at ? 'Left ' + agoText(sv.at) : null, whenText(1), { a: 1 }.a];\n  try { shown({}); } catch ({ message }) { return message; } })();\n");
  FILES.push('test/.scope-probe.js');
  const found = check('test/.scope-probe.js');
  FILES.pop(); fs.unlinkSync(tmp);
  if (found.length !== 1 || !/agoText$/.test(found[0])) { console.error('scope    the check missed a name used and never defined:', found); process.exit(1); }
}

// The server sends the page's scripts as one file, one after another (bundleFile in server.js). That
// only runs as the separate files did if each script is nothing but expressions at its top, a function
// that runs itself: a name one declared there would meet the next's, and a 'use strict' at the top of
// the first would hold for all of them.
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const loose = Array.from(page.matchAll(/<script src="([^"]+\.js)"/g), (m) => m[1]).filter((file) => {
  const tree = acorn.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script' });
  return !tree.body.every((n) => n.type === 'ExpressionStatement' && !n.directive);
});
if (loose.length) { console.error(`scope    declares something at its top, so cannot share one file with the others: ${loose.join(', ')}`); process.exit(1); }

const missing = FILES.flatMap(check);
if (missing.length) {
  console.error(`scope    ${missing.length} name${missing.length === 1 ? '' : 's'} used but defined nowhere in reach:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log(`scope    ok  every name used in ${FILES.length} scripts is defined where it is used, or is the browser's or Node's own`);
console.log('all good');
