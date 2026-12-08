// Rummy 500 (500 Rum, Pinochle Rummy): melds score for whoever lays them, and any card may be taken
// from deep in the discard pile. The rules live in rummy.js, which plays Rummy, Kalooki and Contract
// Rummy too.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rummy.js'));
  else (root.CT = root.CT || {}).rummy500 = factory(root.CT.rummy);
})(typeof self !== 'undefined' ? self : this, function (rummy) {
  'use strict';
  return rummy.make('rummy500');
});
