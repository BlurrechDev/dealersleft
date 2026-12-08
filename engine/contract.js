// Contract Rummy: Liverpool, Shanghai or Jamaican Kalooki, a contract to meet in every deal. The
// rules live in rummy.js, which plays Rummy and Kalooki too.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rummy.js'));
  else (root.CT = root.CT || {}).contract = factory(root.CT.rummy);
})(typeof self !== 'undefined' ? self : this, function (rummy) {
  'use strict';
  return rummy.make('contract');
});
