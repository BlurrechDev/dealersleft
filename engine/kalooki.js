// Kalooki: Rummy with two packs and two Jokers, a first meld of 40, and penalty points for the
// cards you are left holding. The rules live in rummy.js, which plays both games.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rummy.js'));
  else (root.CT = root.CT || {}).kalooki = factory(root.CT.rummy);
})(typeof self !== 'undefined' ? self : this, function (rummy) {
  'use strict';
  return rummy.make('kalooki');
});
