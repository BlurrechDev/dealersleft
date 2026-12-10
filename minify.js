// Makes the site's scripts and style sheet smaller before they are sent, without a build step: the
// server runs each file through this once, as it reads it (see keepFile in server.js). The files on
// disk stay as they were written.
//
// It takes out comments and the white space nothing needs, and that is all: no renaming, no
// rewriting. Every line break stays where it was, so line 812 in a browser's error message is line
// 812 of the file, and so the rules about where a statement ends (which go by line breaks) cannot be
// disturbed. A space is only removed beside a character that can never join up with its neighbour
// to mean something else: a bracket, a comma, a semicolon, a colon, an equals sign.
'use strict';

const WORD = /[\w$\u0080-￿]/;
// After one of these words a slash starts a pattern (return /x/), not a division.
const BEFORE_PATTERN = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
// A bracket after one of these closes a condition, so a slash after it starts a pattern too: if (a) /x/.test(b)
const CONDITION = new Set(['if', 'while', 'for', 'with']);
const ALONE_JS = new Set('()[]{},;:=');

function js(src) {
  const n = src.length;
  let i = 0, space = false;
  // What is written is kept in pieces and joined at the end, with its last character beside it:
  // asking a long string built up a piece at a time for its last character makes the whole of it
  // be put together again, every time, and that was most of the time the server took to start.
  const parts = [];
  let tail;
  const add = (text) => { if (text) { parts.push(text); tail = text[text.length - 1]; } };
  // The last thing written and the one before it, as kinds: the word itself, the punctuation mark,
  // '#value' (a string, a template or a pattern) or '#condition' (the bracket closing if (...) and the like).
  let last = '', before = '';
  const brackets = [];         // for each open round bracket: does it hold a condition?
  const templates = [];        // for each ${ still open inside a template: curly brackets open within it
  const put = (text, kind) => {
    const a = tail, b = text[0];
    if (space && a !== undefined && a !== '\n' && !ALONE_JS.has(a) && !ALONE_JS.has(b)) add(' ');
    space = false; add(text); before = last; last = kind;
  };
  // The text of a template from just after its ` or } up to its next ${ or closing `, as written.
  const template = (from) => {
    let j = from;
    while (j < n) {
      if (src[j] === '\\') j += 2;
      else if (src[j] === '`') { j++; break; }
      else if (src[j] === '$' && src[j + 1] === '{') { j += 2; templates.push(0); break; }
      else j++;
    }
    return j;
  };

  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '\n') { add('\n'); space = false; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { space = true; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2), stop = end < 0 ? n : end + 2;
      for (let j = i; j < stop; j++) if (src[j] === '\n') add('\n'); // (its line breaks still count)
      space = true; i = stop; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      put(src.slice(i, j + 1), '#value'); i = j + 1; continue;
    }
    if (c === '`') { const j = template(i + 1); put(src.slice(i, j), '#value'); i = j; continue; }
    if (c === '/') {
      const afterValue = last === '#value' || last === ']' || last === ')' || (WORD.test(last[0] || '') && !BEFORE_PATTERN.has(last))
        || ((last === '++' || last === '--') && (before === '#value' || before === ')' || before === ']' || WORD.test(before[0] || '')));
      if (!afterValue) { // a pattern: up to the next slash that is not escaped and not inside [ ]
        let j = i + 1, set = false;
        while (j < n && src[j] !== '\n' && (set || src[j] !== '/')) {
          if (src[j] === '\\') j++; else if (src[j] === '[') set = true; else if (src[j] === ']') set = false;
          j++;
        }
        j++;
        while (j < n && /[a-z]/.test(src[j])) j++;
        put(src.slice(i, j), '#value'); i = j; continue;
      }
    }
    if (WORD.test(c)) {
      let j = i + 1;
      while (j < n && WORD.test(src[j])) j++;
      put(src.slice(i, j), src.slice(i, j)); i = j; continue;
    }
    // Punctuation, one mark at a time (++ and -- together, since what follows them depends on it).
    if (c === '(') { brackets.push(CONDITION.has(last)); put(c, c); i++; continue; }
    if (c === ')') { put(c, brackets.pop() ? '#condition' : ')'); i++; continue; }
    if (templates.length && c === '{') templates[templates.length - 1]++;
    if (templates.length && c === '}') {
      if (templates[templates.length - 1] === 0) { // the } that ends a ${ }: back to the template's text
        templates.pop();
        const j = template(i + 1);
        space = false; add(src.slice(i, j)); before = last; last = '#value'; i = j; continue;
      }
      templates[templates.length - 1]--;
    }
    if ((c === '+' || c === '-') && d === c) { put(c + c, c + c); i += 2; continue; }
    put(c, c); i++;
  }
  return parts.join('');
}

// A style sheet, by the same rules. Spaces go beside { } ; and , and after a colon (never before
// one: "a :hover" and "a:hover" are different selectors).
const ALONE_CSS = new Set('{};,');
function css(src) {
  const n = src.length;
  let i = 0, space = false;
  // What is written is kept in pieces and joined at the end, with its last character beside it:
  // asking a long string built up a piece at a time for its last character makes the whole of it
  // be put together again, every time, and that was most of the time the server took to start.
  const parts = [];
  let tail;
  const add = (text) => { if (text) { parts.push(text); tail = text[text.length - 1]; } };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { add('\n'); space = false; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { space = true; i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2), stop = end < 0 ? n : end + 2;
      for (let j = i; j < stop; j++) if (src[j] === '\n') add('\n');
      space = true; i = stop; continue;
    }
    let j = i + 1;
    if (c === '"' || c === "'") { while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1; j++; }
    const a = tail;
    if (space && a !== undefined && a !== '\n' && !ALONE_CSS.has(a) && a !== ':' && !ALONE_CSS.has(c)) add(' ');
    space = false; add(src.slice(i, j)); i = j;
  }
  return parts.join('');
}

module.exports = { js, css };
